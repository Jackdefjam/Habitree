// Habitree – a self-hosted bad-habit tracker with a papercraft bonsai garden.
// Zero dependencies: Node's built-in modules only.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ITEMS, SCENES, MAX_STAGE, newlyUnlocked, unlockedItems, unlockedPalettes, unlockedScenes, wildOf, currentStart, stageInfo, ACHIEVEMENTS } from './public/game.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '6620', 10);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'garden.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PASSWORD = process.env.APP_PASSWORD || '';
const MAX_ITEMS = 150, MAX_STREAMS = 12;
const WIDGET_KEY = process.env.WIDGET_KEY || '';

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
  db.garden.streams ||= [];
  db.garden.scene ||= 'dawn';
  db.achievements ||= {};
  db.stats ||= {};
  db.stats.trims ||= 0;
  db.stats.careDays ||= [];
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

const state = () => ({ habits: db.habits, garden: db.garden, achievements: db.achievements, stats: db.stats, now: new Date().toISOString() });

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
  const streams = [];
  if (allowed.has('stream')) {
    for (const st of Array.isArray(input.streams) ? input.streams : []) {
      if (streams.length >= MAX_STREAMS || !st || !Array.isArray(st.pts)) continue;
      const pts = [];
      for (const p of st.pts.slice(0, 80)) {
        const x = within(p && p[0], 0, 1), y = within(p && p[1], 0.38, 1);
        if (x !== null && y !== null) pts.push([+x.toFixed(4), +y.toFixed(4)]);
      }
      if (pts.length >= 2) streams.push({ id: String(st.id || crypto.randomUUID()).slice(0, 40), pts });
    }
  }
  const scene = unlockedScenes(db.achievements).has(input.scene) ? input.scene : (db.garden.scene || 'dawn');
  return { items, trees, streams, scene };
}

const localDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.TZ || undefined }).format(new Date());

function fmtDuration(ms) {
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return `${d}d ${h % 24}h`;
  if (h >= 1) return `${h}h ${m % 60}m`;
  return `${m}m`;
}

// small summary for dashboards such as Homepage (customapi widget)
function widget() {
  const now = Date.now();
  const rows = db.habits.map((h) => ({ h, ms: now - currentStart(h), wild: wildOf(h, now).length }));
  const best = rows.reduce((a, r) => (!a || r.ms > a.ms ? r : a), null);
  const kept = db.habits.reduce((a, h) => a + (h.costPerDay || 0) * (now - currentStart(h)) / 86400000, 0);
  const cur = process.env.CURRENCY || 'EUR';
  return {
    trees: rows.length,
    longest: best ? fmtDuration(best.ms) : '–',
    longestName: best ? best.h.name : '',
    longestDays: best ? Math.floor(best.ms / 86400000) : 0,
    topStage: best ? `${stageInfo(best.ms).index}/${MAX_STAGE}` : '–',
    needCare: rows.filter((r) => r.wild >= 3).length,
    achievements: `${Object.keys(db.achievements).length}/${ACHIEVEMENTS.length}`,
    kept: new Intl.NumberFormat('de-DE', { style: 'currency', currency: cur }).format(kept),
    keptValue: Math.round(kept * 100) / 100,
    habits: rows.map((r) => ({ name: r.h.name, streak: fmtDuration(r.ms), days: Math.floor(r.ms / 86400000), stage: stageInfo(r.ms).index, wild: r.wild })),
  };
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
  if (parts[0] === 'widget' && method === 'GET') {
    const key = new URL(req.url, 'http://x').searchParams.get('key') || req.headers['x-widget-key'] || '';
    const keyOk = WIDGET_KEY && key.length === WIDGET_KEY.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(WIDGET_KEY));
    if (PASSWORD && !keyOk && !authed(req)) return send(res, 401, { error: 'set WIDGET_KEY and pass it as ?key=' });
    return send(res, 200, widget(), { 'Access-Control-Allow-Origin': '*' });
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

  if (sub === 'care' && method === 'POST') {
    const body = await readBody(req);
    const now = Date.now();
    const visible = wildOf(habit, now);
    const ks = [...new Set((Array.isArray(body.cut) ? body.cut : []).map(Number))].filter((k) => visible.includes(k));
    if (ks.length) {
      const fresh = !habit.care || !habit.care.since || new Date(habit.care.since).getTime() < currentStart(habit);
      const care = fresh ? { since: new Date(currentStart(habit)).toISOString(), cut: [] } : { since: habit.care.since, cut: [...(habit.care.cut || [])] };
      care.cut.push(...ks);
      habit.care = visible.every((k) => care.cut.includes(k)) ? { since: new Date(now).toISOString(), cut: [] } : care;
      db.stats.trims += ks.length;
      const day = localDay();
      if (!db.stats.careDays.includes(day)) db.stats.careDays = [...db.stats.careDays, day].slice(-400);
      save(); refresh();
    }
    return send(res, 200, state());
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
