// FoodRescue sync server — a real (minimal) backend for the demo.
//
//   npm run server          → http://localhost:8082
//
// REST:
//   GET    /api/health           → { ok, listings, clients }
//   GET    /api/listings         → full listing array
//   POST   /api/listings         → create listing → broadcasts LISTING_CREATED
//   PATCH  /api/listings/:id     → { status }    → broadcasts LISTING_UPDATED
//   DELETE /api/listings/:id     → remove        → broadcasts LISTING_REMOVED
//
// WebSocket  ws://<host>:8082/ws
//   → on connect:  { type: 'SNAPSHOT', payload: listings }
//   → broadcasts:  LISTING_CREATED | LISTING_UPDATED | LISTING_REMOVED
//
// Every connected client (web + emulator + other phones on the LAN) sees
// the same mutations in real time. State persists in Supabase Postgres
// (server/db.js + server/.env); if Supabase is not configured or
// unreachable it falls back to server/listings.json as the seed.

const http = require('http');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { WebSocketServer } = require('ws');
const db = require('./db');

const PORT = Number(process.env.PORT || 8082);
const SEED = path.join(__dirname, 'listings.json');

let listings = [];

function readSeed() {
  try {
    return JSON.parse(fs.readFileSync(SEED, 'utf8'));
  } catch (err) {
    console.error('[server] Could not read listings.json:', err.message);
    return [];
  }
}

const clients = new Set();

function broadcast(event) {
  const message = JSON.stringify(event);
  for (const ws of clients) {
    if (ws.readyState === ws.OPEN) ws.send(message);
  }
}

function emit(type, payload, message) {
  broadcast({
    id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    timestamp: new Date().toISOString(),
    payload,
    message,
  });
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(data);
}

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = (stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), candidate);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8e6) req.destroy(); // ~8MB cap (base64 photos)
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const { pathname } = url;
  const method = req.method.toUpperCase();

  if (method === 'OPTIONS') return sendJson(res, 204, {});

  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      listings: listings.length,
      clients: clients.size,
      db: db.enabled ? 'supabase' : 'seed-file',
    });
  }

  if (method === 'GET' && pathname === '/api/listings') {
    return sendJson(res, 200, listings);
  }

  // --- Auth — accounts persist in Supabase `users` (scrypt-hashed passwords) ---
  if (method === 'POST' && pathname === '/api/auth/register') {
    if (!db.enabled) return sendJson(res, 503, { error: 'Auth needs Supabase — configure server/.env' });
    try {
      const { name, email, password } = await readBody(req);
      if (!name?.trim() || !email?.trim() || !password) {
        return sendJson(res, 400, { error: 'name, email and password are required' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return sendJson(res, 400, { error: 'Invalid email address' });
      }
      if (password.length < 4) return sendJson(res, 400, { error: 'Password must be at least 4 characters' });
      if (await db.findUserByEmail(email)) {
        return sendJson(res, 409, { error: 'This email is already registered — sign in instead' });
      }
      const user = {
        id: `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        email: email.trim().toLowerCase(),
        name: name.trim(),
        password_hash: hashPassword(password),
        role: 'customer',
        title: 'Community Member',
      };
      await db.insertUser(user);
      const { password_hash, ...safeUser } = user;
      emit('USER_REGISTERED', { userId: user.id, name: user.name }, `${user.name} joined`);
      return sendJson(res, 201, safeUser);
    } catch (err) {
      console.error('[auth] register failed:', err.message);
      return sendJson(res, 503, { error: 'Auth database unavailable — run the users-table SQL (see server/db.js)' });
    }
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    if (!db.enabled) return sendJson(res, 503, { error: 'Auth needs Supabase — configure server/.env' });
    try {
      const { email, password } = await readBody(req);
      const row = await db.findUserByEmail(email || '');
      if (!row || !verifyPassword(password || '', row.password_hash)) {
        return sendJson(res, 401, { error: 'Wrong email or password' });
      }
      const { password_hash, ...safeUser } = row;
      return sendJson(res, 200, safeUser);
    } catch (err) {
      console.error('[auth] login failed:', err.message);
      return sendJson(res, 503, { error: 'Auth database unavailable — run the users-table SQL (see server/db.js)' });
    }
  }

  if (method === 'POST' && pathname === '/api/listings') {
    try {
      const listing = await readBody(req);
      if (!listing.id || !listing.title) {
        return sendJson(res, 400, { error: 'listing.id and listing.title are required' });
      }
      listings = [listing, ...listings.filter((l) => l.id !== listing.id)];
      if (db.enabled) db.upsert(listing);
      emit('LISTING_CREATED', listing, `New listing: ${listing.title}`);
      return sendJson(res, 201, listing);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
  }

  const statusMatch = pathname.match(/^\/api\/listings\/([^/]+)$/);
  if (statusMatch && method === 'PATCH') {
    const id = decodeURIComponent(statusMatch[1]);
    const listing = listings.find((l) => l.id === id);
    if (!listing) return sendJson(res, 404, { error: 'Not found' });
    try {
      const patch = await readBody(req);
      Object.assign(listing, patch);
      if (db.enabled) db.upsert(listing);
      emit('LISTING_UPDATED', { listingId: id, ...patch, title: listing.title }, `Updated: ${listing.title}`);
      return sendJson(res, 200, listing);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
  }

  if (statusMatch && method === 'DELETE') {
    const id = decodeURIComponent(statusMatch[1]);
    const listing = listings.find((l) => l.id === id);
    if (!listing) return sendJson(res, 404, { error: 'Not found' });
    listings = listings.filter((l) => l.id !== id);
    if (db.enabled) db.remove(id);
    emit('LISTING_REMOVED', { listingId: id, title: listing.title }, `Removed: ${listing.title}`);
    return sendJson(res, 200, { removed: id });
  }

  return sendJson(res, 404, { error: 'Not found' });
});

const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws) => {
  clients.add(ws);
  ws.send(
    JSON.stringify({
      id: `srv_snap_${Date.now()}`,
      type: 'SNAPSHOT',
      timestamp: new Date().toISOString(),
      payload: listings,
    }),
  );
  ws.on('close', () => clients.delete(ws));
  ws.on('error', () => clients.delete(ws));
});

async function initListings() {
  if (db.enabled) {
    try {
      listings = await db.load();
      console.log(`[server] ${listings.length} listings loaded from Supabase`);
      if (listings.length === 0) {
        listings = readSeed();
        for (const l of listings) db.upsert(l);
        console.log(`[server] Backfilled ${listings.length} seed listings → Supabase`);
      }
      return;
    } catch (err) {
      console.warn(`[server] Supabase unreachable (${err.message}) — falling back to seed file`);
    }
  }
  listings = readSeed();
}

initListings().then(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] FoodRescue sync server → http://localhost:${PORT}`);
    console.log(`[server] WebSocket → ws://localhost:${PORT}/ws`);
    console.log(`[server] ${listings.length} listings (${db.enabled ? 'Supabase Postgres' : 'seed file'}) — devices on this LAN sync in real time`);
  });
});
