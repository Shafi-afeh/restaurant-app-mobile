// Supabase persistence layer for the sync server (PostgREST via fetch — no deps).
// Configure in server/.env:
//   SUPABASE_URL=https://<project>.supabase.co
//   SUPABASE_KEY=<anon-or-service-key>
// Table (run once in the Supabase SQL editor):
//   create table listings (
//     id text primary key,
//     data jsonb not null,
//     updated_at timestamptz default now()
//   );
//   alter table listings disable row level security;

const fs = require('fs');
const path = require('path');

// Minimal .env loader (no dotenv dependency)
for (const f of [path.join(__dirname, '.env'), path.join(__dirname, '..', '.env')]) {
  try {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  } catch {}
}

const URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const TABLE = 'listings';
const enabled = Boolean(URL && KEY);

const headers = () => ({
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  'Content-Type': 'application/json',
});

async function load() {
  const res = await fetch(`${URL}/rest/v1/${TABLE}?select=data`, { headers: headers() });
  if (!res.ok) throw new Error(`supabase ${res.status}`);
  return (await res.json()).map((r) => r.data);
}

async function upsert(listing) {
  const res = await fetch(`${URL}/rest/v1/${TABLE}?on_conflict=id`, {
    method: 'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ id: listing.id, data: listing, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) console.warn('[db] upsert failed:', res.status, await res.text().catch(() => ''));
}

async function remove(id) {
  const res = await fetch(`${URL}/rest/v1/${TABLE}?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: headers(),
  });
  if (!res.ok) console.warn('[db] delete failed:', res.status);
}

module.exports = { enabled, load, upsert, remove };
