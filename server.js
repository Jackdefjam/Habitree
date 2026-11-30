// Habitree – a self-hosted bad-habit tracker with a papercraft bonsai garden.
// Zero dependencies: Node's built-in modules only.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ITEMS, newlyUnlocked, unlockedItems, unlockedPalettes } from './public/game.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '6620', 10);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'garden.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PASSWORD = process.env.APP_PASSWORD || '';
const MAX_ITEMS = 150;

// ---------- storage ----------
fs.mkdirSync(DATA_DIR, { recursive: true });

const defaultGarden = () => ({
  trees: {},
  items: [
    { id: 'start-rock', type: 'rock', x: 0.83, y: 0.6, flip: false },
    { id: 'start-grass-1', type: 'grass', x: 0.9, y: 0.66, flip: true },
    { id: 'start-grass-2', type: 'grass', x: 0.07, y: 0.9, flip: false },
  ],
});

function load() {
  let db;
  try {
    db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      const backup = DATA_FILE + '.broken-' + Date.now();
      fs.copyFileSync(DATA_FILE, backup);
      console.error('Could not parse data file, backed up to', backup);
    }
    db = {};
  }
  db.version = 2;
  db.secret ||= crypto.randomBytes(32).toString('hex');
  db.habits ||= [];
  db.garden ||= defaultGarden();
  db.garden.trees ||= {};
  db.garden.items ||= [];
  db.achievements ||= {};
  return db;
}

let db = load();

function save() {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

// record achievements that have been reached (they stay unlocked forever)
function refresh() {
  const fresh = newlyUnlocked(db, Date.now());
  if (Object.keys(fresh).length) { Object.assign(db.achievements, fresh); save(); }
}
refresh();
save();

const state = () => ({ habits: db.habits, garden: db.garden, achievements: db.achievements, now: new Date().toISOString() });

// ---------- helpers ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

function send(res, status, body, headers = {}) {
  const isObj = body !== null && typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(isObj ? JSON.stringify(body) : body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1e6) { reject(new Error('too large')); req.destroy(); }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new Error('invalid json')); }
    });
    req.on('error', reject);
  });
}

function parseDate(v, fallback) {
  if (v === undefined || v === null || v === '') return fallback;
  const d = new Date(v);
  if (isNaN(d)) throw new Error('invalid date');
  if (d.getTime() > Date.now() + 60_000) throw new Error('date is in the future');
  return d.toISOString();
}

function num(v) {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(v);
  if (!isFinite(n) || n < 0) throw new Error('invalid number');
  return n;
}

const within = (v, a, b) => { const n = Number(v); return isFinite(n) ? Math.max(a, Math.min(b, n)) : null; };

function cleanHabit(input, existing = {}) {
  const name = String(input.name ?? existing.name ?? '').trim().slice(0, 60);
  if (!name) throw new Error('name required');
  const allowed = unlockedPalettes(db.achievements);
  const palette = allowed.has(input.palette) ? input.palette : (existing.palette || 'moss');
  return {
    name,
    palette,
    startedAt: input.startedAt !== undefined ? parseDate(input.startedAt, new Date().toISOString())
      : (existing.startedAt || new Date().toISOString()),
    costPerDay: input.costPerDay !== undefined ? num(input.costPerDay) : (existing.costPerDay || 0),
    minutesPerDay: input.minutesPerDay !== undefined ? num(input.minutesPerDay) : (existing.minutesPerDay || 0),
    reason: String(input.reason ?? existing.reason ?? '').slice(0, 280),
  };
}

function cleanGarden(input) {
  const allowed = unlockedItems(db.achievements);
  const items = [];
  for (const it of Array.isArray(input.items) ? input.items : []) {
    if (items.length >= MAX_ITEMS) break;
    if (!it || !ITEMS[it.type] || !allowed.has(it.type)) continue;
    const x = within(it.x, 0, 1), y = within(it.y, 0.38, 1);
    if (x === null || y === null) continue;
    items.push({ id: String(it.id || crypto.randomUUID()).slice(0, 40), type: it.type, x, y, flip: !!it.flip });
  }
  const trees = {};
  for (const h of db.habits) {
    const p = input.trees && input.trees[h.id];
    if (!p) continue;
    const x = within(p.x, 0, 1), y = within(p.y, 0.38, 1);
    if (x !== null && y !== null) trees[h.id] = { x, y, flip: !!p.flip };
  }
  return { items, trees };
}

// ---------- auth (optional) ----------
const COOKIE = 'bonsai_session';
const token = () => crypto.createHmac('sha256', db.secret).update('ok:' + PASSWORD).digest('hex');
function authed(req) {
  if (!PASSWORD) return true;
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map((c) => {
    const i = c.indexOf('=');
    return [c.slice(0, i).trim(), c.slice(i + 1).trim()];
  }));
  const t = cookies[COOKIE] || '';
  const expected = token();
  return t.length === expected.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(expected));
}

// ---------- API ----------
async function api(req, res, parts) {
  const method = req.method;

  if (parts[0] === 'login' && method === 'POST') {
    const body = await readBody(req);
    const ok = PASSWORD && typeof body.password === 'string' &&
      crypto.timingSafeEqual(
        crypto.createHash('sha256').update(body.password).digest(),
        crypto.createHash('sha256').update(PASSWORD).digest());
    if (!ok) { await new Promise((r) => setTimeout(r, 800)); return send(res, 401, { error: 'wrong password' }); }
    return send(res, 200, { ok: true }, {
      'Set-Cookie': `${COOKIE}=${token()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${60 * 60 * 24 * 365}`,
    });
  }
  if (parts[0] === 'session') {
    return send(res, 200, { authRequired: !!PASSWORD, authed: authed(req), currency: process.env.CURRENCY || 'EUR' });
  }
  if (!authed(req)) return send(res, 401, { error: 'unauthorized' });

  if (parts[0] === 'logout' && method === 'POST') {
    return send(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` });
  }

  if (parts[0] === 'state' && method === 'GET') { refresh(); return send(res, 200, state()); }

  if (parts[0] === 'garden' && method === 'PUT') {
    db.garden = cleanGarden(await readBody(req));
    save(); refresh();
    return send(res, 200, state());
  }

  if (parts[0] !== 'habits') return send(res, 404, { error: 'not found' });
  const [, id, sub, subId] = parts;

  if (!id) {
    if (method === 'GET') { refresh(); return send(res, 200, state()); }
    if (method === 'POST') {
      const h = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), relapses: [], ...cleanHabit(await readBody(req)) };
      db.habits.push(h); save(); refresh();
      return send(res, 201, state());
    }
    return send(res, 405, { error: 'method not allowed' });
  }

  const habit = db.habits.find((h) => h.id === id);
  if (!habit) return send(res, 404, { error: 'habit not found' });

  if (!sub) {
    if (method === 'GET') return send(res, 200, habit);
    if (method === 'PUT') {
      Object.assign(habit, cleanHabit(await readBody(req), habit));
      if (habit.relapses.length && new Date(habit.relapses[0].at) < new Date(habit.startedAt)) {
        habit.startedAt = habit.relapses[0].at; // tracking can't start after the first logged slip
      }
      save(); refresh();
      return send(res, 200, state());
    }
    if (method === 'DELETE') {
      db.habits = db.habits.filter((h) => h.id !== id);
      delete db.garden.trees[id];
      save();
      return send(res, 200, state());
    }
    return send(res, 405, { error: 'method not allowed' });
  }

  if (sub === 'relapses') {
    if (!subId && method === 'POST') {
      const body = await readBody(req);
      const at = parseDate(body.at, new Date().toISOString());
      if (new Date(at) < new Date(habit.startedAt)) throw new Error('that is before you started tracking this habit');
      habit.relapses.push({ id: crypto.randomUUID(), at, note: String(body.note || '').slice(0, 280) });
      habit.relapses.sort((a, b) => new Date(a.at) - new Date(b.at));
      save(); refresh();
      return send(res, 201, state());
    }
    if (subId && method === 'DELETE') {
      habit.relapses = habit.relapses.filter((r) => r.id !== subId);
      save(); refresh();
      return send(res, 200, state());
    }
  }
  return send(res, 404, { error: 'not found' });
}

// ---------- static ----------
function serveStatic(req, res, urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return send(res, 400, 'bad request'); }
  if (p === '/' || !path.extname(p)) p = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'forbidden');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'not found');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      return await api(req, res, url.pathname.slice(5).split('/').filter(Boolean));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    send(res, 400, { error: e.message });
  }
}).listen(PORT, () => {
  console.log(`Habitree listening on :${PORT} (data: ${DATA_FILE}, password: ${PASSWORD ? 'on' : 'off'})`);
});
