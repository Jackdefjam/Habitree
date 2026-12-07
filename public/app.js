import {
  STAGES, MAX_STAGE, stageInfo, PALETTES, ITEMS, ACHIEVEMENTS, CATS, context, progress,
  newlyUnlocked, unlockedPalettes, achievementFor, streaksOf, currentStart, DAY, HOUR, MIN, SCENES, wildOf, WILD_MAX,
  seasonOf, ordersOf, orderAt, SHAPES,
} from './game.js';
import { sceneThumb } from './scenes.js';
import * as Care from './care.js';
import * as Orders from './topiary.js';
import * as Studio from './studio.js';
import { renderInsights, TRIGGERS } from './insights.js';
import { renderBonsai, setSeason, getSeason } from './bonsai.js';
import { renderItem, paletteArt } from './items.js';
import * as Garden from './garden.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const SUGGESTIONS = ['Eating sweets', 'Watching porn', 'Smoking weed', 'Drinking alcohol', 'Smoking', 'Doomscrolling', 'Energy drinks', 'Gaming at night'];
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('bonsai.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bonsai.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

let state = { habits: [], garden: { items: [], trees: {} }, achievements: {} };
let currency = 'EUR';
let view = LS.get('view', 'garden');
let detailId = null, relapseId = null, editId = null;
let stagesSeen = LS.get('stages', {});
let achSeen = LS.get('achSeen', null);
let refreshing = false, lastCheck = 0, lastAch = '';
const cards = new Map(); // id -> { el, stage, pal, busy }

// ---------- formatting ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');
const money = (v) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: v < 100 ? 2 : 0 }).format(v);
const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dayFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function toLocalInput(d) {
  d = new Date(d);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function timerHTML(ms) {
  const s = Math.floor(ms / 1000);
  const y = Math.floor(s / (365 * 86400));
  const d = Math.floor((s % (365 * 86400)) / 86400);
  const h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const u = (v, l) => `${v}<span class="u">${l}</span>`;
  if (y) return u(y, 'y') + u(d, 'd') + u(pad2(h), 'h');
  if (d) return u(d, 'd') + u(pad2(h), 'h') + u(pad2(m), 'm') + u(pad2(sec), 's');
  return u(pad2(h), 'h') + u(pad2(m), 'm') + u(pad2(sec), 's');
}

function human(ms) {
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return `${d} day${d === 1 ? '' : 's'}${d < 10 && h % 24 ? ` ${h % 24} h` : ''}`;
  if (h >= 1) return `${h} h ${m % 60} min`;
  return `${m} min`;
}

function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d >= 1) return `${d}d ${h}h`;
  if (h >= 1) return `${h}h ${pad2(m)}m`;
  return `${m}m ${pad2(sec)}s`;
}

function shortAt(ms) {
  if (ms === 0) return 'start';
  if (ms < HOUR) return `${ms / MIN}m`;
  if (ms < DAY) return `${ms / HOUR}h`;
  if (ms < 30 * DAY) return `${+(ms / DAY).toFixed(1)}d`;
  if (ms < 365 * DAY) return `${Math.round(ms / (30 * DAY))}mo`;
  return `${+(ms / (365 * DAY)).toFixed(1)}y`;
}

function fmtProgress(r) {
  const v = Math.min(r.value, r.target);
  switch (r.unit) {
    case 'ms': return `${human(v)} / ${human(r.target)}`;
    case 'money': return `${money(v)} / ${money(r.target)}`;
    case 'min': return `${(v / 60).toFixed(1)} h / ${r.target / 60} h`;
    default: return `${Math.floor(v)} / ${r.target}`;
  }
}

// ---------- api ----------
async function api(path, opts = {}) {
  const res = await fetch('/api/' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401 && !path.startsWith('login')) { showLogin(); throw new Error('locked'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

async function refresh() {
  refreshing = true;
  try { setState(await api('state')); } finally { refreshing = false; }
}

function effectiveSeason() {
  const pick = (state.settings && state.settings.season) || 'auto';
  return pick === 'auto' ? seasonOf(new Date()) : pick === 'off' ? null : pick;
}

function setState(s) {
  state = {
    habits: s.habits || [], garden: s.garden || { items: [], trees: {}, streams: [] }, achievements: s.achievements || {},
    stats: s.stats || { trims: 0, careDays: [] }, settings: s.settings || { season: 'auto', ntfy: {} },
  };
  setSeason(effectiveSeason());
  Garden.initSeen(state.achievements);
  renderTrees();
  Garden.updateGarden(state);
  if (view === 'achievements') renderAchievements();
  if (view === 'insights') showInsights();
  updateBadges();
  announce();
  if (detailId && $('#detailDlg').open) openDetail(detailId);
}

// ---------- views ----------
function go(v) {
  view = v;
  LS.set('view', v);
  $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.view === v));
  $$('.view').forEach((s) => { s.hidden = s.id !== 'view-' + v; });
  if (v === 'achievements') renderAchievements();
  if (v === 'insights') showInsights();
  if (v === 'garden') Garden.onShow();
}

let insightFilter = LS.get('insightFilter', 'all');
function showInsights() {
  renderInsights($('#insights'), state, insightFilter, (f) => { insightFilter = f; LS.set('insightFilter', f); showInsights(); });
}

function updateBadges() {
  const n = Object.keys(state.achievements).length;
  $('#achCount').textContent = `${n}/${ACHIEVEMENTS.length}`;
  $('.tab[data-view=garden] .dot').hidden = Garden.newItemsCount(state.achievements) === 0;
}

// ---------- trees view: a playful workbench ----------
// All trees stand on a wooden shelf; tap one and it hops onto the workbench in the middle,
// where every action is one tap away. Tap the tree itself and it talks to you.
let selId = LS.get('selTree', null);
const bench = { key: '', busy: false, sayTimer: null, lastSay: -1 };

function selected() {
  return state.habits.find((h) => h.id === selId) || state.habits[0] || null;
}

function renderTrees() {
  const wrap = $('#trees');
  if (!state.habits.length) {
    cards.clear();
    wrap.innerHTML = `<div class="empty">
      <div class="empty-art">${renderBonsai('empty', 0, 'moss')}</div>
      <h2>The garden is quiet.</h2>
      <p>Plant a tree for each habit you want to let go of.<br>It grows through 33 stages for every moment you stay away.</p>
      <div class="chips">${SUGGESTIONS.slice(0, 4).map((s) => `<button data-suggest="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    </div>`;
    updateSummary();
    return;
  }
  if (!$('.workbench', wrap)) {
    cards.clear();
    wrap.innerHTML = `<div class="workbench">
      <div class="shelf-wrap"><div class="shelf" role="tablist" aria-label="Your trees"></div><div class="plank"></div></div>
      <div class="bench-stage">
        <button class="nav prev" aria-label="Previous tree">‹</button>
        <article class="bench-card">
          <div class="bench-tree" title="Tap me">
            <div class="bench-art"></div>
            <div class="bubble" hidden><span></span><button class="pill" hidden></button></div>
          </div>
          <div class="bench-info">
            <h2 class="b-name"></h2>
            <div class="timer b-timer"></div>
            <div class="stage"><b class="lvl"></b><span class="sname"></span></div>
            <div class="bar"><i></i></div>
            <div class="next"></div>
            <div class="bench-actions">
              <button class="act act-care"><span class="ico">✂</span><span>Care</span><i class="act-badge" hidden></i></button>
              <button class="act act-shape"><span class="ico">✎</span><span>Shape</span></button>
              <button class="act act-story"><span class="ico">❦</span><span>Story</span></button>
              <button class="act act-slip"><span class="ico">↺</span><span>I slipped</span></button>
            </div>
          </div>
        </article>
        <button class="nav next" aria-label="Next tree">›</button>
      </div>
      <p class="bench-hint">Tap a tree on the shelf · swipe or use ← → to switch · tap the tree to chat</p>
    </div>`;
    const card = $('.bench-card', wrap);
    $('.prev', wrap).onclick = () => step(-1);
    $('.next', wrap).onclick = () => step(1);
    $('.act-care', wrap).onclick = () => openCareFor(selected().id);
    $('.act-story', wrap).onclick = () => openDetail(selected().id);
    $('.act-shape', wrap).onclick = () => Studio.openStudio(selected());
    $('.act-slip', wrap).onclick = () => openRelapse(selected().id);
    $('.bubble .pill', wrap).onclick = (e) => { e.stopPropagation(); openCareFor(selected().id); };
    // tap = talk, horizontal swipe = next/previous tree
    const tree = $('.bench-tree', wrap);
    let sx = null, sy = null;
    tree.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    tree.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
      else if (Math.hypot(dx, dy) < 10 && !e.target.closest('.bubble')) poke();
    });
    card.addEventListener('animationend', (e) => { if (e.target === card) card.classList.remove('slide-l', 'slide-r', 'levelup'); });
  }
  const shelf = $('.shelf', wrap);
  const ids = new Set(state.habits.map((h) => h.id));
  for (const [id, c] of cards) if (!ids.has(id)) { c.el.remove(); cards.delete(id); }
  state.habits.forEach((h) => {
    let c = cards.get(h.id);
    if (!c) {
      const el = document.createElement('button');
      el.className = 'slot';
      el.setAttribute('role', 'tab');
      el.innerHTML = '<span class="slot-art"></span><i class="slot-badge" hidden></i><span class="slot-name"></span><span class="slot-time"></span>';
      el.onclick = () => select(h.id);
      c = { el, key: '' };
      cards.set(h.id, c);
    }
    shelf.appendChild(c.el);
    c.el.querySelector('.slot-name').textContent = h.name;
    c.key = '';
  });
  let vis = $('.slot-visitor', shelf);
  if (!vis) {
    vis = document.createElement('button');
    vis.className = 'slot slot-visitor';
    vis.innerHTML = '<span class="slot-art"></span><i class="slot-badge" hidden></i><span class="slot-name">Visitor</span><span class="slot-time"></span>';
    vis.onclick = () => {
      if (!Orders.openOrder(state)) {
        const o = ordersOf(state.stats, Date.now());
        toast({ title: 'No visitor yet', text: o.nextAt ? `The next one arrives in ${countdown(o.nextAt - Date.now())}.` : 'Come back a little later.', small: true });
      }
    };
  }
  shelf.appendChild(vis);
  let add = $('.slot-add', shelf);
  if (!add) { add = document.createElement('button'); add.className = 'slot slot-add'; add.innerHTML = '<span class="slot-art">＋</span><span class="slot-name">Plant</span><span class="slot-time">&nbsp;</span>'; add.onclick = () => openHabitForm(); }
  shelf.appendChild(add);
  bench.key = '';
  markSelected();
  tick();
}

function markSelected() {
  const h = selected();
  if (!h) return;
  for (const [id, c] of cards) { c.el.classList.toggle('on', id === h.id); c.el.setAttribute('aria-selected', id === h.id); }
  const slot = cards.get(h.id)?.el, shelf = $('.shelf');
  if (slot && shelf) shelf.scrollTo({ left: slot.offsetLeft - shelf.clientWidth / 2 + slot.offsetWidth / 2, behavior: 'smooth' });
  $('.b-name').textContent = h.name;
}

function select(id, dir = 0) {
  if (id === selId && selected()?.id === id) { poke(); return; }
  selId = id;
  LS.set('selTree', id);
  bench.key = '';
  hideBubble();
  const card = $('.bench-card');
  if (card) { card.classList.remove('slide-l', 'slide-r'); void card.offsetWidth; card.classList.add(dir < 0 ? 'slide-r' : 'slide-l'); }
  const slot = cards.get(id)?.el;
  if (slot) { slot.classList.remove('hop'); void slot.offsetWidth; slot.classList.add('hop'); }
  markSelected();
  tick();
}

function step(d) {
  const list = state.habits, i = list.findIndex((h) => h.id === selected()?.id);
  if (list.length < 2) { poke(); return; }
  select(list[(i + d + list.length) % list.length].id, d);
}

document.addEventListener('keydown', (e) => {
  if (view !== 'trees' || document.querySelector('dialog[open]') || e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

function updateCard(h, now) {
  const c = cards.get(h.id);
  if (!c) return;
  const ms = now - currentStart(h);
  const info = stageInfo(ms);
  const wild = wildOf(h, now);
  const key = `${info.index}:${h.palette}:${wild.length}:${h.styleAt || ''}`;
  if (c.key !== key && !c.busy) {
    c.el.querySelector('.slot-art').innerHTML = renderBonsai(h.id, info.index, h.palette, { backdrop: false, zoom: true, wild, style: h.style });
    const b = c.el.querySelector('.slot-badge');
    b.hidden = wild.length < 3; b.textContent = `✂${wild.length}`;
    c.key = key;
  }
  c.el.querySelector('.slot-time').textContent = countdown(ms).replace(/ \d+s$/, '');
  if (h.id !== selected()?.id) return;

  // the workbench
  const fullKey = `${h.id}:${info.index}:${h.palette}:${wild.join(',')}:${h.styleAt || ''}`;
  if (bench.key !== fullKey && !bench.busy) {
    $('.bench-art').innerHTML = renderBonsai(h.id, info.index, h.palette, { title: h.name, wild, style: h.style });
    bench.key = fullKey;
    const badge = $('.act-care .act-badge');
    badge.hidden = !wild.length; badge.textContent = wild.length;
    $('.act-care').classList.toggle('needs', wild.length >= 3);
  }
  $('.b-timer').innerHTML = timerHTML(ms);
  $('.bench-card .lvl').textContent = `Stage ${info.index}`;
  $('.bench-card .sname').textContent = info.name;
  $('.bench-card .bar > i').style.width = (info.progress * 100).toFixed(2) + '%';
  $('.bench-card .next').textContent = info.next ? `${info.next.name} in ${countdown(info.remaining)}` : 'Fully grown – eternal';
}

// the tree talks: a few warm, situational lines
function treeLines(h, now) {
  const ms = now - currentStart(h), info = stageInfo(ms), wild = wildOf(h, now);
  const best = Math.max(...streaksOf(h, now).map((s) => s.dur));
  const lines = [];
  if (wild.length >= 3) lines.push({ t: `My shoots are tickling me… ${wild.length} spots need a trim.`, care: true });
  else if (wild.length) lines.push({ t: `Just ${wild.length} little thing${wild.length === 1 ? '' : 's'} to tidy. Got your shears?`, care: true });
  if (info.next) lines.push({ t: `${countdown(info.remaining)} until I reach “${info.next.name}”. Stay with me!` });
  if (ms >= best - 1000 && h.relapses.length) lines.push({ t: 'This is our best streak ever. I can feel it in my roots.' });
  if (ms < HOUR) lines.push({ t: 'Every great bonsai starts as a tiny seed. We just started – that counts.' });
  else if (ms < DAY) lines.push({ t: `${human(ms)} already. The first day is the hardest – you are doing it.` });
  else lines.push({ t: `${human(ms)} without “${h.name.toLowerCase()}”. I grew ${info.index} stages for you.` });
  if (h.reason) lines.push({ t: `Remember why: “${h.reason}”` });
  if (h.costPerDay) lines.push({ t: `You kept ${money(h.costPerDay * ms / DAY)} this streak. Treat yourself to something kind.` });
  lines.push({ t: ['Breathe in. Breathe out. Roots grow slowly, and so do habits.', 'A gardener’s secret: show up a little every day.', 'Wind bends a tree, it does not break it.'][Math.floor(now / 60000) % 3] });
  return lines;
}

function poke() {
  const h = selected(); if (!h) return;
  const tree = $('.bench-tree .bench-art');
  tree.classList.remove('wobble'); void tree.offsetWidth; tree.classList.add('wobble');
  const lines = treeLines(h, Date.now());
  bench.lastSay = (bench.lastSay + 1) % lines.length;
  const line = lines[bench.lastSay];
  const bub = $('.bubble');
  bub.querySelector('span').textContent = line.t;
  const btn = bub.querySelector('.pill');
  btn.hidden = !line.care; btn.textContent = '✂ Trim now';
  bub.hidden = false;
  bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
  clearTimeout(bench.sayTimer);
  bench.sayTimer = setTimeout(hideBubble, 6500);
}
function hideBubble() { const b = $('.bubble'); if (b) b.hidden = true; }

function updateSummary(now = Date.now()) {
  const el = $('#summary');
  if (!state.habits.length) { el.textContent = ''; return; }
  const cur = state.habits.map((h) => now - currentStart(h));
  const saved = state.habits.reduce((a, h, i) => a + (h.costPerDay || 0) * cur[i] / DAY, 0);
  const mins = state.habits.reduce((a, h, i) => a + (h.minutesPerDay || 0) * cur[i] / DAY, 0);
  const parts = [`${state.habits.length} tree${state.habits.length === 1 ? '' : 's'}`, `longest streak ${human(Math.max(...cur))}`];
  if (saved >= 0.01) parts.push(`${money(saved)} kept`);
  if (mins >= 1) parts.push(`${human(mins * 60000)} reclaimed`);
  el.textContent = parts.join('  ·  ');
}

// ---------- visitors ----------
let visitorsSeen = null;
function updateVisitor(now) {
  const el = $('.slot-visitor');
  if (!el) return;
  const o = ordersOf(state.stats, now);
  const { visitor } = orderAt(o.serial);
  const key = `${o.waiting}:${visitor.id}`;
  if (el._key !== key) {
    el.querySelector('.slot-art').innerHTML = renderItem(visitor.id);
    el.classList.toggle('waiting', o.waiting > 0);
    const b = el.querySelector('.slot-badge');
    b.hidden = !o.waiting; b.textContent = o.waiting;
    el.title = o.waiting ? `${visitor.name} would like a ${SHAPES[orderAt(o.serial).shape].name.toLowerCase()}` : 'No visitor waiting';
    el._key = key;
  }
  el.querySelector('.slot-time').textContent = o.waiting ? 'has a wish' : o.nextAt ? `in ${countdown(o.nextAt - now).replace(/ \d+s$/, '')}` : '';
  if (visitorsSeen !== null && o.waiting > visitorsSeen) {
    toast({ art: renderItem(visitor.id), title: 'A visitor is here', text: visitor.name, sub: `would like a bush shaped like a ${SHAPES[orderAt(o.serial).shape].name.toLowerCase()}.`, action: ['Help', () => { go('trees'); Orders.openOrder(state); }] });
  }
  visitorsSeen = o.waiting;
}

// ---------- the clock ----------
let lastSeasonCheck = 0;
function tick() {
  const now = Date.now();
  if (now - lastSeasonCheck > 60000) { // the calendar may have moved on to a new season
    lastSeasonCheck = now;
    if (state.settings && effectiveSeason() !== getSeason()) setState(state);
  }
  updateVisitor(now);
  state.habits.forEach((h) => updateCard(h, now));
  Garden.tick(now);
  updateSummary(now);
  checkStages(now);
  if (detailId && $('#detailDlg').open) updateDetailLive(now);
  if (now - lastCheck > 5000) {
    lastCheck = now;
    if (!refreshing && Object.keys(newlyUnlocked(state, now)).length) refresh().catch(() => {});
    if (view === 'achievements') renderAchievements();
  }
}
setInterval(tick, 1000);

// ---------- celebrations ----------
function checkStages(now) {
  let dirty = false;
  for (const h of state.habits) {
    const idx = stageInfo(now - currentStart(h)).index;
    const prev = stagesSeen[h.id];
    if (prev === undefined || idx < prev) { stagesSeen[h.id] = idx; dirty = true; }
    else if (idx > prev) { stagesSeen[h.id] = idx; dirty = true; celebrate(h, idx); }
  }
  if (dirty) LS.set('stages', stagesSeen);
}

function celebrate(h, idx) {
  const pal = PALETTES[h.palette] || PALETTES.moss;
  toast({
    art: renderBonsai(h.id, idx, h.palette, { backdrop: false, zoom: true, style: h.style }),
    title: `${h.name} grew`,
    text: `Stage ${idx} · ${STAGES[idx].name}`,
    small: true,
    action: idx >= 9 ? ['Shape it', () => Studio.openStudio(h)] : null,
  });
  const c = cards.get(h.id);
  if (c) { c.el.classList.remove('hop'); void c.el.offsetWidth; c.el.classList.add('hop'); }
  if (h.id === selected()?.id && $('.bench-card')) {
    const card = $('.bench-card');
    card.classList.remove('levelup'); void card.offsetWidth; card.classList.add('levelup');
    confetti($('.bench-tree'), [pal.light, pal.mid, pal.accent, '#e6b84a']);
  }
}

function confetti(host, colors) {
  if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.setProperty('--x', `${(Math.random() - 0.5) * 220}px`);
    p.style.setProperty('--y', `${-60 - Math.random() * 90}px`);
    p.style.setProperty('--r', `${(Math.random() - 0.5) * 540}deg`);
    p.style.background = colors[i % colors.length];
    p.style.left = `${40 + Math.random() * 20}%`;
    p.style.animationDelay = `${Math.random() * 0.15}s`;
    host.appendChild(p);
    setTimeout(() => p.remove(), 1700);
  }
}

function rewardArt(a) {
  if (a.reward.scene) return sceneThumb(a.reward.scene);
  return a.reward.item ? Garden.itemArt(a.reward.item) : paletteArt(a.reward.palette);
}
function rewardText(a) {
  if (a.reward.scene) return `New horizon: ${SCENES[a.reward.scene].name}`;
  return a.reward.item ? `New for your garden: ${ITEMS[a.reward.item].name}` : `New leaf colour: ${PALETTES[a.reward.palette].name}`;
}

// ---------- care ----------
function openCareFor(id) {
  const h = state.habits.find((x) => x.id === id);
  if (h) Care.openCare(h);
}

function announce() {
  const unlocked = Object.keys(state.achievements);
  if (achSeen === null) {
    achSeen = unlocked;
    LS.set('achSeen', achSeen);
    if (unlocked.length) {
      toast({ title: 'Welcome to your garden', text: `You have already earned ${unlocked.length} achievement${unlocked.length === 1 ? '' : 's'}.`, action: ['See them', () => go('achievements')] });
    }
    return;
  }
  const fresh = unlocked.filter((id) => !achSeen.includes(id));
  if (!fresh.length) return;
  const list = fresh.map((id) => ACHIEVEMENTS.find((x) => x.id === id)).filter(Boolean);
  if (list.length > 2) {
    // several at once (e.g. after a long time away): one bundled note
    toast({
      art: rewardArt(list[0]), medal: list[0].cat,
      title: `${list.length} achievements unlocked`,
      text: list.slice(0, 3).map((a) => a.name).join(' · ') + (list.length > 3 ? ' …' : ''),
      sub: 'New things for your garden are waiting.',
      action: ['See them', () => go('achievements')],
    });
  } else {
    list.forEach((a) => toast({
      art: rewardArt(a), medal: a.cat,
      title: 'Achievement unlocked', text: a.name, sub: rewardText(a),
      action: a.reward.item || a.reward.scene ? [a.reward.scene ? 'Try it' : 'Place it', () => { go('garden'); Garden.setEditing(true); }] : null,
    }));
  }
  achSeen = [...achSeen, ...fresh];
  LS.set('achSeen', achSeen);
}

function toast({ art = '', medal = '', title, text = '', sub = '', action = null, small = false }) {
  const box = $('#toasts');
  while (box.children.length > 3) box.firstElementChild.remove();
  const t = document.createElement('div');
  t.className = `toast${small ? ' small' : ''}`;
  t.innerHTML = `${art ? `<div class="t-art ${medal ? 'medal c-' + medal.toLowerCase() : ''}">${art}</div>` : ''}
    <div class="t-body"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    ${action ? `<button class="pill">${esc(action[0])}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = (e) => { e.stopPropagation(); action[1](); t.remove(); };
  t.onclick = () => t.remove();
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), small ? 4500 : 8000);
  setTimeout(() => t.remove(), small ? 5000 : 8500);
}

// ---------- achievements view ----------
function renderAchievements() {
  const now = Date.now();
  const c = context(state, now);
  const n = Object.keys(state.achievements).length;
  const html = [`<div class="ach-head">
      <div><h2>Achievements</h2><p class="muted">Each one adds something to your garden – decorations or new leaf colours.</p></div>
      <div class="ach-total"><b>${n}</b><span>of ${ACHIEVEMENTS.length}</span><div class="bar"><i style="width:${(n / ACHIEVEMENTS.length) * 100}%"></i></div></div>
    </div>`];
  for (const cat of CATS) {
    const list = ACHIEVEMENTS.filter((a) => a.cat === cat);
    html.push(`<h3 class="ach-cat">${cat}</h3><div class="ach-grid">`);
    for (const a of list) {
      const at = state.achievements[a.id];
      const r = progress(a, c);
      const pct = at ? 100 : Math.min(100, (Math.min(r.value, r.target) / r.target) * 100);
      const desc = a.unit === 'money' ? a.desc.replace(/\d+/, (m) => money(+m)) : a.desc;
      html.push(`<div class="ach ${at ? 'done' : 'locked'}">
        <div class="medal c-${cat.toLowerCase()}">${rewardArt(a)}${at ? '' : '<i class="lock" aria-hidden="true"></i>'}</div>
        <div class="ach-body">
          <b>${esc(a.name)}</b>
          <span class="ach-desc">${esc(desc)}</span>
          ${at ? `<span class="ach-when">${dayFmt.format(new Date(at))} · ${esc(rewardText(a).split(': ')[1])}</span>`
            : `<div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div><span class="ach-prog">${fmtProgress(r)}</span>`}
        </div>
      </div>`);
    }
    html.push('</div>');
  }
  const out = html.join('');
  if (out !== lastAch) { $('#ach').innerHTML = out; lastAch = out; }
}

// ---------- add / edit ----------
function buildPalette(selected) {
  const allowed = unlockedPalettes(state.achievements);
  $('#paletteChoices').innerHTML = Object.entries(PALETTES).map(([k, p]) => {
    const ok = allowed.has(k);
    const a = ok ? null : achievementFor(k);
    return `<label class="swatch ${ok ? '' : 'locked'}" title="${ok ? p.name : `${p.name} – unlock with “${esc(a?.name || '')}”`}">
      <input type="radio" name="palette" value="${k}" ${k === selected ? 'checked' : ''} ${ok ? '' : 'disabled'}>
      <span style="background: linear-gradient(135deg, ${p.light}, ${p.mid} 55%, ${p.dark})"></span>
    </label>`;
  }).join('');
}

function openHabitForm(id = null, presetName = '') {
  editId = id;
  const h = state.habits.find((x) => x.id === id);
  const f = $('#habitForm');
  f.reset();
  $('#habitTitle').textContent = h ? 'Tend this tree' : 'Plant a new tree';
  $('#habitSubmit').textContent = h ? 'Save' : 'Plant';
  f.name.value = h ? h.name : presetName;
  f.startedAt.value = toLocalInput(h ? h.startedAt : new Date());
  f.startedAt.max = toLocalInput(new Date());
  $('#startLabel').textContent = h ? 'Tracking since' : 'Last time it happened';
  f.startedAt.closest('label').querySelector('small').textContent = h
    ? 'When you started tracking. Slips are kept separately.' : 'Leave as now to start fresh.';
  f.costPerDay.value = h?.costPerDay || '';
  f.minutesPerDay.value = h?.minutesPerDay || '';
  f.reason.value = h?.reason || '';
  const free = ['moss', 'pine', 'maple', 'blossom', 'ginkgo'];
  buildPalette(h ? h.palette : free[state.habits.length % free.length]);
  const taken = new Set(state.habits.map((x) => x.name.toLowerCase()));
  $('#suggestChips').innerHTML = h ? '' : SUGGESTIONS.filter((s) => !taken.has(s.toLowerCase()))
    .map((s) => `<button type="button" data-fill="${esc(s)}">${esc(s)}</button>`).join('');
  $('#habitDlg').showModal();
  if (!presetName) f.name.focus();
}

$('#habitForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const body = {
    name: f.name.value,
    startedAt: new Date(f.startedAt.value || Date.now()).toISOString(),
    palette: f.palette.value,
    costPerDay: f.costPerDay.value || 0,
    minutesPerDay: f.minutesPerDay.value || 0,
    reason: f.reason.value,
  };
  try {
    const s = editId ? await api('habits/' + editId, { method: 'PUT', body }) : await api('habits', { method: 'POST', body });
    $('#habitDlg').close();
    setState(s);
  } catch (err) { alertSoft(err.message); }
});

// ---------- relapse ----------
function openRelapse(id) {
  relapseId = id;
  const f = $('#relapseForm');
  f.reset();
  f.at.value = toLocalInput(new Date());
  f.at.max = toLocalInput(new Date());
  $('#triggerChips').innerHTML = TRIGGERS.map((t) => `<button type="button" class="chip" data-trigger="${t.id}" aria-pressed="false">${esc(t.label)}</button>`).join('');
  $$('#triggerChips [data-trigger]').forEach((b) => b.onclick = () => { const on = b.classList.toggle('on'); b.setAttribute('aria-pressed', on); });
  $('#relapseDlg').showModal();
}

$('#relapseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    const s = await api(`habits/${relapseId}/relapses`, { method: 'POST', body: { at: new Date(f.at.value).toISOString(), note: f.note.value, tags: $$('#triggerChips .on').map((b) => b.dataset.trigger) } });
    $('#relapseDlg').close();
    if ($('#detailDlg').open) $('#detailDlg').close();
    // let the leaves fall first
    const c = cards.get(relapseId);
    const onBench = relapseId === selected()?.id;
    const svgs = [c?.el.querySelector('svg'), onBench ? $('.bench-art svg') : null, Garden.treeSvg(relapseId)].filter(Boolean);
    if (svgs.length) {
      if (c) c.busy = true;
      if (onBench) bench.busy = true;
      Garden.setBusy(relapseId, true);
      svgs.forEach((svg) => svg.classList.add('falling'));
      await new Promise((r) => setTimeout(r, 1600));
      if (c) c.busy = false;
      bench.busy = false;
      Garden.setBusy(relapseId, false);
    }
    setState(s);
  } catch (err) { alertSoft(err.message); }
});

// ---------- detail ----------
function openDetail(id) {
  detailId = id;
  const h = state.habits.find((x) => x.id === id);
  if (!h) { $('#detailDlg').close(); return; }
  const now = Date.now();
  const all = streaksOf(h, now).map((s) => s.dur);
  const best = Math.max(...all);
  const max = best || 1;
  const recent = all.slice(-40);
  const log = [...h.relapses].reverse();
  const bestStage = stageInfo(best).index;
  const wasOpen = $('#detailDlg').open;
  const pathScroll = $('#dPath')?.scrollLeft;

  $('#detail').innerHTML = `
    <div class="detail-head">
      <div><h2>${esc(h.name)}</h2>${h.reason ? `<p class="reason">“${esc(h.reason)}”</p>` : ''}</div>
      <button class="close" data-close aria-label="Close">×</button>
    </div>
    <div class="detail-grid">
      <div>
        <div class="detail-tree" id="detailTree"></div>
        <div class="detail-stage"><b id="dStage"></b><span id="dNext"></span></div>
      </div>
      <div>
        <div class="stats">
          <div class="stat"><b id="dCur"></b><span>Current streak</span></div>
          <div class="stat"><b id="dBest"></b><span>Best streak</span></div>
          <div class="stat"><b>${h.relapses.length}</b><span>Slips</span></div>
          <div class="stat"><b>${human(all.reduce((a, b) => a + b, 0) / all.length)}</b><span>Average streak</span></div>
          ${h.costPerDay ? `<div class="stat"><b id="dMoney"></b><span>Kept this streak</span></div>` : ''}
          ${h.minutesPerDay ? `<div class="stat"><b id="dTime"></b><span>Time reclaimed</span></div>` : ''}
        </div>
        <div class="section-title">Streaks</div>
        <div class="streaks" title="Each bar is one streak, the green one is now">
          ${recent.map((s, i) => `<i class="${i === recent.length - 1 ? 'cur' : ''}" style="height:${Math.max(4, (s / max) * 100).toFixed(1)}%"></i>`).join('')}
        </div>
        <div class="section-title">Slips</div>
        ${log.length ? `<ul class="log">${log.map((r) => `<li><div><div class="when">${dateFmt.format(new Date(r.at))}</div>${r.tags && r.tags.length ? `<div class="log-tags">${r.tags.map((t) => `<span>${esc((TRIGGERS.find((x) => x.id === t) || { label: t }).label)}</span>`).join('')}</div>` : ''}${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}</div>
          <button data-del-relapse="${r.id}" title="Remove this entry" aria-label="Remove">×</button></li>`).join('')}</ul>`
          : `<p class="muted">None yet. Tracking since ${dateFmt.format(new Date(h.startedAt))}.</p>`}
      </div>
    </div>
    <div class="section-title">Growth path · best ever: stage ${bestStage}</div>
    <div class="path" id="dPath"></div>
    <div class="buttons" style="justify-content:space-between">
      <div><button class="link" id="dDelete">Remove tree</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="dEdit">Edit</button><button id="dShape">✎ Shape</button><button id="dCare">✂ Care</button><button class="danger" id="dRelapse">I slipped</button></div>
    </div>`;

  $('#dEdit').onclick = () => openHabitForm(id);
  $('#dRelapse').onclick = () => openRelapse(id);
  $('#dCare').onclick = () => { $('#detailDlg').close(); openCareFor(id); };
  $('#dShape').onclick = () => { $('#detailDlg').close(); Studio.openStudio(h); };
  $('#dDelete').onclick = async () => {
    if (!confirm(`Remove “${h.name}” and its whole history? Achievements you earned stay.`)) return;
    const s = await api('habits/' + id, { method: 'DELETE' });
    $('#detailDlg').close();
    setState(s);
  };
  $$('[data-del-relapse]', $('#detail')).forEach((b) => b.onclick = async () => {
    if (!confirm('Remove this slip from the history?')) return;
    setState(await api(`habits/${id}/relapses/${b.dataset.delRelapse}`, { method: 'DELETE' }));
  });
  $('#detail').dataset.key = '';
  $('#dPath').dataset.key = '';
  if (!wasOpen) $('#detailDlg').showModal();
  updateDetailLive(now);
  const p = $('#dPath');
  if (wasOpen && pathScroll != null) p.scrollLeft = pathScroll;
  else { const cur = p.querySelector('.cur'); if (cur) p.scrollLeft = cur.offsetLeft - p.clientWidth / 2 + cur.offsetWidth / 2; }
}

function updateDetailLive(now) {
  const h = state.habits.find((x) => x.id === detailId);
  if (!h) return;
  const all = streaksOf(h, now).map((s) => s.dur);
  const cur = all[all.length - 1];
  const best = Math.max(...all);
  const info = stageInfo(cur);
  const key = h.palette + info.index + (h.styleAt || '');
  const d = $('#detail');
  const wild = wildOf(h, now);
  if (d.dataset.key !== key + wild.join(',')) { $('#detailTree').innerHTML = renderBonsai(h.id, info.index, h.palette, { title: h.name, wild, style: h.style }); d.dataset.key = key + wild.join(','); }
  $('#dStage').textContent = `Stage ${info.index} of ${MAX_STAGE} · ${info.name}`;
  $('#dNext').textContent = info.next ? `${info.next.name} in ${countdown(info.remaining)}` : 'Fully grown';
  $('#dCur').innerHTML = timerHTML(cur);
  $('#dBest').textContent = human(best);
  if ($('#dMoney')) $('#dMoney').textContent = money(h.costPerDay * cur / DAY);
  if ($('#dTime')) $('#dTime').textContent = human(h.minutesPerDay * cur / DAY * 60000);
  const p = $('#dPath');
  if (p.dataset.key !== key) {
    const bestIdx = stageInfo(best).index;
    p.innerHTML = STAGES.map((st, i) => `<div class="st ${i < info.index ? 'past' : i === info.index ? 'cur' : 'future'} ${i > info.index && i <= bestIdx ? 'best' : ''}" title="${esc(st.name)}">
      ${renderBonsai(h.id, i, h.palette, { backdrop: false, zoom: true, style: h.style })}
      <span class="st-n">${i}</span><span class="st-name">${esc(st.name)}</span><span class="st-at">${shortAt(st.at)}</span>
    </div>`).join('');
    p.dataset.key = key;
  }
}

// ---------- misc wiring ----------
function alertSoft(msg) { if (msg !== 'locked') alert(msg); }

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-close],[data-suggest],[data-fill]');
  if (!t) return;
  if (t.dataset.close !== undefined) t.closest('dialog').close();
  if (t.dataset.suggest) openHabitForm(null, t.dataset.suggest);
  if (t.dataset.fill) $('#habitForm').name.value = t.dataset.fill;
});
$$('dialog:not(#loginDlg)').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
$('#detailDlg').addEventListener('close', () => { detailId = null; });
$('#loginDlg').addEventListener('cancel', (e) => e.preventDefault());
$$('.tab').forEach((t) => t.onclick = () => go(t.dataset.view));
$('#addBtn').onclick = () => openHabitForm();

function showLogin() { if (!$('#loginDlg').open) $('#loginDlg').showModal(); }
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('login', { method: 'POST', body: { password: e.target.password.value } });
    $('#loginDlg').close();
    e.target.reset();
    $('#loginError').textContent = '';
    await refresh();
  } catch { $('#loginError').textContent = 'That is not the password.'; }
});
$('#logoutBtn').onclick = async () => {
  await api('logout', { method: 'POST' });
  setState({ habits: [], garden: { items: [], trees: {} }, achievements: {} });
  showLogin();
};

// another device may have logged something
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh().catch(() => {}); });

Care.initCare($('#careDlg'), {
  save: async (id, cut) => setState(await api(`habits/${id}/care`, { method: 'POST', body: { cut } })),
  celebrate: (host) => confetti(host, ['#a3b985', '#7f9b62', '#f3d983', '#e6b84a']),
});

Studio.initStudio($('#studioDlg'), {
  save: async (id, style) => setState(await api(`habits/${id}/style`, { method: 'PUT', body: { style } })),
});

Orders.initOrders($('#orderDlg'), {
  save: async (score, stars) => setState(await api('orders', { method: 'POST', body: { score, stars } })),
  celebrate: (host) => confetti(host, ['#a3b985', '#f3d983', '#e6b84a', '#ef9fb4']),
});

// ---------- settings ----------
const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');
$('#settingsForm').quietFrom.innerHTML = hours;
$('#settingsForm').quietTo.innerHTML = hours;
function openSettings() {
  const f = $('#settingsForm'), st = state.settings || {}, n = st.ntfy || {};
  f.season.value = st.season || 'auto';
  const now = seasonOf(new Date());
  $('#seasonNow').textContent = `It is ${now} right now – ${({ winter: 'snow on the leaf pads', spring: 'fresh buds', summer: 'lush green', autumn: 'golden leaves' })[now]}.`;
  f.enabled.checked = !!n.enabled;
  f.url.value = n.url || 'https://ntfy.sh';
  f.topic.value = n.topic || '';
  f.token.value = '';
  $('#tokenState').innerHTML = n.tokenSet ? 'A token is saved. Leave empty to keep it · <button type="button" class="link" id="clearToken">remove it</button>' : '';
  if ($('#clearToken')) $('#clearToken').onclick = () => { f.dataset.clearToken = '1'; $('#tokenState').textContent = 'The token will be removed when you save.'; };
  delete f.dataset.clearToken;
  f.appUrl.value = n.appUrl || location.origin;
  for (const k of ['care', 'stages', 'achievements', 'orders', 'discreet']) f[k].checked = n[k] !== false;
  f.quietFrom.value = n.quietFrom ?? 22;
  f.quietTo.value = n.quietTo ?? 8;
  $('#ntfyError').textContent = state.settings.notifyError ? `Last problem: ${state.settings.notifyError}` : '';
  $('#ntfyTestState').textContent = '';
  f.querySelector('.ntfy-fields').classList.toggle('off', !f.enabled.checked);
  $('#settingsDlg').showModal();
}
function settingsBody() {
  const f = $('#settingsForm');
  return {
    season: f.season.value,
    ntfy: {
      enabled: f.enabled.checked, url: f.url.value, topic: f.topic.value, appUrl: f.appUrl.value,
      ...(f.token.value ? { token: f.token.value } : {}), ...(f.dataset.clearToken ? { clearToken: true } : {}),
      care: f.care.checked, stages: f.stages.checked, achievements: f.achievements.checked, orders: f.orders.checked, discreet: f.discreet.checked,
      quietFrom: +f.quietFrom.value, quietTo: +f.quietTo.value,
    },
  };
}
$('#settingsBtn').onclick = openSettings;
$('#settingsForm').enabled.onchange = (e) => $('#settingsForm .ntfy-fields').classList.toggle('off', !e.target.checked);
$('#randTopic').onclick = () => {
  const a = new Uint8Array(9); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
  $('#settingsForm').topic.value = 'habitree-' + [...a].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
};
$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { setState(await api('settings', { method: 'PUT', body: settingsBody() })); $('#settingsDlg').close(); }
  catch (err) { $('#ntfyError').textContent = err.message; }
});
$('#ntfyTest').onclick = async () => {
  $('#ntfyTestState').textContent = 'Sending…';
  try {
    setState(await api('settings', { method: 'PUT', body: settingsBody() }));
    await api('notify/test', { method: 'POST' });
    $('#ntfyTestState').textContent = 'Sent – check your phone.';
    $('#ntfyError').textContent = '';
  } catch (err) { $('#ntfyTestState').textContent = ''; $('#ntfyError').textContent = err.message; }
};

Garden.initGarden($('#view-garden'), {
  onTree: (id) => openDetail(id),
  onPlant: () => openHabitForm(),
  onSeen: () => updateBadges(),
  save: async (garden) => {
    try { setState(await api('garden', { method: 'PUT', body: garden })); } catch (err) { alertSoft(err.message); }
  },
});

(async function init() {
  go(['garden', 'trees', 'achievements', 'insights'].includes(view) ? view : 'garden');
  const s = await api('session');
  currency = s.currency || 'EUR';
  $$('.cur').forEach((el) => { el.textContent = currency; });
  $('#logoutBtn').hidden = !s.authRequired;
  if (s.authRequired && !s.authed) return showLogin();
  await refresh();
  Garden.onShow();
})();
