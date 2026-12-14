// Shared game rules – imported by the browser AND the server.
// Pure data + functions, no DOM.

export const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;

// ---------- growth stages ----------
// Fast in the first hours (when quitting is hardest), slower later.
export const STAGES = [
  { at: 0, name: 'Seed' },
  { at: 10 * MIN, name: 'Awakening' },
  { at: 30 * MIN, name: 'First root' },
  { at: HOUR, name: 'Hook' },
  { at: 2 * HOUR, name: 'Unfurling' },
  { at: 4 * HOUR, name: 'Seed leaves' },
  { at: 8 * HOUR, name: 'First true leaf' },
  { at: 12 * HOUR, name: 'Seedling' },
  { at: 18 * HOUR, name: 'Leafing out' },
  { at: DAY, name: 'Sapling' },
  { at: 1.5 * DAY, name: 'First branch' },
  { at: 2 * DAY, name: 'Branching' },
  { at: 3 * DAY, name: 'Young tree' },
  { at: 4 * DAY, name: 'Thickening' },
  { at: 5 * DAY, name: 'First shaping' },
  { at: 6 * DAY, name: 'Wired' },
  { at: 7 * DAY, name: 'Rooted' },
  { at: 10 * DAY, name: 'Leaf pads' },
  { at: 14 * DAY, name: 'Canopy' },
  { at: 21 * DAY, name: 'Ramification' },
  { at: 30 * DAY, name: 'Taking shape' },
  { at: 45 * DAY, name: 'Dense crown' },
  { at: 60 * DAY, name: 'Steady' },
  { at: 90 * DAY, name: 'Mature trunk' },
  { at: 120 * DAY, name: 'Moss carpet' },
  { at: 150 * DAY, name: 'First blossoms' },
  { at: 180 * DAY, name: 'In bloom' },
  { at: 240 * DAY, name: 'Seasoned' },
  { at: 300 * DAY, name: 'Weathered' },
  { at: 365 * DAY, name: 'Ancient' },
  { at: 545 * DAY, name: 'Venerable' },
  { at: 730 * DAY, name: 'Legendary' },
  { at: 1095 * DAY, name: 'Eternal' },
];
export const MAX_STAGE = STAGES.length - 1;

export function stageInfo(ms) {
  let index = 0;
  while (index < MAX_STAGE && ms >= STAGES[index + 1].at) index++;
  const cur = STAGES[index], next = STAGES[index + 1] || null;
  return {
    index,
    name: cur.name,
    next,
    progress: next ? Math.min(1, Math.max(0, (ms - cur.at) / (next.at - cur.at))) : 1,
    remaining: next ? next.at - ms : 0,
  };
}

// ---------- leaf colours ----------
export const PALETTES = {
  moss:     { name: 'Moss',     dark: '#5c7848', mid: '#7f9b62', light: '#abc088', accent: '#fbf6ec' },
  pine:     { name: 'Pine',     dark: '#33503f', mid: '#4f7058', light: '#80a083', accent: '#f1e6c6' },
  maple:    { name: 'Maple',    dark: '#913d2c', mid: '#bb5a40', light: '#de8d62', accent: '#f4c653' },
  blossom:  { name: 'Blossom',  dark: '#c07d8c', mid: '#dea6b2', light: '#f3ccd4', accent: '#fffaf6' },
  ginkgo:   { name: 'Ginkgo',   dark: '#a9852d', mid: '#d0ab4b', light: '#ecd58d', accent: '#fff8e2' },
  wisteria: { name: 'Wisteria', dark: '#5e4b88', mid: '#8771b2', light: '#bba9da', accent: '#f6f0fc', locked: true },
  frost:    { name: 'Frost',    dark: '#4b6f80', mid: '#7ea2b1', light: '#c5dbe3', accent: '#ffffff', locked: true },
  aurum:    { name: 'Aurum',    dark: '#97711f', mid: '#c9992d', light: '#edca5c', accent: '#fff4c8', locked: true },
  jade:     { name: 'Jade',     dark: '#2f6b5c', mid: '#4f9180', light: '#8cc2b0', accent: '#f2fbf6', locked: true },
};

// ---------- garden items ----------
// w = width in % of the garden width when placed at the very front
// ---------- garden horizons ----------
export const SCENES = {
  dawn:   { name: 'Dawn hills' },
  fuji:   { name: 'Mount Fuji', locked: true },
  night:  { name: 'Moonlit night', locked: true },
  autumn: { name: 'Autumn valley', locked: true },
  sakura: { name: 'Sakura spring', locked: true },
  sea:    { name: 'Coast', locked: true },
};

// ---------- care: wild growth comes back over time ----------
export const WILD_EVERY = 5 * HOUR, WILD_MAX = 9;

// ---------- pots: which pot a tree has reached ----------
export const POT_NAMES = ['Kraft cup', 'Terracotta', 'Slate', 'Indigo glaze', 'Celadon', 'Black & gold'];
export const potTierFor = (s) => (s >= 31 ? 5 : s >= 26 ? 4 : s >= 20 ? 3 : s >= 14 ? 2 : s >= 9 ? 1 : 0);

// ---------- styling: what the gardener changed on a tree ----------
// parts: 'apex', 'b0'..'b6' (branches), 'b0f0'..'b6f2' (side branches)
export const PART_RE = /^(apex|b[0-6](f[0-2])?)$/;
export function cleanStyle(x = {}) {
  const num = (v, a, b, d = null) => (v === null || v === undefined || v === '' || !isFinite(+v) ? d : Math.max(a, Math.min(b, +v)));
  const out = { cut: [], pad: {}, wire: {}, lean: null, move: null, height: null, pot: null };
  if (!x || typeof x !== 'object') return out;
  out.cut = [...new Set((Array.isArray(x.cut) ? x.cut : []).filter((p) => PART_RE.test(p)))].slice(0, 40);
  for (const [k, v] of Object.entries(x.pad || {})) if (PART_RE.test(k) && num(v, 0.4, 1.4) !== null && Math.abs(v - 1) > 0.001) out.pad[k] = Math.round(num(v, 0.4, 1.4) * 100) / 100;
  for (const [k, v] of Object.entries(x.wire || {})) if (/^b[0-6]$/.test(k) && num(v, -45, 45) !== null && Math.round(v)) out.wire[k] = Math.round(num(v, -45, 45));
  out.lean = num(x.lean, -0.5, 0.5);
  out.move = num(x.move, 0, 0.16);
  out.height = num(x.height, 0.75, 1.2);
  out.pot = x.pot === null || x.pot === undefined ? null : Math.round(num(x.pot, 0, 5, 0));
  return out;
}
export const styleIsNatural = (st) => {
  const c = cleanStyle(st);
  return !c.cut.length && !Object.keys(c.pad).length && !Object.keys(c.wire).length && c.lean === null && c.move === null && c.height === null && c.pot === null;
};

// ---------- seasons (northern hemisphere, by month) ----------
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export function seasonOf(date = new Date()) {
  const m = date.getMonth(); // 0 = January
  return m <= 1 || m === 11 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}

// ---------- topiary orders (a visitor brings a bush and wants a shape) ----------
export const ORDER_EVERY = 8 * HOUR, ORDER_MAX = 3;
export const SHAPES = {
  ball:     { name: 'Round ball', a: 'a round ball' },
  heart:    { name: 'Heart', a: 'a heart' },
  cloud:    { name: 'Cloud', a: 'a cloud' },
  star:     { name: 'Star', a: 'a star' },
  mushroom: { name: 'Mushroom', a: 'a mushroom' },
  pine:     { name: 'Little pine', a: 'a little pine' },
  diamond:  { name: 'Diamond', a: 'a diamond' },
  moon:     { name: 'Crescent moon', a: 'a crescent moon' },
};
export const VISITORS = [
  { id: 'frog', name: 'Kero the frog', bush: ['#6f8f4e', '#8fae68', '#b4cb8b'] },
  { id: 'luckycat', name: 'Maneki the cat', bush: ['#4f7a5a', '#6f9a78', '#9cc0a0'] },
  { id: 'deer', name: 'Shika the deer', bush: ['#7a8f3e', '#9cb056', '#c3d17f'] },
  { id: 'crane', name: 'Tsuru the crane', bush: ['#3f6a57', '#5b8a73', '#8db5a0'] },
];
// Orders arrive every ORDER_EVERY (the first one right away); at most ORDER_MAX wait at once.
// queue = { since, done }: orders appear at since + k * ORDER_EVERY, `done` of them were taken.
export function ordersOf(stats = {}, now = Date.now()) {
  const q = stats.orderQueue || { since: new Date(now).toISOString(), done: 0 };
  const since = ts(q.since), done = q.done || 0;
  const appeared = Math.floor((now - since) / ORDER_EVERY) + 1;
  const waiting = Math.max(0, Math.min(ORDER_MAX, appeared - done));
  return { waiting, serial: stats.orderCount ?? (stats.orders || []).length, nextAt: waiting >= ORDER_MAX ? null : since + Math.max(0, appeared) * ORDER_EVERY };
}
// server side: take one waiting order, returns the new queue (or null if none is waiting)
export function takeOrder(q, now) {
  const since = ts(q.since);
  let done = q.done || 0;
  const appeared = Math.floor((now - since) / ORDER_EVERY) + 1;
  if (Math.min(ORDER_MAX, appeared - done) <= 0) return null;
  if (appeared - done > ORDER_MAX) done = appeared - ORDER_MAX; // a long break does not pile up orders
  done += 1;
  return appeared - done <= 0 ? { since: new Date(now + ORDER_EVERY).toISOString(), done: 0 } : { since: q.since, done };
}
export function orderAt(serial) {
  const keys = Object.keys(SHAPES);
  // a fixed but varied sequence of shapes and visitors
  return { shape: keys[(serial * 5 + 2) % keys.length], visitor: VISITORS[(serial * 3 + 1) % VISITORS.length] };
}

// indices of wild growth (shoots, weeds, dead leaves) currently on a tree
export function wildOf(h, now) {
  const cs = currentStart(h);
  const care = h.care || {};
  const fresh = !care.since || ts(care.since) < cs;
  const since = fresh ? cs : ts(care.since);
  const cut = fresh ? [] : care.cut || [];
  const n = Math.min(WILD_MAX, Math.max(0, Math.floor((now - since) / WILD_EVERY)));
  const out = [];
  for (let k = 0; k < n; k++) if (!cut.includes(k)) out.push(k);
  return out;
}

export const ITEMS = {
  rock:      { name: 'Rock', w: 6.5, starter: true },
  grass:     { name: 'Grass tuft', w: 4.2, starter: true },
  wishlantern: { name: 'Wish lantern', w: 4.4, starter: true }, // fills with the savings for your goal
  moss:      { name: 'Moss mound', w: 6.5 },
  pebbles:   { name: 'Pebbles', w: 5 },
  stepping:  { name: 'Stepping stones', w: 10 },
  mushrooms: { name: 'Mushrooms', w: 3.8 },
  lantern:   { name: 'Stone lantern', w: 5.2 },
  fence:     { name: 'Bamboo fence', w: 13 },
  basin:     { name: 'Water basin', w: 7 },
  bridge:    { name: 'Red bridge', w: 17 },
  pagoda:    { name: 'Pagoda', w: 7.5 },
  torii:     { name: 'Torii gate', w: 11 },
  crane:     { name: 'Paper crane', w: 4.8 },
  maple:     { name: 'Japanese maple', w: 8.5 },
  bamboo:    { name: 'Bamboo grove', w: 6 },
  shishi:    { name: 'Shishi-odoshi', w: 8 },
  koi:       { name: 'Koi pond', w: 19 },
  frog:      { name: 'Frog', w: 3.2 },
  deer:      { name: 'Deer', w: 6.5 },
  tea:       { name: 'Tea set', w: 6 },
  chochin:   { name: 'Paper lantern', w: 4.2 },
  cherry:    { name: 'Cherry tree', w: 10 },
  teahouse:  { name: 'Tea house', w: 15 },
  moongate:  { name: 'Moon gate', w: 14 },
  luckycat:  { name: 'Lucky cat', w: 3.6 },
  goldcrane: { name: 'Golden crane', w: 5 },
  bench:     { name: 'Garden bench', w: 8 },
  cairn:     { name: 'Stone cairn', w: 3.4 },
  stream:    { name: 'Stream', w: 0, tool: true }, // drawn, not placed
  karikomi:  { name: 'Karikomi shrubs', w: 10 },
  stand:     { name: 'Display stand', w: 6 },
  // rewards for good habits
  wateringcan: { name: 'Watering can', w: 5 },
  flowerbed: { name: 'Iris bed', w: 10 },
  birdhouse: { name: 'Bird house', w: 5 },
  daruma:    { name: 'Daruma', w: 4.2 },
  // rewards for riding out cravings and for the festivals
  windbell:  { name: 'Wind chime', w: 3.6 },
  ripples:   { name: 'Raked circle', w: 9 },
  wagasa:    { name: 'Paper parasol', w: 7 },
  paperboat: { name: 'Paper boat', w: 4 },
  usagi:     { name: 'Moon rabbit', w: 3.6 },
  // New Year: only between Christmas and 7 January (see EVENTS)
  kadomatsu: { name: 'Kadomatsu', w: 5.5, event: 'newyear' },
  kagami:    { name: 'Kagami mochi', w: 4.2, event: 'newyear' },
  ema:       { name: 'Wish plaques', w: 7, event: 'newyear' },
  lanterns:  { name: 'Lantern string', w: 14, event: 'newyear' },
  // cherry blossom, Tanabata, moon viewing: each only in its own weeks
  hanamimat: { name: 'Picnic blanket', w: 9, event: 'hanami' },
  bonbori:   { name: 'Blossom lanterns', w: 7, event: 'hanami' },
  sasa:      { name: 'Wish bamboo', w: 6, event: 'tanabata' },
  streamers: { name: 'Paper streamers', w: 5.5, event: 'tanabata' },
  dango:     { name: 'Moon dumplings', w: 4.2, event: 'tsukimi' },
  susuki:    { name: 'Pampas grass', w: 4.6, event: 'tsukimi' },
};

// ---------- seasonal events ----------
// from / to: [month, day], both inclusive, local time; the window may cross the new year
export const EVENTS = {
  newyear:  { name: 'New Year', from: [12, 24], to: [1, 7] },
  hanami:   { name: 'Cherry blossom', from: [3, 25], to: [4, 15] },
  tanabata: { name: 'Tanabata', from: [7, 1], to: [7, 10] },
  tsukimi:  { name: 'Moon viewing', from: [9, 15], to: [10, 5] },
};
export function eventActive(date = new Date()) {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  for (const [k, e] of Object.entries(EVENTS)) {
    const a = e.from[0] * 100 + e.from[1], b = e.to[0] * 100 + e.to[1];
    if (a <= b ? md >= a && md <= b : md >= a || md <= b) return k;
  }
  return null;
}
// fireworks over the horizon from New Year's Eve 18:00 until the end of 1 January
export function fireworksNow(date = new Date()) {
  const m = date.getMonth() + 1, d = date.getDate();
  return (m === 12 && d === 31 && date.getHours() >= 18) || (m === 1 && d === 1);
}
export const isEventItem = (type) => !!(ITEMS[type] && ITEMS[type].event);

// ---------- good habits: a plant grows with every check ----------
export const PLANTS = {
  moss:   { name: 'Moss ball' },
  bamboo: { name: 'Bamboo' },
  lotus:  { name: 'Lotus' },
};
// stages by the number of checks
export const GROW = [
  { at: 0, name: 'Sown' }, { at: 1, name: 'Sprout' }, { at: 3, name: 'First leaf' }, { at: 5, name: 'Young shoots' },
  { at: 7, name: 'On its way' }, { at: 10, name: 'Lush' }, { at: 14, name: 'Sturdy' }, { at: 21, name: 'Flourishing' },
  { at: 30, name: 'Thriving' }, { at: 45, name: 'Abundant' }, { at: 60, name: 'Splendid' }, { at: 90, name: 'Radiant' },
  { at: 150, name: 'Majestic' }, { at: 250, name: 'Timeless' },
];
export const MAX_GROW = GROW.length - 1;
export function growInfo(checks) {
  let index = 0;
  while (index < MAX_GROW && checks >= GROW[index + 1].at) index++;
  const cur = GROW[index], next = GROW[index + 1] || null;
  return { index, name: cur.name, next, progress: next ? (checks - cur.at) / (next.at - cur.at) : 1, remaining: next ? next.at - checks : 0 };
}

// local calendar days as 'YYYY-MM-DD'
const pad2 = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const parseDay = (k) => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
export const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const weekOf = (k) => { const d = parseDay(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d); }; // Monday
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// streaks count days (daily goal) or weeks (n times a week) in a row; the running day/week only counts once it is done
export function goodStats(g, today = dayKey()) {
  const checks = [...new Set(g.checks || [])].sort();
  const set = new Set(checks);
  const total = checks.length, last = checks[checks.length - 1] || null;
  const since = last ? Math.round((parseDay(today) - parseDay(last)) / DAY) : null;
  const weekly = g.per === 'week';
  const target = weekly ? Math.max(1, Math.min(7, g.times || 1)) : 1;
  const week = weekOf(today);
  const inWeek = (w) => checks.filter((k) => k >= w && k <= addDays(w, 6)).length;
  let streak = 0, best = 0, periodDone, met;
  if (weekly) {
    periodDone = inWeek(week);
    met = periodDone >= target;
    for (let w = met ? week : addDays(week, -7); inWeek(w) >= target; w = addDays(w, -7)) streak++;
    const weeks = [...new Set(checks.map(weekOf))].sort();
    let run = 0, prev = null;
    for (const w of weeks) {
      if (inWeek(w) < target) { run = 0; prev = null; continue; }
      run = prev && addDays(prev, 7) === w ? run + 1 : 1;
      prev = w; best = Math.max(best, run);
    }
  } else {
    periodDone = set.has(today) ? 1 : 0;
    met = !!periodDone;
    for (let d = met ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) streak++;
    let run = 0, prev = null;
    for (const k of checks) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; prev = k; best = Math.max(best, run); }
  }
  // how fresh the plant looks: watered recently = lush, long ago = a little dry (it never dies)
  const fresh = since === null ? 1 : weekly
    ? (met || since <= 2 ? 1 : since <= 4 ? 0.85 : since <= 7 ? 0.6 : since <= 10 ? 0.45 : 0.3)
    : (since <= 0 ? 1 : since === 1 ? 0.9 : since === 2 ? 0.65 : since === 3 ? 0.45 : 0.3);
  return { total, streak, best: Math.max(best, streak), unit: weekly ? 'week' : 'day', doneToday: set.has(today), periodDone, target, met, last, since, fresh, grow: growInfo(total) };
}

// ---------- streak helpers ----------
const ts = (d) => new Date(d).getTime();

export function streaksOf(h, now) {
  const pts = [h.startedAt, ...(h.relapses || []).map((r) => r.at)].map(ts);
  return pts.map((start, i) => {
    const end = i + 1 < pts.length ? pts[i + 1] : now;
    return { start, end, dur: Math.max(0, end - start) };
  });
}

export function currentStart(h) {
  const r = h.relapses || [];
  return ts(r.length ? r[r.length - 1].at : h.startedAt);
}

// ---------- tricky times ----------
// When slips tend to come: the two (or, if that is too narrow, three) hours of the day that hold most
// slips of the last half year – at least three of them and 40 % of all. If those slips also cluster on
// one to three weekdays, only those days count. Hours and weekdays are the local time of the caller.
export const RISK_LOOKBACK = 183 * DAY;
export function riskOf(h, now = Date.now()) {
  const slips = (h.relapses || []).map((r) => new Date(r.at)).filter((d) => d.getTime() <= now && d.getTime() > now - RISK_LOOKBACK);
  if (slips.length < 3) return null;
  const hours = Array(24).fill(0);
  for (const d of slips) hours[d.getHours()]++;
  for (const width of [2, 3]) {
    let best = 0, from = 0;
    for (let s = 0; s < 24; s++) {
      let n = 0;
      for (let k = 0; k < width; k++) n += hours[(s + k) % 24];
      if (n > best || (n === best && hours[s] > hours[from])) { best = n; from = s; }
    }
    if (best < 3 || best < slips.length * 0.4) continue;
    const inside = slips.filter((d) => (d.getHours() - from + 24) % 24 < width);
    const wd = Array(7).fill(0);
    for (const d of inside) wd[d.getDay()]++;
    const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => wd[b] - wd[a]);
    let days = null;
    for (const k of [1, 2, 3]) {
      const top = order.slice(0, k), n = top.reduce((a, i) => a + wd[i], 0);
      if (top.every((i) => wd[i] >= 2) && n >= Math.max(3, inside.length * 0.75)) { days = top.sort((a, b) => a - b); break; }
    }
    return { from, to: (from + width) % 24, hours: width, days, count: inside.length, total: slips.length };
  }
  return null;
}
// the tricky window that is running now or comes next: { start, end } as timestamps
export function riskWindow(r, now = Date.now()) {
  if (!r) return null;
  const base = new Date(now);
  for (let off = -1; off <= 8; off++) {
    const s = new Date(base.getFullYear(), base.getMonth(), base.getDate() + off, r.from);
    if (r.days && !r.days.includes(s.getDay())) continue;
    const start = s.getTime(), end = start + r.hours * HOUR;
    if (end > now) return { start, end };
  }
  return null;
}

// ---------- savings goals ----------
// One savings jar for all trees: everything they have kept since they were planted, minus what you have
// already treated yourself to. Every goal draws from the same jar; a slip never takes money out of it.
export function jarOf(state, now = Date.now()) {
  const habits = state.habits || [];
  const kept = habits.reduce((a, h) => a + ((h.costPerDay || 0) * Math.max(0, now - ts(h.startedAt))) / DAY, 0);
  const spent = (state.goals || []).filter((g) => g.redeemedAt).reduce((a, g) => a + (g.amount || 0), 0);
  return { kept, spent, balance: Math.max(0, kept - spent), perDay: habits.reduce((a, h) => a + (h.costPerDay || 0), 0) };
}
export function goalProgress(g, jar, now = Date.now()) {
  const left = Math.max(0, g.amount - jar.balance);
  return { share: g.amount > 0 ? Math.min(1, jar.balance / g.amount) : 1, left, reached: left <= 0, eta: left > 0 && jar.perDay > 0 ? now + (left / jar.perDay) * DAY : null };
}
// the open goal closest to being reached – the one the wish lantern shows
export function nextGoal(state, now = Date.now()) {
  const jar = jarOf(state, now);
  const open = (state.goals || []).filter((g) => !g.redeemedAt).map((g) => ({ g, p: goalProgress(g, jar, now) }));
  open.sort((a, b) => b.p.share - a.p.share || a.g.amount - b.g.amount);
  return open[0] || null;
}

// if-then plans for a tree: what to do when it gets hard
export function cleanPlans(list) {
  return (Array.isArray(list) ? list : []).slice(0, 10).map((p) => ({
    if: String((p && p.if) ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
    then: String((p && p.then) ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
  })).filter((p) => p.then).slice(0, 3);
}

export function context(state, now) {
  const hs = (state.habits || []).map((h) => {
    const s = streaksOf(h, now);
    const cur = s[s.length - 1];
    const prevBest = s.slice(0, -1).reduce((m, x) => Math.max(m, x.dur), 0);
    return { h, s, cur, prevBest, since: ts(h.startedAt) };
  });
  const all = hs.flatMap((x) => x.s);
  const span = (x) => Math.max(0, now - x.since);
  return {
    now, hs, all,
    count: hs.length,
    best: all.reduce((m, x) => Math.max(m, x.dur), 0),
    reach(T) {
      let at = null;
      for (const x of all) if (x.dur >= T) { const t = x.start + T; if (at === null || t < at) at = t; }
      return at;
    },
    minCur: hs.length ? Math.min(...hs.map((x) => x.cur.dur)) : 0,
    lastCurStart: hs.length ? Math.max(...hs.map((x) => x.cur.start)) : 0,
    total: hs.reduce((a, x) => a + span(x), 0),
    kept: hs.reduce((a, x) => a + (x.h.costPerDay || 0) * span(x) / DAY, 0),
    reclaimed: hs.reduce((a, x) => a + (x.h.minutesPerDay || 0) * span(x) / DAY, 0), // minutes
    notes: hs.reduce((a, x) => a + (x.h.relapses || []).filter((r) => r.note && r.note.trim()).length, 0),
    items: ((state.garden && state.garden.items) || []).length,
    unlocked: state.achievements || {},
    trims: (state.stats && state.stats.trims) || 0,
    orders: ((state.stats && state.stats.orders) || []).filter((o) => o.stars >= 1).length,
    perfectOrders: ((state.stats && state.stats.orders) || []).filter((o) => o.stars >= 3).length,
    careDays: ((state.stats && state.stats.careDays) || []).length,
    tidyAll: hs.length >= 2 && hs.every((x) => stageInfo(x.cur.dur).index >= 12 && wildOf(x.h, now).length === 0),
    good: (state.good || []).length,
    checks: (state.good || []).reduce((a, g) => a + (g.checks || []).length, 0),
    goodBest: (state.good || []).reduce((m, g) => Math.max(m, goodStats(g, dayKey(new Date(now))).best), 0),
    eventPlaced: ((state.garden && state.garden.items) || []).reduce((m, it) => {
      const ev = ITEMS[it.type] && ITEMS[it.type].event;
      if (ev) m[ev] = (m[ev] || 0) + 1;
      return m;
    }, {}),
    urges: hs.reduce((a, x) => a + (x.h.urges || []).length, 0),
    plans: hs.reduce((a, x) => a + (x.h.plans || []).length, 0),
    treats: (state.goals || []).filter((g) => g.redeemedAt).length,
  };
}

// ---------- frames for trees and plants on the workbench and the shelf ----------
export const FRAMES = {
  none: { name: 'No frame', starter: true },
  paper: { name: 'Paper mat', starter: true },
  wood: { name: 'Wooden frame' },
  bamboo: { name: 'Bamboo frame' },
  shoji: { name: 'Shoji frame' },
  lacquer: { name: 'Black lacquer' },
  vermilion: { name: 'Vermilion lacquer' },
  scroll: { name: 'Hanging scroll' },
  moon: { name: 'Moon window' },
  gold: { name: 'Gold frame' },
};

// ---------- achievements ----------
export const CATS = ['Streaks', 'Growing', 'Garden', 'Care', 'Resilience', 'Time', 'Kept', 'Mastery'];

// desc may contain {span}; translate it with achText() below
const streak = (id, name, T, span, item) => ({
  id, cat: 'Streaks', name, desc: 'Stay away from a habit for {span}', span, reward: { item }, unit: 'ms',
  check: (c) => ({ value: c.best, target: T, at: c.reach(T) }),
});
const total = (id, name, T, span, item) => ({
  id, cat: 'Time', name, desc: 'Grow your trees for {span} in total', span, reward: { item }, unit: 'ms',
  check: (c) => ({ value: c.total, target: T }),
});
const allAtOnce = (T) => (c) => ({
  value: c.count >= 2 ? c.minCur : 0, target: T,
  at: c.count >= 2 ? c.lastCurStart + T : null,
});

export const ACHIEVEMENTS = [
  streak('hour', 'First breath', HOUR, 'an hour', 'moss'),
  streak('halfday', 'Half a day', 12 * HOUR, '12 hours', 'pebbles'),
  streak('day', 'First sunrise', DAY, 'a whole day', 'stepping'),
  streak('3days', 'Three days', 3 * DAY, 'three days', 'mushrooms'),
  streak('week', 'One week', 7 * DAY, 'a week', 'lantern'),
  streak('2weeks', 'Fortnight', 14 * DAY, 'two weeks', 'fence'),
  streak('month', 'Moon cycle', 30 * DAY, 'a month', 'basin'),
  streak('3months', 'A season', 90 * DAY, 'three months', 'bridge'),
  streak('6months', 'Half a year', 180 * DAY, 'six months', 'pagoda'),
  streak('year', 'Ancient one', 365 * DAY, 'a whole year', 'torii'),

  { id: 'sprout', cat: 'Growing', name: 'First drop', desc: 'Check off a good habit for the first time', reward: { item: 'wateringcan' }, unit: 'count',
    check: (c) => ({ value: c.checks, target: 1 }) },
  { id: 'good7', cat: 'Growing', name: 'Seven in a row', desc: 'Keep a good habit going seven times in a row – days or weeks, as you set it', reward: { item: 'flowerbed' }, unit: 'count',
    check: (c) => ({ value: c.goodBest, target: 7 }) },
  { id: 'checks50', cat: 'Growing', name: 'Well watered', desc: 'Check off good habits 50 times', reward: { item: 'birdhouse' }, unit: 'count',
    check: (c) => ({ value: c.checks, target: 50 }) },
  { id: 'both', cat: 'Growing', name: 'Letting go, growing on', desc: 'Grow a tree and a good-habit plant at the same time', reward: { palette: 'jade' }, unit: 'count',
    check: (c) => ({ value: Math.min(c.count, c.good), target: 1 }) },
  { id: 'checks100', cat: 'Growing', name: 'Green fingers', desc: 'Check off good habits 100 times', reward: { frame: 'bamboo' }, unit: 'count',
    check: (c) => ({ value: c.checks, target: 100 }) },
  { id: 'good30', cat: 'Growing', name: 'Taken root', desc: 'Keep a good habit going 30 times in a row – days or weeks, as you set it', reward: { frame: 'shoji' }, unit: 'count',
    check: (c) => ({ value: c.goodBest, target: 30 }) },

  { id: 'seed', cat: 'Garden', name: 'First seed', desc: 'Plant your first tree', reward: { item: 'crane' }, unit: 'count',
    check: (c) => ({ value: c.count, target: 1 }) },
  { id: 'grove3', cat: 'Garden', name: 'Small grove', desc: 'Grow three trees at the same time', reward: { item: 'maple' }, unit: 'count',
    check: (c) => ({ value: c.count, target: 3 }) },
  { id: 'grove5', cat: 'Garden', name: 'Forest keeper', desc: 'Grow five trees at the same time', reward: { item: 'bamboo' }, unit: 'count',
    check: (c) => ({ value: c.count, target: 5 }) },
  { id: 'balance', cat: 'Garden', name: 'Balance', desc: 'All your trees (two or more) clean for a day at once', reward: { item: 'shishi' }, unit: 'ms',
    check: allAtOnce(DAY) },
  { id: 'harmony', cat: 'Garden', name: 'Harmony', desc: 'All your trees (two or more) clean for a week at once', reward: { item: 'koi' }, unit: 'ms',
    check: allAtOnce(7 * DAY) },

  { id: 'honest', cat: 'Resilience', name: 'Honest gardener', desc: 'Log a slip and note what led to it', reward: { item: 'frog' }, unit: 'count',
    check: (c) => ({ value: c.notes, target: 1 }) },
  { id: 'phoenix', cat: 'Resilience', name: 'Phoenix', desc: 'After a slip, beat your previous best on that habit', reward: { palette: 'wisteria' }, unit: 'ms',
    check: (c) => {
      let at = null, prog = { value: 0, target: HOUR };
      for (const x of c.hs) {
        let prevMax = 0;
        x.s.forEach((st, i) => {
          if (i > 0 && prevMax >= HOUR && st.dur > prevMax) { const t = st.start + prevMax; at = at === null ? t : Math.min(at, t); }
          prevMax = Math.max(prevMax, st.dur);
        });
        if (x.s.length > 1 && x.prevBest >= HOUR && x.cur.dur / x.prevBest > prog.value / prog.target) {
          prog = { value: x.cur.dur, target: x.prevBest };
        }
      }
      return at !== null ? { value: 1, target: 1, done: true, at, unit: 'count' } : prog;
    } },
  { id: 'comeback', cat: 'Resilience', name: 'Comeback', desc: 'Reach a week on a habit you slipped on three times', reward: { item: 'deer' }, unit: 'ms',
    check: (c) => {
      let value = 0, at = null;
      for (const x of c.hs) x.s.forEach((st, i) => {
        if (i < 3) return;
        value = Math.max(value, st.dur);
        if (st.dur >= 7 * DAY) { const t = st.start + 7 * DAY; at = at === null ? t : Math.min(at, t); }
      });
      return { value, target: 7 * DAY, at };
    } },
  { id: 'reflect', cat: 'Resilience', name: 'Reflection', desc: 'Note what led to five slips', reward: { item: 'tea' }, unit: 'count',
    check: (c) => ({ value: c.notes, target: 5 }) },
  { id: 'urge1', cat: 'Resilience', name: 'Weathered the storm', desc: 'Ride out a craving with the SOS button', reward: { item: 'windbell' }, unit: 'count',
    check: (c) => ({ value: c.urges, target: 1 }) },
  { id: 'urge10', cat: 'Resilience', name: 'Urge surfer', desc: 'Ride out ten cravings with the SOS button', reward: { item: 'ripples' }, unit: 'count',
    check: (c) => ({ value: c.urges, target: 10 }) },
  { id: 'plan1', cat: 'Resilience', name: 'Prepared', desc: 'Make your first if-then plan', reward: { frame: 'wood' }, unit: 'count',
    check: (c) => ({ value: c.plans, target: 1 }) },

  total('total100h', 'Hundred hours', 100 * HOUR, '100 hours', 'chochin'),
  total('total30d', 'Thirty days of calm', 30 * DAY, '30 days', 'cherry'),
  total('total100d', 'Hundred days', 100 * DAY, '100 days', 'teahouse'),
  total('total365d', 'Year of calm', 365 * DAY, '365 days', 'moongate'),

  { id: 'kept50', cat: 'Kept', name: 'Full purse', desc: 'Keep 50 that you would have spent', reward: { item: 'luckycat' }, unit: 'money',
    check: (c) => ({ value: c.kept, target: 50 }) },
  { id: 'kept500', cat: 'Kept', name: 'Treasure', desc: 'Keep 500 that you would have spent', reward: { item: 'goldcrane' }, unit: 'money',
    check: (c) => ({ value: c.kept, target: 500 }) },
  { id: 'time24h', cat: 'Kept', name: 'Found time', desc: 'Reclaim 24 hours of your life', reward: { item: 'bench' }, unit: 'min',
    check: (c) => ({ value: c.reclaimed, target: 24 * 60 }) },
  { id: 'time7d', cat: 'Kept', name: 'A week found', desc: 'Reclaim seven days of your life', reward: { frame: 'scroll' }, unit: 'min',
    check: (c) => ({ value: c.reclaimed, target: 7 * 24 * 60 }) },
  { id: 'treat1', cat: 'Kept', name: 'Treat yourself', desc: 'Reach a savings goal and treat yourself', reward: { frame: 'vermilion' }, unit: 'count',
    check: (c) => ({ value: c.treats, target: 1 }) },
  { id: 'kept1000', cat: 'Kept', name: 'Golden years', desc: 'Keep 1000 that you would have spent', reward: { frame: 'gold' }, unit: 'money',
    check: (c) => ({ value: c.kept, target: 1000 }) },

  { id: 'snip1', cat: 'Care', name: 'First snip', desc: 'Trim a tree for the first time', reward: { scene: 'fuji' }, unit: 'count',
    check: (c) => ({ value: c.trims, target: 1 }) },
  { id: 'care3', cat: 'Care', name: 'Tending', desc: 'Care for your trees on three different days', reward: { item: 'stream' }, unit: 'count',
    check: (c) => ({ value: c.careDays, target: 3 }) },
  { id: 'snip25', cat: 'Care', name: 'Bonsai barber', desc: 'Remove 25 wild shoots, weeds or dead leaves', reward: { scene: 'night' }, unit: 'count',
    check: (c) => ({ value: c.trims, target: 25 }) },
  { id: 'immaculate', cat: 'Care', name: 'Immaculate', desc: 'All trees (two or more, stage 12+) perfectly groomed at once', reward: { scene: 'autumn' }, unit: 'count',
    check: (c) => ({ value: c.tidyAll ? 1 : 0, target: 1 }) },
  { id: 'care7', cat: 'Care', name: 'Caretaker', desc: 'Care for your trees on seven different days', reward: { scene: 'sakura' }, unit: 'count',
    check: (c) => ({ value: c.careDays, target: 7 }) },
  { id: 'order1', cat: 'Care', name: 'First commission', desc: 'Shape a visitor’s bush to their liking', reward: { item: 'karikomi' }, unit: 'count',
    check: (c) => ({ value: c.orders, target: 1 }) },
  { id: 'order10', cat: 'Care', name: 'Master topiarist', desc: 'Earn three stars on ten shaping orders', reward: { item: 'stand' }, unit: 'count',
    check: (c) => ({ value: c.perfectOrders, target: 10 }) },
  { id: 'snip100', cat: 'Care', name: 'Master of the shears', desc: 'Remove 100 wild shoots, weeds or dead leaves', reward: { scene: 'sea' }, unit: 'count',
    check: (c) => ({ value: c.trims, target: 100 }) },
  { id: 'care30', cat: 'Care', name: 'Faithful gardener', desc: 'Care for your trees on 30 different days', reward: { frame: 'lacquer' }, unit: 'count',
    check: (c) => ({ value: c.careDays, target: 30 }) },

  { id: 'newyear', cat: 'Garden', name: 'New Year in the garden', desc: 'Place a New Year decoration (only between 24 December and 7 January)', reward: { item: 'daruma' }, unit: 'count', event: 'newyear',
    check: (c) => ({ value: c.eventPlaced.newyear || 0, target: 1 }) },
  { id: 'hanami', cat: 'Garden', name: 'Under the blossoms', desc: 'Place a cherry blossom decoration (only between 25 March and 15 April)', reward: { item: 'wagasa' }, unit: 'count', event: 'hanami',
    check: (c) => ({ value: c.eventPlaced.hanami || 0, target: 1 }) },
  { id: 'tanabata', cat: 'Garden', name: 'Wishes on bamboo', desc: 'Place a Tanabata decoration (only between 1 and 10 July)', reward: { item: 'paperboat' }, unit: 'count', event: 'tanabata',
    check: (c) => ({ value: c.eventPlaced.tanabata || 0, target: 1 }) },
  { id: 'tsukimi', cat: 'Garden', name: 'Moon viewing', desc: 'Place a moon viewing decoration (only between 15 September and 5 October)', reward: { item: 'usagi' }, unit: 'count', event: 'tsukimi',
    check: (c) => ({ value: c.eventPlaced.tsukimi || 0, target: 1 }) },

  { id: 'designer', cat: 'Mastery', name: 'Garden designer', desc: 'Place 10 decorations in your garden', reward: { item: 'cairn' }, unit: 'count',
    check: (c) => ({ value: c.items, target: 10 }) },
  { id: 'designer25', cat: 'Mastery', name: 'Garden architect', desc: 'Place 25 decorations in your garden', reward: { frame: 'moon' }, unit: 'count',
    check: (c) => ({ value: c.items, target: 25 }) },
  { id: 'collector', cat: 'Mastery', name: 'Collector', desc: 'Unlock 12 achievements', reward: { palette: 'frost' }, unit: 'count',
    check: (c) => ({ value: Object.keys(c.unlocked).filter((k) => k !== 'collector' && k !== 'master' && !EVENT_ACH.has(k)).length, target: 12 }) },
  { id: 'master', cat: 'Mastery', name: 'Master gardener', desc: 'Unlock every other achievement', reward: { palette: 'aurum' }, unit: 'count',
    check: (c) => ({ value: Object.keys(c.unlocked).filter((k) => k !== 'master' && !EVENT_ACH.has(k)).length, target: ACHIEVEMENTS.filter((a) => !a.event).length - 1 }) },
];
// limited-time achievements are a bonus: "every other achievement" does not wait for them
const EVENT_ACH = new Set(ACHIEVEMENTS.filter((a) => a.event).map((a) => a.id));

// name and description in the reader's language: tr is t() in the browser or a bound tl() on the server
export const achText = (a, tr) => ({ name: tr(a.name), desc: tr(a.desc, { span: a.span ? tr(a.span) : '' }) });

export function progress(a, c) {
  const r = a.check(c);
  return { ...r, unit: r.unit || a.unit, done: r.done ?? r.value >= r.target };
}

// Returns { id: isoDate } for achievements that are reached now but not yet recorded.
export function newlyUnlocked(state, now) {
  const unlocked = { ...(state.achievements || {}) };
  const fresh = {};
  for (let pass = 0; pass < 3; pass++) {
    const c = context({ ...state, achievements: unlocked }, now);
    let any = false;
    for (const a of ACHIEVEMENTS) {
      if (unlocked[a.id]) continue;
      const r = progress(a, c);
      if (!r.done) continue;
      const at = new Date(r.at != null && r.at <= now ? r.at : now).toISOString();
      unlocked[a.id] = fresh[a.id] = at;
      any = true;
    }
    if (!any) break;
  }
  return fresh;
}

export function unlockedItems(achievements = {}, now = Date.now()) {
  const set = new Set(Object.keys(ITEMS).filter((k) => ITEMS[k].starter));
  for (const a of ACHIEVEMENTS) if (achievements[a.id] && a.reward.item) set.add(a.reward.item);
  const ev = eventActive(new Date(now));
  if (ev) for (const k of Object.keys(ITEMS)) if (ITEMS[k].event === ev) set.add(k);
  return set;
}

export function unlockedPalettes(achievements = {}) {
  const set = new Set(Object.keys(PALETTES).filter((k) => !PALETTES[k].locked));
  for (const a of ACHIEVEMENTS) if (achievements[a.id] && a.reward.palette) set.add(a.reward.palette);
  return set;
}

export function unlockedScenes(achievements = {}) {
  const set = new Set(Object.keys(SCENES).filter((k) => !SCENES[k].locked));
  for (const a of ACHIEVEMENTS) if (achievements[a.id] && a.reward.scene) set.add(a.reward.scene);
  return set;
}

export function unlockedFrames(achievements = {}) {
  const set = new Set(Object.keys(FRAMES).filter((k) => FRAMES[k].starter));
  for (const a of ACHIEVEMENTS) if (achievements[a.id] && a.reward.frame) set.add(a.reward.frame);
  return set;
}

export const achievementFor = (reward) =>
  ACHIEVEMENTS.find((a) => a.reward.item === reward || a.reward.palette === reward || a.reward.scene === reward || a.reward.frame === reward);
