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
// the same mutations in real time. State is in-memory, seeded from
// server/listings.json (generated from src/data/listings.ts).

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 8082);
const SEED = path.join(__dirname, 'listings.json');

let listings = [];
try {
  listings = JSON.parse(fs.readFileSync(SEED, 'utf8'));
} catch (err) {
  console.error('[server] Could not read listings.json:', err.message);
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
    return sendJson(res, 200, { ok: true, listings: listings.length, clients: clients.size });
  }

  if (method === 'GET' && pathname === '/api/listings') {
    return sendJson(res, 200, listings);
  }

  if (method === 'POST' && pathname === '/api/listings') {
    try {
      const listing = await readBody(req);
      if (!listing.id || !listing.title) {
        return sendJson(res, 400, { error: 'listing.id and listing.title are required' });
      }
      listings = [listing, ...listings.filter((l) => l.id !== listing.id)];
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

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] FoodRescue sync server → http://localhost:${PORT}`);
  console.log(`[server] WebSocket → ws://localhost:${PORT}/ws`);
  console.log(`[server] ${listings.length} listings seeded — devices on this LAN sync in real time`);
});
