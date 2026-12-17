// Habitree – a self-hosted bad-habit tracker with a papercraft bonsai garden.
// Zero dependencies: Node's built-in modules only.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  ITEMS, SCENES, PALETTES, MAX_STAGE, newlyUnlocked, unlockedItems, unlockedPalettes, unlockedScenes, wildOf, currentStart, stageInfo,
  ACHIEVEMENTS, SHAPES, ordersOf, takeOrder, orderAt, cleanStyle, styleIsNatural, potTierFor, streaksOf, achText,
  PLANTS, goodStats, DAY_RE, addDays, isEventItem, STAGES, weekOf, parseDay, dayKey, riskOf, riskWindow, cleanPlans, jarOf,
  FRAMES, unlockedFrames,
} from './public/game.js';
import { tl, pickLang, acceptLang, durShort, locale, LANGS } from './public/i18n.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '6620', 10);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'garden.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PASSWORD = process.env.APP_PASSWORD || '';
const MAX_ITEMS = 150, MAX_STREAMS = 12;
const WIDGET_KEY = process.env.WIDGET_KEY || '';
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const KEEP_DAILY = 14, KEEP_RESTORE = 5;
const SEASON_OPTS = ['auto', 'spring', 'summer', 'autumn', 'winter', 'off'];
const LANG_OPTS = ['auto', ...Object.keys(LANGS)];

// ---------- storage ----------
fs.mkdirSync(DATA_DIR, { recursive: true });

// Does the data folder outlive the container? A folder from the NAS (bind mount) or a named volume does.
// Without one, Docker keeps the data in an unnamed volume or in the container itself, and an update
// (which recreates the container) starts with an empty garden. Read from the container's mount table.
export function classifyStorage(mountinfo, dir) {
  let best = null;
  for (const line of mountinfo.trim().split('\n')) {
    const f = line.split(' ');
    if (f.length < 5) continue;
    const mnt = f[4].replace(/\\040/g, ' '), root = f[3].replace(/\\040/g, ' ');
    const covers = dir === mnt || dir.startsWith(mnt === '/' ? '/' : mnt + '/');
    if (covers && (!best || mnt.length > best.mnt.length)) best = { mnt, root };
  }
  if (!best || best.mnt === '/') return { kept: false, kind: 'container' };
  if (/\/volumes\/[0-9a-f]{64}\/_data$/.test(best.root)) return { kept: false, kind: 'unnamed-volume' };
  return { kept: true, kind: /\/volumes\/[^/]+\/_data$/.test(best.root) ? 'volume' : 'folder' };
}
function storageInfo() {
  if (!fs.existsSync('/.dockerenv') && !fs.existsSync('/run/.containerenv')) return { kept: null }; // not in a container
  try { return classifyStorage(fs.readFileSync('/proc/self/mountinfo', 'utf8'), path.resolve(DATA_DIR)); }
  catch { return { kept: null }; }
}
const STORAGE = storageInfo();
if (STORAGE.kept === false) {
  console.warn(`WARNING: ${DATA_DIR} is not a folder on your NAS (${STORAGE.kind}). Your garden will be gone after the next update.`);
  console.warn(`         Map a folder to ${DATA_DIR}, for example "./data:${DATA_DIR}" under volumes in docker-compose.yml.`);
}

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
  return normalize(db);
}

// fills in everything a garden needs (also used for restored backups)
const NO_CONTACT = { name: '', phone: '', via: 'sms', text: '' }; // the trusted person in the SOS screen
function normalize(db) {
  db.version = 2;
  db.secret ||= crypto.randomBytes(32).toString('hex');
  db.id ||= crypto.randomUUID(); // names this garden, so a browser can tell a fresh, empty server from a garden emptied on purpose
  db.habits ||= [];
  db.good ||= [];
  db.goals ||= [];
  db.garden ||= defaultGarden();
  db.garden.trees ||= {};
  db.garden.items ||= [];
  db.garden.streams ||= [];
  db.garden.scene ||= 'dawn';
  db.achievements ||= {};
  db.stats ||= {};
  db.stats.trims ||= 0;
  db.stats.careDays ||= [];
  db.stats.orders ||= [];
  db.stats.orderCount ??= db.stats.orders.length;
  db.stats.orderQueue ||= { since: new Date().toISOString(), done: 0 };
  db.settings ||= {};
  db.settings.season ||= 'auto';
  db.settings.lang ||= 'auto';
  db.settings.ntfy = {
    enabled: !!process.env.NTFY_TOPIC, url: process.env.NTFY_URL || 'https://ntfy.sh', topic: process.env.NTFY_TOPIC || '',
    token: process.env.NTFY_TOKEN || '', appUrl: process.env.APP_URL || '',
    care: true, careAt: 3, stages: true, minStage: 9, achievements: true, orders: true, weekly: true, risk: true, goals: true, discreet: true, quietFrom: 22, quietTo: 8,
    ...(db.settings.ntfy || {}),
  };
  db.settings.sky = { light: true, place: null, ...(db.settings.sky || {}) };
  db.settings.contact = { ...NO_CONTACT, ...(db.settings.contact || {}) };
  if (typeof db.settings.reflect !== 'boolean') db.settings.reflect = true;
  db.notify ||= null;
  return db;
}

let db = load();

function save() {
  dailySnapshot();
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

// record achievements that have been reached (they stay unlocked forever)
function refresh() {
  const now = Date.now();
  const fresh = newlyUnlocked(db, now);
  let changed = Object.keys(fresh).length > 0;
  if (changed) Object.assign(db.achievements, fresh);
  // savings goals the jar now covers
  const jar = jarOf(db, now);
  for (const g of db.goals) if (!g.reachedAt && !g.redeemedAt && jar.balance >= g.amount) { g.reachedAt = new Date(now).toISOString(); changed = true; }
  if (changed) save();
}
function publicSettings() {
  const { token, ...ntfy } = db.settings.ntfy;
  return { season: db.settings.season, lang: db.settings.lang, sky: db.settings.sky, contact: db.settings.contact, reflect: db.settings.reflect,
    ntfy: { ...ntfy, tokenSet: !!token }, notifyError: (db.notify && db.notify.error) || null };
}

// ---------- quick links: check a good habit off without opening the app ----------
// /q/<secret> works without the password – the secret is the key. Opening it in a browser (an NFC
// sticker on Android, a bookmark) shows a small page that checks the habit off; a POST (iPhone
// shortcuts and Siri, Home Assistant, curl) checks it off directly and answers in one line.
const QUICK_RE = /^[A-Za-z0-9_-]{20,64}$/;
// the language of the phone that opens the link – or the garden's language for shortcuts that don't say
const quickLang = (req) => (req.headers['accept-language'] ? pickLang('auto', acceptLang(req.headers['accept-language'])) : serverLang());
function quickDone(g, L) {
  const T = (k, v) => tl(L, k, v);
  const day = today(), before = goodStats(g, day);
  const already = g.checks.includes(day);
  if (!already) { g.checks = [...new Set([...g.checks, day])].sort().slice(-5000); save(); refresh(); }
  const s = goodStats(g, day);
  const week = g.per === 'week' ? T('{n} of {m} this week', { n: s.periodDone, m: s.target }) : '';
  let text = already
    ? T('“{name}” was already checked off today.', { name: g.name }) + (week ? ` (${week})` : '')
    : T('✓ “{name}” – done for today.', { name: g.name }) + (week ? ` ${week}.` : '');
  if (!already && s.grow.index > before.grow.index) text += ' ' + T('New stage: {stage}!', { stage: T(s.grow.name) });
  return { ok: true, already, name: g.name, text };
}
const QUICK_PAGE = (L, title, body, auto) => `<!doctype html><html lang="${L}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Habitree</title>
<link rel="icon" href="/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#efe6d6;font:17px/1.45 system-ui,-apple-system,sans-serif;color:#3b352d}
main{background:#fbf7ef;border-radius:20px;padding:30px 26px 26px;width:min(340px,86vw);text-align:center;box-shadow:0 10px 34px rgba(70,52,24,.16)}
img{width:76px;height:76px}h1{font:400 25px/1.25 Georgia,'Times New Roman',serif;margin:12px 0 8px}p{margin:0;color:#7a7163}
button{margin-top:16px;font:inherit;border:0;border-radius:999px;padding:10px 22px;background:#3b352d;color:#fbf7ef}a{color:#55794f}</style></head>
<body><main><img src="/icon.svg" alt=""><h1 id="t">${escHtml(title)}</h1><p id="b">${escHtml(body)}</p>
${auto ? `<noscript><form method="post"><button>${escHtml(tl(L, 'Check off now'))}</button></form></noscript>
<script>fetch(location.pathname,{method:'POST',headers:{Accept:'application/json'}}).then(function(r){return r.json()}).then(function(j){
document.getElementById('t').textContent=j.ok?(j.already?${JSON.stringify(tl(L, 'Already done'))}:${JSON.stringify(tl(L, 'Done!'))}):${JSON.stringify(tl(L, 'That did not work'))};
document.getElementById('b').textContent=j.text||j.error||''}).catch(function(){document.getElementById('t').textContent=${JSON.stringify(tl(L, 'That did not work'))};
document.getElementById('b').textContent=${JSON.stringify(tl(L, 'Habitree cannot be reached right now.'))}})</script>` : ''}
<p style="margin-top:14px;font-size:13px"><a href="/">${escHtml(tl(L, 'Open Habitree'))}</a></p></main></body></html>`;
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
async function quickLink(req, res, token) {
  const L = quickLang(req), g = QUICK_RE.test(token) ? db.good.find((x) => x.quick === token) : null;
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' };
  const wants = String(req.headers.accept || '');
  if (req.method === 'POST') {
    if (!g) {
      const error = tl(L, 'This link does not work (anymore).');
      if (wants.includes('application/json')) { res.writeHead(404, { ...headers, 'Content-Type': 'application/json; charset=utf-8' }); return res.end(JSON.stringify({ ok: false, error })); }
      res.writeHead(404, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end(error);
    }
    const out = quickDone(g, L);
    if (wants.includes('application/json')) { res.writeHead(200, { ...headers, 'Content-Type': 'application/json; charset=utf-8' }); return res.end(JSON.stringify(out)); }
    if (wants.includes('text/html')) { res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' }); return res.end(QUICK_PAGE(L, tl(L, out.already ? 'Already done' : 'Done!'), out.text, false)); }
    res.writeHead(200, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(out.text);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, headers); return res.end(); }
  // opening the link: a page that checks off by itself – link previews in chats don't run it
  res.writeHead(g ? 200 : 404, { ...headers, 'Content-Type': 'text/html; charset=utf-8' });
  if (req.method === 'HEAD') return res.end();
  return res.end(g ? QUICK_PAGE(L, tl(L, 'Checking off …'), g.name, true) : QUICK_PAGE(L, tl(L, 'This link does not work (anymore).'), tl(L, 'Create a new one in the plant’s story in Habitree.'), false));
}

// ---------- savings goals and the trusted person ----------
function cleanGoal(g) {
  const name = String((g && g.name) ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const amount = Math.round(Number(g && g.amount) * 100) / 100;
  if (!name || !isFinite(amount) || amount < 1 || amount > 1e7) return null;
  return { name, amount };
}
function cleanContact(c, base = NO_CONTACT) {
  if (!c || typeof c !== 'object') return { ...base };
  const out = { ...base };
  if (c.name !== undefined) out.name = String(c.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (c.phone !== undefined) {
    const p = String(c.phone ?? '').trim().slice(0, 32);
    if (p && !/^\+?[\d\s()/.-]{3,32}$/.test(p)) throw new Error('please enter the phone number with digits only');
    out.phone = p;
  }
  if (c.via !== undefined) out.via = c.via === 'whatsapp' ? 'whatsapp' : 'sms';
  if (c.text !== undefined) out.text = String(c.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return out;
}

// ---------- sky and weather ----------
// The weather comes from Open-Meteo (free, no key, no account). Only the place's rough coordinates (two
// decimals, about a kilometre) are sent, at most every 20 minutes. WEATHER_URL and GEOCODE_URL can point
// to a self-hosted Open-Meteo.
const WEATHER_URL = process.env.WEATHER_URL || 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_URL = process.env.GEOCODE_URL || 'https://geocoding-api.open-meteo.com/v1/search';
const round2 = (v) => Math.round(Number(v) * 100) / 100;
function cleanPlace(p) {
  if (!p || typeof p !== 'object') return null;
  const name = String(p.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), lat = Number(p.lat), lon = Number(p.lon);
  if (!name || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name, lat: round2(lat), lon: round2(lon) };
}
let wxCache = null, wxPending = null;
async function fetchWeather(p) {
  const url = `${WEATHER_URL}?latitude=${p.lat}&longitude=${p.lon}&current=weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,temperature_2m,is_day&timezone=auto`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`the weather service answered ${res.status}`);
  const c = (await res.json()).current || {};
  const num = (v) => (v !== null && v !== '' && isFinite(Number(v)) ? Number(v) : null);
  const data = { place: p.name, at: new Date().toISOString(), code: num(c.weather_code), cloud: num(c.cloud_cover), wind: num(c.wind_speed_10m), gust: num(c.wind_gusts_10m), temp: num(c.temperature_2m), isDay: c.is_day === 1 || c.is_day === true };
  if (data.code === null) throw new Error('the weather service sent no weather');
  return data;
}
async function weatherNow() {
  const p = db.settings.sky.place;
  if (!p) return { place: null };
  const key = `${p.lat},${p.lon}`;
  if (wxCache && wxCache.key === key && Date.now() - wxCache.fetched < 20 * 60e3) return wxCache.data;
  if (!wxPending) {
    wxPending = fetchWeather(p).then((data) => { wxCache = { key, fetched: Date.now(), data }; return data; })
      .catch((e) => {
        // the last weather stays for a while (another try in five minutes); after that the garden shows its usual sky
        if (wxCache && wxCache.key === key && Date.now() - new Date(wxCache.data.at).getTime() < 3 * 3600e3) {
          wxCache.fetched = Date.now() - 15 * 60e3;
          return { ...wxCache.data, stale: true };
        }
        console.error('weather:', e.message);
        return { place: p.name, error: e.message };
      })
      .finally(() => { wxPending = null; });
  }
  return wxPending;
}
async function geocode(q, L) {
  const res = await fetch(`${GEOCODE_URL}?name=${encodeURIComponent(q)}&count=6&language=${encodeURIComponent(L)}&format=json`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`the place search answered ${res.status}`);
  const j = await res.json();
  return (Array.isArray(j.results) ? j.results : []).slice(0, 6)
    .map((x) => ({ ...cleanPlace({ name: x.name, lat: x.latitude, lon: x.longitude }), region: [x.admin1, x.country].filter(Boolean).join(', ').slice(0, 80) }))
    .filter((x) => x.name);
}

// ---------- language ----------
// notifications and the dashboard widget use the chosen language; "auto" follows the browser that was used last
const serverLang = () => pickLang(db.settings.lang, [db.settings.seenLang || 'en']);
function noteBrowserLang(req) {
  const l = pickLang('auto', acceptLang(req.headers['accept-language']));
  if (db.settings.seenLang !== l) { db.settings.seenLang = l; save(); }
}

// ---------- backups ----------
// A day's first change first copies the garden as it was – one snapshot per day, kept for two weeks.
// Every restore keeps a snapshot of what it replaces, so a restore can be undone.
const SNAP_RE = /^garden-(\d{4}-\d{2}-\d{2})(-before-restore-\d{6})?\.json$/;
function today() { return new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.TZ || undefined }).format(new Date()); }
let snapDay = null;
function dailySnapshot() {
  const day = today();
  if (snapDay === day) return;
  const file = path.join(BACKUP_DIR, `garden-${day}.json`);
  try {
    if (!fs.existsSync(DATA_FILE)) return; // a brand-new garden: nothing to keep yet
    snapDay = day;
    if (fs.existsSync(file)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.copyFileSync(DATA_FILE, file);
    pruneSnapshots();
  } catch (e) { console.error('snapshot:', e.message); }
}
function restoreSnapshot() {
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: process.env.TZ || undefined }).format(new Date()).replace(/:/g, '');
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  fs.writeFileSync(path.join(BACKUP_DIR, `garden-${today()}-before-restore-${time}.json`), JSON.stringify(db, null, 2));
  pruneSnapshots();
}
function snapshotFiles() {
  let names = [];
  try { names = fs.readdirSync(BACKUP_DIR).filter((n) => SNAP_RE.test(n)); } catch { return []; }
  return names.map((name) => ({ name, mtime: fs.statSync(path.join(BACKUP_DIR, name)).mtimeMs, kind: name.includes('-before-restore-') ? 'restore' : 'daily' }))
    .sort((a, b) => b.mtime - a.mtime);
}
function pruneSnapshots() {
  const all = snapshotFiles();
  for (const [kind, keep] of [['daily', KEEP_DAILY], ['restore', KEEP_RESTORE]]) {
    all.filter((s) => s.kind === kind).slice(keep).forEach((s) => fs.rmSync(path.join(BACKUP_DIR, s.name), { force: true }));
  }
}
const countsOf = (d) => ({
  plants: (d.good || []).length,
  checks: (d.good || []).reduce((a, g) => a + g.checks.length, 0),
  trees: d.habits.length,
  slips: d.habits.reduce((a, h) => a + h.relapses.length, 0),
  achievements: Object.keys(d.achievements).length,
  items: d.garden.items.length,
});

// what leaves the server: everything except the session secret, the ntfy token and internal bookkeeping
function exportOf(d, exportedAt = new Date().toISOString()) {
  const { token, ...ntfy } = d.settings.ntfy || {};
  const { seenLang, ...settings } = d.settings;
  return { app: 'habitree', format: 1, exportedAt, habits: d.habits, good: d.good || [], goals: d.goals || [], garden: d.garden, achievements: d.achievements, stats: d.stats, settings: { ...settings, ntfy } };
}

const ID_RE = /^[\w-]{1,64}$/;
const isoOf = (v) => { if (v === undefined || v === null || v === '') return null; const d = new Date(v); return isNaN(d) ? null : d.toISOString(); };
const intIn = (v, a, b, d = a) => { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
const plus = (v) => { const n = Number(v); return isFinite(n) && n > 0 ? Math.min(n, 1e6) : 0; };

// a backup file (or a plain garden.json) → clean garden data; throws a readable message if it is not usable
function importOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.habits)) throw new Error('this is not a Habitree backup');
  if (raw.app !== undefined && raw.app !== 'habitree') throw new Error('this is not a Habitree backup');
  if (Number(raw.format) > 1) throw new Error('this backup comes from a newer Habitree – please update first');
  const ids = new Set();
  const habits = raw.habits.slice(0, 300).map((h) => {
    if (!h || typeof h !== 'object') throw new Error('this is not a Habitree backup');
    const name = String(h.name ?? '').trim().slice(0, 60);
    if (!name) throw new Error('a tree in the backup has no name');
    let startedAt = isoOf(h.startedAt);
    if (!startedAt) throw new Error('a tree in the backup has an invalid start date');
    const rids = new Set();
    const relapses = (Array.isArray(h.relapses) ? h.relapses : []).slice(0, 10000).map((x) => {
      const at = x && isoOf(x.at);
      if (!at) return null;
      const id = typeof x.id === 'string' && ID_RE.test(x.id) && !rids.has(x.id) ? x.id : crypto.randomUUID();
      rids.add(id);
      const tags = cleanTags(x.tags), what = cleanWhat(x.what, 8);
      return { id, at, note: String(x.note || '').slice(0, 280), ...(tags.length ? { tags } : {}), ...(what.length ? { what } : {}) };
    }).filter(Boolean).sort((a, b) => new Date(a.at) - new Date(b.at));
    if (relapses.length && relapses[0].at < startedAt) startedAt = relapses[0].at;
    const id = typeof h.id === 'string' && ID_RE.test(h.id) && !ids.has(h.id) ? h.id : crypto.randomUUID();
    ids.add(id);
    const out = {
      id, createdAt: isoOf(h.createdAt) || startedAt, relapses, name,
      palette: PALETTES[h.palette] ? h.palette : 'moss', startedAt,
      costPerDay: plus(h.costPerDay), minutesPerDay: plus(h.minutesPerDay), reason: String(h.reason || '').slice(0, 280),
      askWhat: !!h.askWhat, what: cleanWhat(h.what),
    };
    if (FRAMES[h.frame] && h.frame !== 'none') out.frame = h.frame;
    if (h.care && typeof h.care === 'object' && isoOf(h.care.since)) {
      out.care = { since: isoOf(h.care.since), cut: [...new Set((Array.isArray(h.care.cut) ? h.care.cut : []).map(Number).filter((k) => Number.isInteger(k) && k >= 0 && k < 64))] };
    }
    const style = cleanStyle(h.style);
    const bestStage = stageInfo(Math.max(...streaksOf(out, Date.now()).map((x) => x.dur))).index;
    if (style.pot !== null && style.pot > potTierFor(bestStage)) style.pot = null; // pots are earned, as in the studio
    if (!styleIsNatural(style)) out.style = style;
    if (isoOf(h.styleAt)) out.styleAt = isoOf(h.styleAt);
    const urges = (Array.isArray(h.urges) ? h.urges : []).slice(-3000)
      .map((x) => (x && isoOf(x.at) ? { at: isoOf(x.at), min: intIn(x.min, 0, 240, 0) } : null)).filter(Boolean)
      .sort((a, b) => new Date(a.at) - new Date(b.at));
    if (urges.length) out.urges = urges;
    const plans = cleanPlans(h.plans);
    if (plans.length) out.plans = plans;
    const hist = (Array.isArray(h.styleHistory) ? h.styleHistory : [])
      .map((v) => (v && isoOf(v.at) ? { at: isoOf(v.at), style: cleanStyle(v.style) } : null))
      .filter((v) => v && !styleIsNatural(v.style)).slice(-12);
    if (hist.length) out.styleHistory = hist;
    return out;
  });
  const quicks = new Set();
  const good = (Array.isArray(raw.good) ? raw.good : []).slice(0, 300).map((g) => {
    if (!g || typeof g !== 'object') return null;
    let clean;
    try { clean = cleanGood(g); } catch { return null; }
    const id = typeof g.id === 'string' && ID_RE.test(g.id) && !ids.has(g.id) ? g.id : crypto.randomUUID();
    ids.add(id);
    const checks = [...new Set((Array.isArray(g.checks) ? g.checks : []).filter((k) => typeof k === 'string' && DAY_RE.test(k)))].sort().slice(-5000);
    // a shortcut or NFC link keeps working after a restore
    const quick = typeof g.quick === 'string' && QUICK_RE.test(g.quick) && !quicks.has(g.quick) ? g.quick : null;
    if (quick) quicks.add(quick);
    return { id, createdAt: isoOf(g.createdAt) || new Date().toISOString(), checks, ...clean, ...(quick ? { quick } : {}) };
  }).filter(Boolean);
  const achievements = {};
  for (const a of ACHIEVEMENTS) { const at = raw.achievements && isoOf(raw.achievements[a.id]); if (at) achievements[a.id] = at; }
  const s = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const orders = (Array.isArray(s.orders) ? s.orders : [])
    .map((o) => (o && SHAPES[o.shape] && isoOf(o.at) ? { shape: o.shape, visitor: String(o.visitor || '').slice(0, 20), score: intIn(o.score, 0, 100), stars: intIn(o.stars, 0, 3), at: isoOf(o.at) } : null))
    .filter(Boolean).slice(-300);
  const stats = {
    trims: intIn(s.trims, 0, 1e8),
    careDays: [...new Set((Array.isArray(s.careDays) ? s.careDays : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(-400),
    orders,
    orderCount: Math.max(orders.length, intIn(s.orderCount, 0, 1e6)),
    orderQueue: s.orderQueue && isoOf(s.orderQueue.since) ? { since: isoOf(s.orderQueue.since), done: intIn(s.orderQueue.done, 0, 1000) } : { since: new Date().toISOString(), done: 0 },
  };
  const garden = cleanGarden(raw.garden && typeof raw.garden === 'object' ? raw.garden : {}, achievements, [...habits, ...good]);
  // settings come back too – except the ntfy token, which never leaves the server
  const rs = raw.settings && typeof raw.settings === 'object' ? raw.settings : {}, rn = rs.ntfy && typeof rs.ntfy === 'object' ? rs.ntfy : {};
  const ntfy = { ...db.settings.ntfy };
  for (const k of ['enabled', 'care', 'stages', 'achievements', 'orders', 'weekly', 'risk', 'goals', 'discreet']) if (typeof rn[k] === 'boolean') ntfy[k] = rn[k];
  if (typeof rn.url === 'string' && /^https?:\/\/\S+$/i.test(rn.url)) ntfy.url = rn.url.slice(0, 200);
  if (typeof rn.appUrl === 'string' && (!rn.appUrl || /^https?:\/\/\S+$/i.test(rn.appUrl))) ntfy.appUrl = rn.appUrl.slice(0, 200);
  if (typeof rn.topic === 'string' && (!rn.topic || /^[A-Za-z0-9_-]{1,64}$/.test(rn.topic))) ntfy.topic = rn.topic;
  if (rn.careAt !== undefined) ntfy.careAt = intIn(rn.careAt, 1, 9, 3);
  if (rn.minStage !== undefined) ntfy.minStage = intIn(rn.minStage, 0, MAX_STAGE, 9);
  if (rn.quietFrom !== undefined) ntfy.quietFrom = intIn(rn.quietFrom, 0, 23, 22);
  if (rn.quietTo !== undefined) ntfy.quietTo = intIn(rn.quietTo, 0, 23, 8);
  const rsky = rs.sky && typeof rs.sky === 'object' ? rs.sky : {};
  const sky = {
    light: typeof rsky.light === 'boolean' ? rsky.light : db.settings.sky.light,
    place: rsky.place === null ? null : cleanPlace(rsky.place) || db.settings.sky.place,
  };
  let contact = db.settings.contact;
  try { if (rs.contact) contact = cleanContact(rs.contact); } catch { /* a broken number: keep the current person */ }
  const settings = {
    season: SEASON_OPTS.includes(rs.season) ? rs.season : db.settings.season,
    lang: LANG_OPTS.includes(rs.lang) ? rs.lang : db.settings.lang,
    seenLang: db.settings.seenLang,
    sky,
    contact,
    reflect: typeof rs.reflect === 'boolean' ? rs.reflect : db.settings.reflect,
    ntfy,
  };
  const goalIds = new Set();
  const goals = (Array.isArray(raw.goals) ? raw.goals : []).slice(0, 30).map((g) => {
    const c = g && typeof g === 'object' ? cleanGoal(g) : null;
    if (!c) return null;
    let id = typeof g.id === 'string' && ID_RE.test(g.id) && !goalIds.has(g.id) ? g.id : crypto.randomUUID();
    goalIds.add(id);
    const out = { id, ...c, createdAt: isoOf(g.createdAt) || new Date().toISOString() };
    if (isoOf(g.reachedAt)) out.reachedAt = isoOf(g.reachedAt);
    if (isoOf(g.redeemedAt)) out.redeemedAt = isoOf(g.redeemedAt);
    return out;
  }).filter(Boolean);
  return { habits, good, goals, garden, achievements, stats, settings, exportedAt: isoOf(raw.exportedAt) };
}

function applyRestore(data) {
  restoreSnapshot(); // what is about to be replaced
  const { exportedAt, ...rest } = data;
  db = normalize({ ...rest, secret: db.secret, id: db.id, notify: null });
  snapshotNotify(); // the phone should not hear old news again
  refresh();
  save();
}
const state = () => ({ habits: db.habits, good: db.good, goals: db.goals, garden: db.garden, achievements: db.achievements, stats: db.stats, settings: publicSettings(), now: new Date().toISOString(), today: today(), gardenId: db.id, storage: STORAGE });

refresh();
save();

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

function sendJSONFile(res, data, filename) {
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename.replace(/[^\w.-]/g, '_')}"`,
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data, null, 2));
}

function send(res, status, body, headers = {}) {
  const isObj = body !== null && typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(isObj ? JSON.stringify(body) : body);
}

function readBody(req, max = 1e6) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > max) { reject(new Error('too large')); req.destroy(); }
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

// "what it was" – the user's own words for a slip (McDonald's, chips, beer …): one spelling per word, a few dozen at most
function whatItem(s) { return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 40); }
function cleanWhat(list, max = 40) {
  const seen = new Set(), out = [];
  for (const x of (Array.isArray(list) ? list : []).slice(0, 200)) {
    const v = whatItem(x), k = v.toLocaleLowerCase();
    if (!v || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
    if (out.length >= max) break;
  }
  return out;
}
// a slip's "what" takes the spelling the tree already knows; new words join the tree's list for next time
function learnWhat(habit, list) {
  const known = cleanWhat(habit.what);
  const byKey = new Map(known.map((v) => [v.toLocaleLowerCase(), v]));
  const out = list.map((v) => byKey.get(v.toLocaleLowerCase()) || v);
  for (const v of out) {
    const k = v.toLocaleLowerCase();
    if (!byKey.has(k) && known.length < 40) { known.push(v); byKey.set(k, v); }
  }
  habit.what = known;
  return out;
}
function cleanTags(list) { return [...new Set((Array.isArray(list) ? list : []).map((t) => String(t).trim().slice(0, 24)).filter(Boolean))].slice(0, 8); }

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
    frame: frameOf(input, existing),
    askWhat: input.askWhat !== undefined ? !!input.askWhat : !!existing.askWhat,
    what: cleanWhat(input.what !== undefined ? input.what : existing.what),
  };
}
// the frame on the workbench and the shelf: only one that is unlocked; "none" or anything else means none
function frameOf(input, existing) {
  if (input.frame === undefined) return existing.frame || null;
  return input.frame !== 'none' && unlockedFrames(db.achievements).has(input.frame) ? input.frame : null;
}

// a good habit: done daily or n times a week; the plant grows with every check
function cleanGood(input, existing = {}) {
  const name = String(input.name ?? existing.name ?? '').trim().slice(0, 60);
  if (!name) throw new Error('name required');
  const per = input.per === 'week' || input.per === 'day' ? input.per : (existing.per || 'day');
  const times = per === 'week' ? Math.max(1, Math.min(7, Math.round(Number(input.times ?? existing.times ?? 3)) || 3)) : 1;
  const rem = input.remindAt !== undefined ? input.remindAt : existing.remindAt;
  const remindAt = rem === null || rem === '' || rem === undefined || !isFinite(Number(rem)) ? null : Math.max(0, Math.min(23, Math.round(Number(rem))));
  return {
    name, per, times, remindAt,
    plant: PLANTS[input.plant] ? input.plant : (existing.plant || 'moss'),
    reason: String(input.reason ?? existing.reason ?? '').slice(0, 280),
    frame: frameOf(input, existing),
  };
}

function cleanGarden(input, achievements = db.achievements, habits = [...db.habits, ...db.good]) {
  const allowed = unlockedItems(achievements);
  // seasonal decorations stay where they were put, even while they are packed away for the year
  const placedEvent = new Set(((db && db.garden && db.garden.items) || []).filter((it) => isEventItem(it.type)).map((it) => it.id));
  const items = [];
  for (const it of Array.isArray(input.items) ? input.items : []) {
    if (items.length >= MAX_ITEMS) break;
    if (!it || !ITEMS[it.type] || !(allowed.has(it.type) || (isEventItem(it.type) && placedEvent.has(String(it.id))))) continue;
    const x = within(it.x, 0, 1), y = within(it.y, 0.38, 1);
    if (x === null || y === null) continue;
    items.push({ id: String(it.id || crypto.randomUUID()).slice(0, 40), type: it.type, x, y, flip: !!it.flip });
  }
  const trees = {};
  for (const h of habits) {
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
  const scene = unlockedScenes(achievements).has(input.scene) ? input.scene : ((db && db.garden && db.garden.scene) || 'dawn');
  return { items, trees, streams, scene };
}

// ---------- phone notifications via ntfy ----------
const ts = (d) => new Date(d).getTime();

function localHour(now) {
  try { return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: process.env.TZ || undefined }).format(now)); }
  catch { return new Date(now).getHours(); }
}
function quietHour(cfg, h) {
  const a = cfg.quietFrom, b = cfg.quietTo;
  if (a == null || b == null || a === b) return false;
  return a < b ? h >= a && h < b : h >= a || h < b;
}
function quiet(cfg, now) { return quietHour(cfg, localHour(now)); }
// a heads-up half an hour before a tricky time – or before the quiet hours start, if they begin earlier
function warnAt(cfg, start) {
  for (let at = start - 30 * 60e3; at >= start - 3 * 3600e3; at -= 15 * 60e3) if (!quiet(cfg, at)) return at;
  return null;
}
function riskMessage(h, w, cfg, T) {
  const time = `${String(new Date(w.start).getHours()).padStart(2, '0')}:00`;
  const plans = h.plans || [];
  const click = cfg.appUrl ? `${cfg.appUrl.replace(/#.*$/, '')}#sos=${h.id}` : undefined;
  if (cfg.discreet) {
    return { title: T('A tricky time is coming'), click, tags: ['hourglass_flowing_sand'],
      message: plans.length ? T('From {time} it often gets hard. Your if-then plan is ready – and the SOS button, if a craving comes.', { time })
        : T('From {time} it often gets hard. The SOS button is there if a craving comes.', { time }) };
  }
  return { title: T('“{name}”: a tricky time is coming', { name: h.name }), click, tags: ['hourglass_flowing_sand'],
    message: [T('From {time} it often gets hard.', { time }), ...plans.map((p) => T('If {if}, then {then}.', { if: p.if || T('the craving comes'), then: p.then }))].join('\n') };
}
// the weekly look back goes out on Sunday at 19:00 – or a little earlier if the quiet hours have begun by then
function weeklyHour(cfg) { for (let h = 19; h >= 12; h--) if (!quietHour(cfg, h)) return h; return 19; }
function careCycle(h) {
  return h.care && h.care.since && ts(h.care.since) >= currentStart(h) ? h.care.since : String(currentStart(h));
}
// remember what the phone already knows, so switching notifications on does not flood it
function snapshotNotify() {
  const now = Date.now(), habits = {};
  for (const h of db.habits) habits[h.id] = { stage: stageInfo(now - currentStart(h)).index, careCycle: wildOf(h, now).length >= db.settings.ntfy.careAt ? careCycle(h) : null };
  db.notify = { habits, good: {}, ach: Object.keys(db.achievements), goals: db.goals.filter((g) => g.reachedAt).map((g) => g.id), orderWaiting: ordersOf(db.stats, now).waiting, error: null };
}

function rewardName(a, L) {
  const T = (k, v) => tl(L, k, v);
  if (a.reward.item) return T('New for your garden: {name}', { name: T(ITEMS[a.reward.item].name) });
  if (a.reward.frame) return T('New frame for your trees: {name}', { name: T(FRAMES[a.reward.frame].name) });
  if (a.reward.scene) return T('New horizon: {name}', { name: T(SCENES[a.reward.scene].name) });
  return T('New leaf colour: {name}', { name: T(PALETTES[a.reward.palette].name) });
}

async function ntfySend(cfg, msgs) {
  const base = String(cfg.url || 'https://ntfy.sh').replace(/\/+$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.token) {
    headers.Authorization = cfg.token.includes(':') && !cfg.token.startsWith('tk_')
      ? 'Basic ' + Buffer.from(cfg.token).toString('base64') : 'Bearer ' + cfg.token;
  }
  for (const m of msgs) {
    const res = await fetch(base, {
      method: 'POST', headers, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ topic: cfg.topic, title: m.title, message: m.message, tags: m.tags, priority: m.priority || 3, ...(m.click || cfg.appUrl ? { click: m.click || cfg.appUrl } : {}) }),
    });
    if (!res.ok) throw new Error(`ntfy answered ${res.status} ${(await res.text().catch(() => '')).slice(0, 120)}`);
  }
}

// Sunday evening: a short look back at the week. Numbers only – no habit names, whatever the discreet setting.
function weeklySummary(L = serverLang(), now = Date.now()) {
  const T = (k, v) => tl(L, k, v);
  const day = today(), monday = weekOf(day);
  const from = parseDay(monday).getTime(), to = now;
  const inWeek = (iso) => { const t = new Date(iso).getTime(); return t >= from && t <= to; };
  const days = [];
  for (let k = monday; k <= day; k = addDays(k, 1)) days.push(k);
  const parts = [];
  if (db.habits.length) {
    const tracked = days.filter((k) => db.habits.some((h) => dayKey(new Date(h.startedAt)) <= k));
    const slipDays = new Set(db.habits.flatMap((h) => h.relapses.filter((x) => inWeek(x.at)).map((x) => dayKey(new Date(x.at)))));
    if (tracked.length) parts.push(T('{n} of {m} days without a slip', { n: tracked.filter((k) => !slipDays.has(k)).length, m: tracked.length }));
  }
  const checks = db.good.reduce((a, g) => a + g.checks.filter((k) => k >= monday && k <= day).length, 0);
  if (checks) parts.push(checks === 1 ? T('1 check') : T('{n} checks', { n: checks }));
  let stages = 0, kept = 0;
  for (const h of db.habits) for (const st of streaksOf(h, now)) {
    for (let i = 1; i < STAGES.length; i++) { const at = st.start + STAGES[i].at; if (at >= st.end) break; if (at >= from && at <= to) stages++; }
    kept += ((h.costPerDay || 0) * Math.max(0, Math.min(st.end, to) - Math.max(st.start, from))) / 86400000;
  }
  if (stages) parts.push(stages === 1 ? T('1 new stage') : T('{n} new stages', { n: stages }));
  const ach = Object.values(db.achievements).filter(inWeek).length;
  if (ach) parts.push(ach === 1 ? T('1 achievement') : T('{n} achievements', { n: ach }));
  const urges = db.habits.reduce((a, h) => a + (h.urges || []).filter((u) => inWeek(u.at)).length, 0);
  if (urges) parts.push(urges === 1 ? T('rode out 1 craving') : T('rode out {n} cravings', { n: urges }));
  if (kept >= 1) parts.push(T('{money} kept', { money: new Intl.NumberFormat(locale(L) || 'en-US', { style: 'currency', currency: process.env.CURRENCY || 'EUR', maximumFractionDigits: 0 }).format(kept) }));
  if (!parts.length) return null;
  const best = db.habits.reduce((m, h) => Math.max(m, now - currentStart(h)), 0);
  const lines = [parts.join(' · ')];
  if (best >= 86400000) lines.push(T('Longest streak right now: {time}', { time: durShort(best, L) }));
  return { title: T('Your week in the garden'), message: lines.join('\n'), tags: ['seedling', 'calendar'] };
}

let notifying = false;
async function notifyTick() {
  const cfg = db.settings.ntfy;
  if (!cfg.enabled || !cfg.topic || notifying) return;
  const now = Date.now();
  if (quiet(cfg, now)) return; // events wait until the quiet hours are over
  if (!db.notify) { snapshotNotify(); save(); return; }
  const N = db.notify, msgs = [];
  const before = JSON.stringify(N);
  const L = serverLang(), T = (k, v) => tl(L, k, v);
  for (const h of db.habits) {
    const n = (N.habits[h.id] ||= {});
    const ms = now - currentStart(h), st = stageInfo(ms);
    const who = cfg.discreet ? T('A tree') : T('“{q}”', { q: h.name });
    if (n.stage === undefined || st.index < n.stage) n.stage = st.index;
    else if (st.index > n.stage) {
      n.stage = st.index;
      if (cfg.stages && st.index >= cfg.minStage) msgs.push({ title: T('{who} grew to stage {n}', { who, n: st.index }), message: T('{stage} · {time} strong. Keep going!', { stage: T(st.name), time: durShort(ms, L) }), tags: ['seedling'] });
    }
    const wild = wildOf(h, now).length;
    if (wild >= cfg.careAt && n.careCycle !== careCycle(h)) {
      n.careCycle = careCycle(h);
      if (cfg.care) msgs.push({ title: T('{who} needs some care', { who }), message: T('{n} spots to trim or pluck – a few snips and it looks great again.', { n: wild }), tags: ['scissors'] });
    }
  }
  for (const id of Object.keys(N.habits)) if (!db.habits.some((h) => h.id === id)) delete N.habits[id];
  for (const a of ACHIEVEMENTS) {
    if (!db.achievements[a.id] || N.ach.includes(a.id)) continue;
    N.ach.push(a.id);
    if (cfg.achievements) msgs.push({ title: T('Achievement unlocked: {name}', { name: achText(a, T).name }), message: rewardName(a, L), tags: ['trophy'] });
  }
  // a savings goal the jar now covers
  N.goals ||= [];
  for (const g of db.goals) {
    if (!g.reachedAt || g.redeemedAt || N.goals.includes(g.id)) continue;
    N.goals.push(g.id);
    if (cfg.goals === false) continue;
    const amount = new Intl.NumberFormat(locale(L) || 'en-US', { style: 'currency', currency: process.env.CURRENCY || 'EUR' }).format(g.amount);
    msgs.push(cfg.discreet
      ? { title: T('A savings goal is reached'), message: T('Your savings jar holds enough – treat yourself!'), tags: ['tada'] }
      : { title: T('Savings goal reached: {name}', { name: g.name }), message: T('{money} are together – treat yourself!', { money: amount }), tags: ['tada'] });
  }
  N.goals = N.goals.filter((id) => db.goals.some((g) => g.id === id));
  const o = ordersOf(db.stats, now);
  if (o.waiting > (N.orderWaiting || 0) && cfg.orders) {
    const { shape, visitor } = orderAt(o.serial);
    msgs.push({ title: T('A visitor is waiting at your workbench'), message: T('{visitor} would like a bush shaped like {a_shape}.', { visitor: T(visitor.name), a_shape: T(SHAPES[shape].a), shape: T(SHAPES[shape].name) }), tags: ['scissors', 'herb'] });
  }
  N.orderWaiting = o.waiting;
  // good habits: one gentle reminder a day at the chosen hour, only if it is not done yet
  N.good ||= {};
  const day = today(), hour = localHour(now);
  for (const g of db.good) {
    if (g.remindAt === null || g.remindAt === undefined || hour < g.remindAt || N.good[g.id] === day) continue;
    N.good[g.id] = day;
    const gs = goodStats(g, day);
    if (gs.doneToday || gs.met) continue;
    msgs.push(cfg.discreet
      ? { title: T('A good habit is waiting'), message: T('A little water keeps your plant fresh.'), tags: ['droplet'] }
      : { title: T('{name} – done today?', { name: g.name }), message: gs.streak ? T('Your streak: {n} – keep it going.', { n: gs.streak }) : T('A little water keeps your plant fresh.'), tags: ['droplet'] });
  }
  for (const id of Object.keys(N.good)) if (!db.good.some((g) => g.id === id)) delete N.good[id];
  // Sunday evening: the week in numbers, once
  let weekly = null;
  if (cfg.weekly !== false && new Date(now).getDay() === 0 && hour >= weeklyHour(cfg) && N.weekly !== weekOf(day)) {
    N.weekly = weekOf(day);
    weekly = weeklySummary(L, now);
  }
  // a heads-up shortly before a time of day that is often hard – sent on its own, it can't wait for a batch
  const risky = [];
  N.risk ||= {};
  if (cfg.risk !== false) {
    for (const h of db.habits) {
      const w = riskWindow(riskOf(h, now), now);
      if (!w || N.risk[h.id] === w.start) continue;
      const at = warnAt(cfg, w.start);
      if (at === null || now < at || now >= w.start + 15 * 60e3) continue;
      N.risk[h.id] = w.start;
      risky.push(riskMessage(h, w, cfg, T));
    }
    for (const id of Object.keys(N.risk)) if (!db.habits.some((h) => h.id === id)) delete N.risk[id];
  }
  // discreet messages all read the same: one is enough
  const heads = cfg.discreet ? risky.slice(0, 1) : risky;
  if (msgs.length || weekly || heads.length) {
    notifying = true;
    const batch = msgs.length > 3
      ? [{ title: T('News from your garden'), message: msgs.map((m) => '• ' + m.title).join('\n'), tags: ['seedling'] }] : msgs;
    batch.push(...heads);
    if (weekly) batch.push(weekly);
    try { await ntfySend(cfg, batch); N.error = null; }
    catch (e) { N.error = `${new Date().toISOString()} ${e.message}`; console.error('ntfy:', e.message); }
    finally { notifying = false; }
  }
  if (JSON.stringify(N) !== before) save();
}
setTimeout(() => notifyTick().catch((e) => console.error(e)), 15_000);
// once a minute: time-based achievements and savings goals, then the phone
setInterval(() => { try { refresh(); } catch (e) { console.error(e); } notifyTick().catch((e) => console.error(e)); }, 60_000);

const localDay = today;

// small summary for dashboards such as Homepage (customapi widget); ?lang=de|en picks the language,
// ?discreet=1 leaves out every habit name (a start page is often seen by others in the household)
function widget(L = serverLang(), discreet = false) {
  const now = Date.now();
  const rows = db.habits.map((h) => ({ h, ms: now - currentStart(h), wild: wildOf(h, now).length }));
  const best = rows.reduce((a, r) => (!a || r.ms > a.ms ? r : a), null);
  const kept = db.habits.reduce((a, h) => a + (h.costPerDay || 0) * (now - currentStart(h)) / 86400000, 0);
  const cur = process.env.CURRENCY || 'EUR';
  return {
    trees: rows.length,
    longest: best ? durShort(best.ms, L) : '–',
    longestName: best && !discreet ? best.h.name : '',
    longestDays: best ? Math.floor(best.ms / 86400000) : 0,
    topStage: best ? `${stageInfo(best.ms).index}/${MAX_STAGE}` : '–',
    needCare: rows.filter((r) => r.wild >= 3).length,
    achievements: `${Object.keys(db.achievements).length}/${ACHIEVEMENTS.length}`,
    kept: new Intl.NumberFormat(locale(L) || 'en-US', { style: 'currency', currency: cur }).format(kept),
    keptValue: Math.round(kept * 100) / 100,
    habits: rows.map((r) => ({ ...(discreet ? {} : { name: r.h.name }), streak: durShort(r.ms, L), days: Math.floor(r.ms / 86400000), stage: stageInfo(r.ms).index, stageName: tl(L, stageInfo(r.ms).name), wild: r.wild })),
    // good habits: how many plants, how many are done today (or this week)
    plants: db.good.length,
    plantsDone: db.good.length ? `${db.good.filter((g) => { const s = goodStats(g, today()); return s.doneToday || s.met; }).length}/${db.good.length}` : '–',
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
  // for dashboards such as Lab Dash or Uptime Kuma: answers without a login and tells nothing about the garden
  if (parts[0] === 'health') return send(res, 200, { ok: true });
  if (parts[0] === 'session') {
    return send(res, 200, { authRequired: !!PASSWORD, authed: authed(req), currency: process.env.CURRENCY || 'EUR', lang: db.settings.lang });
  }
  if (parts[0] === 'widget' && method === 'GET') {
    const key = new URL(req.url, 'http://x').searchParams.get('key') || req.headers['x-widget-key'] || '';
    const keyOk = WIDGET_KEY && key.length === WIDGET_KEY.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(WIDGET_KEY));
    if (PASSWORD && !keyOk && !authed(req)) return send(res, 401, { error: 'set WIDGET_KEY and pass it as ?key=' });
    const sp = new URL(req.url, 'http://x').searchParams, q = sp.get('lang');
    const discreet = ['1', 'true', 'yes'].includes(String(sp.get('discreet')).toLowerCase());
    return send(res, 200, widget(q ? pickLang(q, [serverLang()]) : serverLang(), discreet), { 'Access-Control-Allow-Origin': '*' });
  }
  if (!authed(req)) return send(res, 401, { error: 'unauthorized' });

  if (parts[0] === 'logout' && method === 'POST') {
    return send(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` });
  }

  if (parts[0] === 'state' && method === 'GET') { noteBrowserLang(req); refresh(); return send(res, 200, state()); }

  // ---------- backup: download, restore (with a dry run first), automatic snapshots ----------
  if (parts[0] === 'backup' && method === 'GET') {
    return sendJSONFile(res, exportOf(db), `habitree-backup-${today()}.json`);
  }
  if (parts[0] === 'restore' && method === 'POST') {
    const data = importOf(await readBody(req, 25e6));
    if (new URL(req.url, 'http://x').searchParams.get('dry')) return send(res, 200, { exportedAt: data.exportedAt, ...countsOf(data) });
    applyRestore(data);
    return send(res, 200, state());
  }
  if (parts[0] === 'backups') {
    const snaps = snapshotFiles();
    if (!parts[1] && method === 'GET') {
      const snapshots = snaps.map((s) => {
        try { return { name: s.name, kind: s.kind, at: new Date(s.mtime).toISOString(), ...countsOf(importOf(JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, s.name), 'utf8')))) }; }
        catch { return null; }
      }).filter(Boolean);
      return send(res, 200, { snapshots });
    }
    const snap = snaps.find((s) => s.name === parts[1]);
    if (!snap || !SNAP_RE.test(parts[1])) return send(res, 404, { error: 'snapshot not found' });
    const data = importOf(JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, snap.name), 'utf8')));
    if (!parts[2] && method === 'GET') {
      const { exportedAt, ...d } = data;
      return sendJSONFile(res, exportOf(d, new Date(snap.mtime).toISOString()), 'habitree-' + snap.name);
    }
    if (parts[2] === 'restore' && method === 'POST') { applyRestore(data); return send(res, 200, state()); }
    return send(res, 405, { error: 'method not allowed' });
  }

  if (parts[0] === 'settings' && method === 'PUT') {
    const b = await readBody(req), S = db.settings, n = S.ntfy;
    if (b.season !== undefined) S.season = SEASON_OPTS.includes(b.season) ? b.season : 'auto';
    if (b.lang !== undefined) S.lang = LANG_OPTS.includes(b.lang) ? b.lang : 'auto';
    if (b.contact && typeof b.contact === 'object') S.contact = cleanContact(b.contact, S.contact);
    if (typeof b.reflect === 'boolean') S.reflect = b.reflect;
    if (b.sky && typeof b.sky === 'object') {
      if (typeof b.sky.light === 'boolean') S.sky.light = b.sky.light;
      if (b.sky.place === null) S.sky.place = null;
      else if (b.sky.place !== undefined) {
        const p = cleanPlace(b.sky.place);
        if (!p) throw new Error('please pick a place from the list');
        S.sky.place = p;
      }
      wxCache = null;
    }
    if (b.ntfy && typeof b.ntfy === 'object') {
      const x = b.ntfy, wasOn = n.enabled && n.topic;
      const url = (v) => { v = String(v || '').trim(); if (v && !/^https?:\/\/[^\s]+$/i.test(v)) throw new Error('please enter an address starting with http:// or https://'); return v.slice(0, 200); };
      const int = (v, a, z, d) => { const k = parseInt(v, 10); return isFinite(k) ? Math.max(a, Math.min(z, k)) : d; };
      if (x.enabled !== undefined) n.enabled = !!x.enabled;
      if (x.url !== undefined) n.url = url(x.url) || 'https://ntfy.sh';
      if (x.topic !== undefined) {
        const t = String(x.topic || '').trim();
        if (t && !/^[A-Za-z0-9_-]{1,64}$/.test(t)) throw new Error('the topic may only contain letters, digits, - and _');
        n.topic = t;
      }
      if (typeof x.token === 'string' && x.token.trim()) n.token = x.token.trim().slice(0, 200);
      if (x.clearToken) n.token = '';
      if (x.appUrl !== undefined) n.appUrl = url(x.appUrl);
      for (const k of ['care', 'stages', 'achievements', 'orders', 'weekly', 'risk', 'goals', 'discreet']) if (x[k] !== undefined) n[k] = !!x[k];
      if (x.careAt !== undefined) n.careAt = int(x.careAt, 1, 9, 3);
      if (x.minStage !== undefined) n.minStage = int(x.minStage, 0, MAX_STAGE, 9);
      if (x.quietFrom !== undefined) n.quietFrom = int(x.quietFrom, 0, 23, 22);
      if (x.quietTo !== undefined) n.quietTo = int(x.quietTo, 0, 23, 8);
      if (!wasOn && n.enabled && n.topic) snapshotNotify();
    }
    save();
    return send(res, 200, state());
  }

  // savings goals: one jar for all trees, every goal draws from it
  if (parts[0] === 'goals') {
    const id = parts[1];
    if (!id && method === 'POST') {
      if (db.goals.length >= 30) throw new Error('that is enough goals for now');
      const g = cleanGoal(await readBody(req));
      if (!g) throw new Error('please give the goal a name and an amount of at least 1');
      db.goals.push({ id: crypto.randomUUID(), ...g, createdAt: new Date().toISOString() });
      save(); refresh();
      return send(res, 201, state());
    }
    const goal = id && db.goals.find((x) => x.id === id);
    if (!goal) return send(res, 404, { error: 'not found' });
    if (method === 'PUT') {
      const b = await readBody(req);
      if (b.name !== undefined || b.amount !== undefined) {
        const g = cleanGoal({ name: b.name ?? goal.name, amount: b.amount ?? goal.amount });
        if (!g) throw new Error('please give the goal a name and an amount of at least 1');
        if (g.amount !== goal.amount) delete goal.reachedAt;
        Object.assign(goal, g);
      }
      if (b.redeemed === true && !goal.redeemedAt) goal.redeemedAt = new Date().toISOString();
      if (b.redeemed === false) delete goal.redeemedAt;
      save(); refresh();
      return send(res, 200, state());
    }
    if (method === 'DELETE') {
      db.goals = db.goals.filter((x) => x !== goal);
      save();
      return send(res, 200, state());
    }
  }

  if (parts[0] === 'weather' && method === 'GET') return send(res, 200, await weatherNow());
  if (parts[0] === 'geocode' && method === 'GET') {
    const q = String(new URL(req.url, 'http://x').searchParams.get('q') || '').trim().slice(0, 80);
    if (q.length < 2) return send(res, 200, []);
    try { return send(res, 200, await geocode(q, serverLang())); }
    catch (e) { console.error('town search:', e.message); return send(res, 502, { error: 'the town search is not reachable right now' }); }
  }

  if (parts[0] === 'notify' && parts[1] === 'weekly' && method === 'POST') {
    const cfg = db.settings.ntfy;
    if (!cfg.topic) throw new Error('please choose a topic first');
    const w = weeklySummary() || { title: tl(serverLang(), 'Your week in the garden'), message: tl(serverLang(), 'Nothing to report yet – your first tree or plant will change that.'), tags: ['seedling'] };
    try { await ntfySend(cfg, [w]); } catch (e) { throw new Error('could not reach ntfy: ' + e.message); }
    return send(res, 200, { ok: true });
  }
  if (parts[0] === 'notify' && parts[1] === 'test' && method === 'POST') {
    const cfg = db.settings.ntfy;
    if (!cfg.topic) throw new Error('please choose a topic first');
    try {
      await ntfySend(cfg, [{ title: 'Habitree', message: tl(serverLang(), 'Notifications work. Your garden will let you know when it needs you.'), tags: ['seedling'] }]);
    } catch (e) { throw new Error('could not reach ntfy: ' + e.message); }
    return send(res, 200, { ok: true });
  }

  if (parts[0] === 'orders' && method === 'POST') {
    const b = await readBody(req), now = Date.now();
    const q = takeOrder(db.stats.orderQueue, now);
    if (!q) throw new Error('no visitor is waiting right now');
    const { shape, visitor } = orderAt(db.stats.orderCount);
    const score = Math.max(0, Math.min(100, Math.round(Number(b.score) || 0)));
    const stars = Math.max(0, Math.min(3, Math.round(Number(b.stars) || 0)));
    db.stats.orderQueue = q;
    db.stats.orderCount += 1;
    db.stats.orders = [...db.stats.orders, { shape, visitor: visitor.id, score, stars, at: new Date(now).toISOString() }].slice(-300);
    save(); refresh();
    return send(res, 200, state());
  }

  if (parts[0] === 'garden' && method === 'PUT') {
    db.garden = cleanGarden(await readBody(req));
    save(); refresh();
    return send(res, 200, state());
  }

  // ---------- good habits ----------
  if (parts[0] === 'good') {
    const [, gid, gsub] = parts;
    if (!gid && method === 'POST') {
      const g = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), checks: [], ...cleanGood(await readBody(req)) };
      db.good.push(g); save(); refresh();
      return send(res, 201, state());
    }
    const g = db.good.find((x) => x.id === gid);
    if (!g) return send(res, 404, { error: 'habit not found' });
    if (!gsub && method === 'PUT') { Object.assign(g, cleanGood(await readBody(req), g)); save(); refresh(); return send(res, 200, state()); }
    // a secret link that checks the habit off without opening the app (shortcuts, Siri, NFC stickers)
    if (gsub === 'quick' && method === 'POST') { g.quick = crypto.randomBytes(18).toString('base64url'); save(); return send(res, 200, state()); }
    if (gsub === 'quick' && method === 'DELETE') { delete g.quick; save(); return send(res, 200, state()); }
    if (!gsub && method === 'DELETE') {
      db.good = db.good.filter((x) => x.id !== gid);
      delete db.garden.trees[gid];
      save();
      return send(res, 200, state());
    }
    // check or uncheck a day: today, or a day of the last two weeks that was forgotten
    if (gsub === 'check' && method === 'POST') {
      const b = await readBody(req), day = String(b.day || today());
      if (!DAY_RE.test(day) || day > addDays(today(), 1) || day < addDays(today(), -14)) throw new Error('invalid date');
      const set = new Set(g.checks);
      if (b.done === false) set.delete(day); else set.add(day);
      g.checks = [...set].sort().slice(-5000);
      save(); refresh();
      return send(res, 200, state());
    }
    return send(res, 405, { error: 'method not allowed' });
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

  // the gardener's styling – every saved version is kept, so nothing is ever lost
  if (sub === 'style' && method === 'PUT') {
    const b = await readBody(req), now = new Date().toISOString();
    const next = cleanStyle(b.style);
    const best = Math.max(...streaksOf(habit, Date.now()).map((x) => x.dur));
    if (next.pot !== null && next.pot > potTierFor(stageInfo(best).index)) next.pot = null;
    const prev = cleanStyle(habit.style);
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      if (!styleIsNatural(prev)) habit.styleHistory = [...(habit.styleHistory || []), { at: habit.styleAt || now, style: prev }].slice(-12);
      if (styleIsNatural(next)) delete habit.style; else habit.style = next;
      habit.styleAt = now;
      save();
    }
    return send(res, 200, state());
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

  // if-then plans: what to do when it gets hard
  if (sub === 'plans' && !subId && method === 'PUT') {
    const plans = cleanPlans((await readBody(req)).plans);
    if (plans.length) habit.plans = plans; else delete habit.plans;
    save();
    return send(res, 200, state());
  }

  // a craving ridden out with the SOS button
  if (sub === 'urges' && !subId && method === 'POST') {
    const body = await readBody(req);
    (habit.urges ||= []).push({ at: new Date().toISOString(), min: intIn(body.minutes, 0, 240, 0) });
    if (habit.urges.length > 3000) habit.urges = habit.urges.slice(-3000);
    save(); refresh();
    return send(res, 201, state());
  }
  if (sub === 'relapses') {
    if (!subId && method === 'POST') {
      const body = await readBody(req);
      const at = parseDate(body.at, new Date().toISOString());
      if (new Date(at) < new Date(habit.startedAt)) throw new Error('that is before you started tracking this habit');
      const tags = cleanTags(body.tags), what = learnWhat(habit, cleanWhat(body.what, 8));
      habit.relapses.push({ id: crypto.randomUUID(), at, note: String(body.note || '').slice(0, 280), ...(tags.length ? { tags } : {}), ...(what.length ? { what } : {}) });
      habit.relapses.sort((a, b) => new Date(a.at) - new Date(b.at));
      save(); refresh();
      return send(res, 201, state());
    }
    if (subId && method === 'PUT') {
      const r = habit.relapses.find((x) => x.id === subId);
      if (!r) return send(res, 404, { error: 'not found' });
      const body = await readBody(req);
      if (body.note !== undefined) r.note = String(body.note || '').slice(0, 280);
      if (body.tags !== undefined) { const tags = cleanTags(body.tags); if (tags.length) r.tags = tags; else delete r.tags; }
      if (body.what !== undefined) { const what = learnWhat(habit, cleanWhat(body.what, 8)); if (what.length) r.what = what; else delete r.what; }
      save(); refresh();
      return send(res, 200, state());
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
    if (url.pathname.startsWith('/q/')) return await quickLink(req, res, url.pathname.slice(3));
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    send(res, 400, { error: e.message });
  }
}).listen(PORT, () => {
  console.log(`Habitree listening on :${PORT} (data: ${DATA_FILE}, password: ${PASSWORD ? 'on' : 'off'})`);
});
