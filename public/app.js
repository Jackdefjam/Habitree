import {
  STAGES, MAX_STAGE, stageInfo, PALETTES, ITEMS, ACHIEVEMENTS, CATS, context, progress,
  newlyUnlocked, unlockedPalettes, achievementFor, streaksOf, currentStart, DAY, HOUR, MIN, SCENES, wildOf, WILD_MAX,
  seasonOf, ordersOf, orderAt, SHAPES, achText,
  goodStats, GROW, MAX_GROW, PLANTS, dayKey, addDays, eventActive, riskOf, riskWindow, jarOf, goalProgress, nextGoal,
  FRAMES, unlockedFrames,
} from './game.js';
import { renderPlant, plantSample } from './plants.js';
import * as Cal from './calendar.js';
import { t, tn, lc, has, nf, U, locale, getLang, setLang, pickLang, translateDom, durShort } from './i18n.js';
import { sceneThumb } from './scenes.js';
import { weatherLabel } from './sky.js';
import { renderWishLantern } from './items.js';
import { renderFrame, framedArt } from './frames.js';
import * as Care from './care.js';
import * as Orders from './topiary.js';
import * as Studio from './studio.js';
import { renderInsights, TRIGGERS, categorize } from './insights.js';
import { renderBonsai, setSeason, getSeason } from './bonsai.js';
import { renderItem, paletteArt } from './items.js';
import * as Garden from './garden.js';
import * as Hub from './hub.js';
import * as Review from './review.js';
import * as Sound from './sound.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const SUGGESTIONS = ['Eating sweets', 'Watching porn', 'Smoking weed', 'Drinking alcohol', 'Smoking', 'Doomscrolling', 'Energy drinks', 'Gaming at night'].map((s) => t(s));
const GOOD_SUGGESTIONS = ['Training', 'Reading', 'Early to bed', 'Drink water', 'Go for a walk', 'Meditate', 'Stretching', 'Journaling'].map((s) => t(s));
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('bonsai.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bonsai.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// the page itself is written in English; translate it before anything else is drawn
translateDom();
document.documentElement.classList.remove('i18n-wait');
// follow a language choice (from the settings or another device); reload when the language changes
function applyLang(pref) {
  LS.set('lang', pref || 'auto');
  if (pickLang(pref, navigator.languages || [navigator.language]) !== getLang()) { location.reload(); return true; }
  return false;
}

let state = { habits: [], good: [], garden: { items: [], trees: {} }, achievements: {} };
let currency = 'EUR';
// the app opens on the start page; #garden, #trees … in the address open that view instead
const VIEWS = ['home', 'garden', 'trees', 'calendar', 'achievements', 'insights'];
let view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
if (VIEWS.includes(location.hash.slice(1))) history.replaceState(null, '', location.pathname + location.search);
let detailId = null, relapseId = null, editId = null;
let stagesSeen = LS.get('stages', {});
let achSeen = LS.get('achSeen', null);
let refreshing = false, lastCheck = 0, lastAch = '';
const cards = new Map(); // id -> { el, stage, pal, busy }

// ---------- formatting ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');
const money = (v) => new Intl.NumberFormat(locale(), { style: 'currency', currency, maximumFractionDigits: v < 100 ? 2 : 0 }).format(v);
const dateFmt = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' });
const dayFmt = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' });
const quote = (q) => t('“{q}”', { q });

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
  if (y) return u(y, U('y')) + u(d, U('d')) + u(pad2(h), U('h'));
  if (d) return u(d, U('d')) + u(pad2(h), U('h')) + u(pad2(m), U('m')) + u(pad2(sec), U('s'));
  return u(pad2(h), U('h')) + u(pad2(m), U('m')) + u(pad2(sec), U('s'));
}

function human(ms) {
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return tn(d, '{n} day', '{n} days') + (d < 10 && h % 24 ? ' ' + t('{n} h', { n: h % 24 }) : '');
  if (h >= 1) return t('{h} h {m} min', { h, m: m % 60 });
  return t('{n} min', { n: m });
}

function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d >= 1) return `${d}${U('d')} ${h}${U('h')}`;
  if (h >= 1) return `${h}${U('h')} ${pad2(m)}${U('m')}`;
  return `${m}${U('m')} ${pad2(sec)}${U('s')}`;
}

// "4m 05s" → "4m" for the small labels (minutes and longer stay as they are)
const noSec = (s) => s.endsWith(U('s')) ? s.replace(/ \S+$/, '') : s;

function shortAt(ms) {
  if (ms === 0) return t('start|path');
  if (ms < HOUR) return `${ms / MIN}${U('m')}`;
  if (ms < DAY) return `${ms / HOUR}${U('h')}`;
  if (ms < 30 * DAY) return `${nf(ms / DAY)}${U('d')}`;
  if (ms < 365 * DAY) return `${Math.round(ms / (30 * DAY))}${U('mo')}`;
  return `${nf(ms / (365 * DAY))}${U('y')}`;
}

function fmtProgress(r) {
  const v = Math.min(r.value, r.target);
  switch (r.unit) {
    case 'ms': return `${human(v)} / ${human(r.target)}`;
    case 'money': return `${money(v)} / ${money(r.target)}`;
    case 'min': return t('{a} h / {b} h', { a: nf(v / 60), b: nf(r.target / 60) });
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
  if (!res.ok) throw new Error(tErr(data.error) || t('Something went wrong'));
  return data;
}

// server messages are English; show them in the reader's language ("could not reach ntfy: …" keeps its detail)
function tErr(msg) {
  if (!msg) return '';
  const i = msg.indexOf(': ');
  if (!has(msg) && i > 0 && has(msg.slice(0, i + 1))) return t(msg.slice(0, i + 1)) + ' ' + msg.slice(i + 2);
  return t(msg);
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
    habits: s.habits || [], good: s.good || [], goals: s.goals || [], garden: s.garden || { items: [], trees: {}, streams: [] }, achievements: s.achievements || {},
    stats: s.stats || { trims: 0, careDays: [] }, settings: s.settings || { season: 'auto', ntfy: {} },
    gardenId: s.gardenId || null, storage: s.storage || null,
  };
  setSeason(effectiveSeason());
  if ($('#goalsDlg').open) renderGoals();
  celebrateGoals();
  const sk = state.settings.sky || {};
  Garden.setSky({ light: sk.light !== false, place: sk.place || null, ...(sk.place ? {} : { weather: null }) });
  Garden.initSeen(state.achievements);
  renderTrees();
  Garden.updateGarden(state);
  Hub.renderHub(state);
  if (view === 'home') Hub.onShow();
  if (view === 'achievements') renderAchievements();
  if (view === 'insights') showInsights();
  if (view === 'calendar') showCalendar();
  updateBadges();
  updateReviewCta();
  $('#storageWarn').hidden = !(state.storage && state.storage.kept === false);
  offerRescue();
  keepSafetyCopy();
  soundScene();
  announce();
  announceEvent();
  if (detailId && $('#detailDlg').open) openDetail(detailId);
}

// ---------- views ----------
function go(v) {
  view = v;
  LS.set('view', v);
  $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.view === v));
  $$('.view').forEach((s) => { s.hidden = s.id !== 'view-' + v; });
  $('#summary').hidden = v === 'home'; // the start page says it all itself
  if (v === 'home') { Hub.renderHub(state); Hub.onShow(); }
  if (v === 'achievements') renderAchievements();
  if (v === 'insights') showInsights();
  if (v === 'calendar') showCalendar();
  if (v === 'garden') Garden.onShow();
}

let insightFilter = LS.get('insightFilter', 'all'), insightYear = LS.get('insightYear', 'all');
function showInsights() {
  renderInsights($('#insights'), state, insightFilter, (f) => { insightFilter = f; LS.set('insightFilter', f); showInsights(); },
    insightYear, (y) => { insightYear = y; LS.set('insightYear', y); showInsights(); });
  const head = $('#insights .ach-head'), years = Review.yearsOf(state);
  if (head && years.length) {
    const b = document.createElement('button');
    b.className = 'pill';
    b.textContent = t('✦ Year in review');
    b.onclick = () => openReview();
    head.appendChild(b);
  }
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

const isGood = (x) => !!x && Array.isArray(x.checks);
const allItems = () => [...state.habits, ...state.good];
const findAny = (id) => state.habits.find((h) => h.id === id) || state.good.find((g) => g.id === id) || null;
const gStats = (g) => goodStats(g, dayKey());
const plantArt = (g, opts = {}) => { const s = gStats(g); return renderPlant(g.id, g.plant, s.grow.index, { fresh: s.fresh, watered: s.doneToday, ...opts }); };
const streakText = (s) => (s.unit === 'week' ? tn(s.streak, '{n} week in a row', '{n} weeks in a row') : tn(s.streak, '{n} day in a row', '{n} days in a row'));
const goodGoal = (g) => (g.per === 'week' ? tn(g.times, '{n} time a week', '{n} times a week') : t('every day'));
const slotGood = (s) => (s.unit === 'week' ? `${s.periodDone}/${s.target}${s.met ? ' ✓' : ''}` : s.doneToday ? `✓ ${s.streak}${U('d')}` : `${s.streak}${U('d')}`);

function selected() {
  return findAny(selId) || state.habits[0] || state.good[0] || null;
}

function renderTrees() {
  const wrap = $('#trees');
  if (!state.habits.length && !state.good.length) {
    cards.clear();
    wrap.innerHTML = `<div class="empty">
      <div class="empty-art">${renderBonsai('empty', 0, 'moss')}</div>
      <h2>${t('The garden is quiet.')}</h2>
      <p>${t('Plant a tree for each habit you want to let go of.')}<br>${t('It grows through 33 stages for every moment you stay away.')}</p>
      <div class="chips">${SUGGESTIONS.slice(0, 4).map((s) => `<button data-suggest="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <p class="muted" style="margin-top:18px">${t('Or grow something good – a plant that grows with every day you do it:')}</p>
      <div class="chips">${GOOD_SUGGESTIONS.slice(0, 4).map((s) => `<button data-suggest-good="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    </div>`;
    updateSummary();
    return;
  }
  if (!$('.workbench', wrap)) {
    cards.clear();
    wrap.innerHTML = `<div class="workbench">
      <div class="shelf-wrap"><div class="shelf" role="tablist" aria-label="${t('Your trees')}"></div><div class="plank"></div></div>
      <div class="bench-stage">
        <button class="nav prev" aria-label="${t('Previous tree')}">‹</button>
        <article class="bench-card">
          <div class="bench-tree" title="${t('Tap me')}">
            <div class="bench-art"></div>
            <div class="bench-frame" aria-hidden="true"></div>
            <div class="bubble" hidden><span></span><button class="pill" hidden></button></div>
          </div>
          <div class="bench-info quit-info">
            <h2 class="b-name"></h2>
            <div class="timer b-timer"></div>
            <div class="stage"><b class="lvl"></b><span class="sname"></span></div>
            <div class="bar"><i></i></div>
            <div class="next"></div>
            <p class="risk-now" hidden></p>
            <button class="sos-btn"><span class="sos-ico" aria-hidden="true">≋</span> ${t('Craving? Breathe with me')}</button>
            <div class="bench-actions">
              <button class="act act-care"><span class="ico">✂</span><span>${t('Care')}</span><i class="act-badge" hidden></i></button>
              <button class="act act-shape"><span class="ico">✎</span><span>${t('Shape')}</span></button>
              <button class="act act-story"><span class="ico">❦</span><span>${t('Story')}</span></button>
              <button class="act act-slip"><span class="ico">↺</span><span>${t('I slipped')}</span></button>
            </div>
          </div>
          <div class="bench-info good-info" hidden>
            <h2 class="g-name"></h2>
            <div class="g-goal"></div>
            <div class="g-streak"><b></b><span></span></div>
            <div class="g-week"></div>
            <div class="stage"><b class="lvl"></b><span class="sname"></span></div>
            <div class="bar"><i></i></div>
            <div class="next"></div>
            <div class="bench-actions">
              <button class="act act-check"><span class="ico">💧</span><span class="lbl"></span></button>
              <button class="act act-gstory"><span class="ico">❦</span><span>${t('Story')}</span></button>
              <button class="act act-gedit"><span class="ico">✎</span><span>${t('Edit')}</span></button>
            </div>
            <button class="link g-yesterday" hidden></button>
          </div>
        </article>
        <button class="nav next" aria-label="${t('Next tree')}">›</button>
      </div>
      <p class="bench-hint"><span class="bh-text">${t('Tap a tree on the shelf · swipe or use ← → to switch · tap the tree to chat')} · </span><button class="link herb-open">❧ ${t('Herbarium')}</button></p>
    </div>`;
    const card = $('.bench-card', wrap);
    $('.prev', wrap).onclick = () => step(-1);
    $('.next', wrap).onclick = () => step(1);
    $('.act-care', wrap).onclick = () => openCareFor(selected().id);
    $('.act-story', wrap).onclick = () => openDetail(selected().id);
    $('.act-shape', wrap).onclick = () => Studio.openStudio(selected());
    $('.act-slip', wrap).onclick = () => openRelapse(selected().id);
    $('.sos-btn', wrap).onclick = () => openSOS(selected().id);
    $('.herb-open', wrap).onclick = () => openHerbarium();
    $('.bubble .pill', wrap).onclick = (e) => { e.stopPropagation(); openCareFor(selected().id); };
    $('.act-check', wrap).onclick = () => { const g = selected(); if (isGood(g)) checkGood(g, dayKey(), !gStats(g).doneToday); };
    $('.act-gstory', wrap).onclick = () => openDetail(selected().id);
    $('.act-gedit', wrap).onclick = () => openHabitForm(selected().id);
    $('.g-yesterday', wrap).onclick = () => { const g = selected(); if (isGood(g)) checkGood(g, addDays(dayKey(), -1), true); };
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
  const ids = new Set(allItems().map((h) => h.id));
  for (const [id, c] of cards) if (!ids.has(id)) { c.el.remove(); cards.delete(id); }
  allItems().forEach((h) => {
    let c = cards.get(h.id);
    if (!c) {
      const el = document.createElement('button');
      el.className = 'slot';
      el.setAttribute('role', 'tab');
      el.innerHTML = '<span class="slot-art"></span><i class="slot-badge" hidden></i><span class="slot-name"></span><span class="slot-time"></span>';
      el.onclick = () => select(h.id);
      if (isGood(h)) el.classList.add('slot-good');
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
    vis.innerHTML = `<span class="slot-art"></span><i class="slot-badge" hidden></i><span class="slot-name">${t('Visitor')}</span><span class="slot-time"></span>`;
    vis.onclick = () => {
      if (!Orders.openOrder(state)) {
        const o = ordersOf(state.stats, Date.now());
        toast({ title: t('No visitor yet'), text: o.nextAt ? t('The next one arrives in {time}.', { time: countdown(o.nextAt - Date.now()) }) : t('Come back a little later.'), small: true });
      }
    };
  }
  shelf.appendChild(vis);
  let add = $('.slot-add', shelf);
  if (!add) { add = document.createElement('button'); add.className = 'slot slot-add'; add.innerHTML = `<span class="slot-art">＋</span><span class="slot-name">${t('Plant')}</span><span class="slot-time">&nbsp;</span>`; add.onclick = () => openHabitForm(); }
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
  const good = isGood(h);
  $('.quit-info').hidden = good;
  $('.good-info').hidden = !good;
  $('.bench-card').classList.toggle('is-good', good);
  $('.b-name').textContent = h.name;
  $('.g-name').textContent = h.name;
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
  const list = allItems(), i = list.findIndex((h) => h.id === selected()?.id);
  if (list.length < 2) { poke(); return; }
  select(list[(i + d + list.length) % list.length].id, d);
}

document.addEventListener('keydown', (e) => {
  if (view !== 'trees' || document.querySelector('dialog[open]') || e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

function updateCard(h, now) {
  if (isGood(h)) { updateGoodCard(h); return; }
  const c = cards.get(h.id);
  if (!c) return;
  const ms = now - currentStart(h);
  const info = stageInfo(ms);
  const wild = wildOf(h, now);
  const key = `${info.index}:${h.palette}:${wild.length}:${h.styleAt || ''}:${h.frame || ''}`;
  if (c.key !== key && !c.busy) {
    c.el.querySelector('.slot-art').innerHTML = framedArt(h.frame, renderBonsai(h.id, info.index, h.palette, { backdrop: false, zoom: true, wild, style: h.style }), 96);
    const b = c.el.querySelector('.slot-badge');
    b.hidden = wild.length < 3; b.textContent = `✂${wild.length}`;
    c.key = key;
  }
  c.el.querySelector('.slot-time').textContent = noSec(countdown(ms));
  if (h.id !== selected()?.id) return;

  // the workbench
  const fullKey = `${h.id}:${info.index}:${h.palette}:${wild.join(',')}:${h.styleAt || ''}`;
  benchFrame(h.frame);
  if (bench.key !== fullKey && !bench.busy) {
    $('.bench-art').innerHTML = renderBonsai(h.id, info.index, h.palette, { title: h.name, wild, style: h.style });
    bench.key = fullKey;
    const badge = $('.act-care .act-badge');
    badge.hidden = !wild.length; badge.textContent = wild.length;
    $('.act-care').classList.toggle('needs', wild.length >= 3);
  }
  $('.b-timer').innerHTML = timerHTML(ms);
  $('.quit-info .lvl').textContent = t('Stage {n}', { n: info.index });
  $('.quit-info .sname').textContent = t(info.name);
  $('.quit-info .bar > i').style.width = (info.progress * 100).toFixed(2) + '%';
  $('.quit-info .next').textContent = info.next ? t('{stage} in {time}', { stage: t(info.next.name), time: countdown(info.remaining) }) : t('Fully grown – eternal');
  updateRiskNote(h, now);
}

// ---------- frames on the workbench ----------
let frameKey = '', frameObs = null, frameBox = null;
function benchFrame(kind) {
  const box = $('.bench-tree');
  if (!box) return;
  // redraw when the box changes size (window, phone turned) – and watch the new box if the workbench was rebuilt
  if (frameBox !== box && window.ResizeObserver) {
    if (frameObs) frameObs.disconnect();
    frameObs = new ResizeObserver(() => { frameKey = ''; benchFrame(box.dataset.frame || ''); });
    frameObs.observe(box);
    frameBox = box;
    frameKey = '';
  }
  const k = FRAMES[kind] && kind !== 'none' ? kind : '';
  const w = Math.round(box.clientWidth), h = Math.round(box.clientHeight), key = `${k}:${w}x${h}`;
  if (key === frameKey) return;
  frameKey = key;
  box.dataset.frame = k;
  // the framed picture hangs with a little air around it; the moon window is the wall itself
  const mg = k === 'moon' ? 0 : Math.round(Math.max(10, Math.min(w, h) * 0.045));
  const fr = k ? renderFrame(k, w - 2 * mg, h - 2 * mg) : null;
  const art = $('.bench-art', box), holder = $('.bench-frame', box);
  holder.innerHTML = fr ? fr.svg : '';
  holder.style.inset = fr ? `${mg}px` : '';
  box.classList.toggle('framed', !!fr);
  art.style.inset = fr ? `${mg + fr.inset.t}px ${mg + fr.inset.r}px ${mg + fr.inset.b}px ${mg + fr.inset.l}px` : '';
}

// ---------- tricky times and if-then plans ----------
const hh = (h) => `${String(h).padStart(2, '0')}:00`;
const wdName = (d) => new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(new Date(2024, 0, 7 + d)); // 7 Jan 2024 was a Sunday
function riskText(r) {
  const when = r.days ? r.days.map(wdName).join(', ') : t('daily');
  return t('Often hard: {when} · {time} ({n} of {m} slips in the last six months)', { when, time: `${hh(r.from)}–${hh(r.to)}`, n: r.count, m: r.total });
}
const planHTML = (p) => t('If {if}, then {then}.', { if: `<b>${esc(p.if || t('the craving comes'))}</b>`, then: `<b>${esc(p.then)}</b>` });

// a quiet note on the workbench from half an hour before a tricky time until it is over
let riskKey = '';
function updateRiskNote(h, now) {
  const el = $('.risk-now');
  if (!el) return;
  const key = `${h.id}:${h.relapses.length}:${JSON.stringify(h.plans || [])}:${Math.floor(now / MIN)}:${getLang()}`;
  if (key === riskKey) return;
  riskKey = key;
  const w = riskWindow(riskOf(h, now), now);
  const on = !!w && now >= w.start - 30 * MIN && now < w.end;
  el.hidden = !on;
  if (!on) return;
  const plan = (h.plans || [])[0];
  el.innerHTML = `<b>⏳ ${now < w.start ? esc(t('From {time} it often gets hard.', { time: hh(new Date(w.start).getHours()) })) : esc(t('This is often a hard time.'))}</b>`
    + (plan ? `<span>${planHTML(plan)}</span>` : `<button class="link" data-plan>${t('+ Make a plan')}</button>`);
  const b = $('[data-plan]', el);
  if (b) b.onclick = () => openPlan(h.id);
}

const IF_IDEAS = { stress: 'I feel stressed', boredom: 'I am bored', tired: 'I am tired', social: 'others around me do it', mood: 'I feel low',
  reward: 'I want to reward myself', craving: 'the craving comes', routine: 'I slip into autopilot', work: 'I get home from work' };
const THEN_FOR = { stress: 'I go outside for ten minutes', boredom: 'I call or text someone', tired: 'I go to bed early', social: 'I drink a big glass of water',
  mood: 'I write down how I feel', reward: 'I make myself a cup of tea', craving: 'I open the SOS button and breathe', routine: 'I put my phone in another room',
  work: 'I go outside for ten minutes' };
const THEN_IDEAS = ['I go outside for ten minutes', 'I open the SOS button and breathe', 'I drink a big glass of water', 'I call or text someone',
  'I write down how I feel', 'I put my phone in another room', 'I make myself a cup of tea', 'I brush my teeth', 'I do ten squats', 'I go to bed early'];

let planId = null, planFocus = null;
function openPlan(id) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  planId = id;
  $('#planFor').textContent = h.name;
  // the tree's own triggers come first
  const count = {};
  for (const r of h.relapses) for (const c of categorize(r)) count[c] = (count[c] || 0) + 1;
  const top = Object.keys(IF_IDEAS).sort((a, b) => (count[b] || 0) - (count[a] || 0));
  const risk = riskOf(h);
  const ifs = [...(risk ? [t('it gets to {hour}:00', { hour: risk.from })] : []), ...top.map((k) => t(IF_IDEAS[k]))].slice(0, 7);
  const thens = [...new Set([...contactIdea(), ...[...top.filter((k) => count[k]).map((k) => THEN_FOR[k]), ...THEN_IDEAS].map((k) => t(k))])].slice(0, 8);
  $('#ideasIf').innerHTML = ifs.map((x) => `<button type="button" class="chip" data-idea="if">${esc(x)}</button>`).join('');
  $('#ideasThen').innerHTML = thens.map((x) => `<button type="button" class="chip" data-idea="then">${esc(x)}</button>`).join('');
  const plans = (h.plans || []).length ? h.plans : [{ if: '', then: '' }];
  $('#planRows').innerHTML = '';
  plans.forEach((p) => addPlanRow(p));
  planFocus = null;
  $('#planDlg').showModal();
}
function addPlanRow(p = { if: '', then: '' }) {
  const rows = $('#planRows');
  if (rows.children.length >= 3) return null;
  const row = document.createElement('div');
  row.className = 'plan-row';
  row.innerHTML = `<label><span>${t('If …')}</span><input name="if" maxlength="120" autocomplete="off" placeholder="${esc(t('I get stressed in the evening'))}"></label>
    <label><span>${t('… then')}</span><input name="then" maxlength="160" autocomplete="off" placeholder="${esc(t('I go outside for ten minutes'))}"></label>
    <button type="button" class="plan-del" aria-label="${t('Remove')}" title="${t('Remove')}">×</button>`;
  row.querySelector('[name=if]').value = p.if || '';
  row.querySelector('[name=then]').value = p.then || '';
  row.querySelectorAll('input').forEach((i) => i.addEventListener('focus', () => { planFocus = i; }));
  row.querySelector('.plan-del').onclick = () => {
    if (rows.children.length > 1) row.remove(); else row.querySelectorAll('input').forEach((i) => { i.value = ''; });
    planUi();
  };
  rows.appendChild(row);
  planUi();
  return row;
}
const planUi = () => { $('#planMore').hidden = $('#planRows').children.length >= 3; };
$('#planMore').onclick = () => { const row = addPlanRow(); if (row) row.querySelector('input').focus(); };
$('#planDlg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-idea]');
  if (!b) return;
  const kind = b.dataset.idea;
  // into the field you were in – or the first empty one, or a new row
  let input = planFocus && planFocus.name === kind && planFocus.isConnected ? planFocus : $$(`#planRows [name=${kind}]`).find((i) => !i.value.trim());
  if (!input) { const row = addPlanRow(); input = row && row.querySelector(`[name=${kind}]`); }
  if (!input) input = $$(`#planRows [name=${kind}]`).pop();
  input.value = b.textContent;
  planFocus = input;
  const next = kind === 'if' ? input.closest('.plan-row').querySelector('[name=then]') : null;
  if (next && !next.value.trim()) next.focus(); else input.focus();
});
$('#planForm').onsubmit = async (e) => {
  e.preventDefault();
  const plans = $$('#planRows .plan-row').map((row) => ({ if: row.querySelector('[name=if]').value, then: row.querySelector('[name=then]').value }));
  if (plans.some((p) => p.if.trim() && !p.then.trim())) { toast({ title: t('Almost there'), text: t('Each plan needs a “then” – what will you do?') }); return; }
  try {
    setState(await api(`habits/${planId}/plans`, { method: 'PUT', body: { plans } }));
    $('#planDlg').close();
    if ($('#detailDlg').open && detailId === planId) openDetail(planId);
  } catch (err) { toast({ title: t('Could not save'), text: err.message }); }
};

// ---------- good habits on the workbench ----------
const weekdayShort = (k) => new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }).format(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)));
function updateGoodCard(g) {
  const c = cards.get(g.id);
  if (!c) return;
  const s = gStats(g), today = dayKey();
  const key = `${s.grow.index}:${g.plant}:${s.fresh}:${s.doneToday}:${getSeason()}:${g.frame || ''}`;
  if (c.key !== key && !c.busy) {
    c.el.querySelector('.slot-art').innerHTML = framedArt(g.frame, plantArt(g, { backdrop: false, zoom: true }), 96, '#eef0e2');
    c.el.classList.toggle('done', s.doneToday || s.met);
    c.key = key;
  }
  c.el.querySelector('.slot-time').textContent = slotGood(s);
  if (g.id !== selected()?.id) return;
  const fullKey = 'g:' + g.id + ':' + key;
  benchFrame(g.frame);
  if (bench.key !== fullKey && !bench.busy) { $('.bench-art').innerHTML = plantArt(g, { title: g.name }); bench.key = fullKey; }
  $('.g-goal').textContent = goodGoal(g) + (g.remindAt !== null && g.remindAt !== undefined ? ' · ' + t('reminder at {h}:00', { h: g.remindAt }) : '');
  $('.g-streak b').textContent = s.streak;
  $('.g-streak span').textContent = (s.unit === 'week' ? tn(s.streak, 'week in a row', 'weeks in a row') : tn(s.streak, 'day in a row', 'days in a row')) + (s.best > s.streak ? ' · ' + t('best: {n}', { n: s.best }) : '');
  const wk = dayKey(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * DAY));
  const set = new Set(g.checks);
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const wkKey = days.map((k) => (set.has(k) ? 1 : 0)).join('') + today;
  const wkEl = $('.g-week');
  if (wkEl.dataset.key !== wkKey) {
    wkEl.innerHTML = `<div class="wk">${days.map((k) => `<i class="${set.has(k) ? 'on' : ''} ${k === today ? 'today' : ''} ${k > today ? 'future' : ''}" title="${esc(k)}"><b>${esc(weekdayShort(k))}</b></i>`).join('')}</div>
      <span>${g.per === 'week' ? t('{n} of {m} this week', { n: s.periodDone, m: s.target }) : t('this week')}</span>`;
    wkEl.dataset.key = wkKey;
  }
  $('.good-info .lvl').textContent = t('Stage {n}', { n: s.grow.index });
  $('.good-info .sname').textContent = t(s.grow.name);
  $('.good-info .bar > i').style.width = (s.grow.progress * 100).toFixed(2) + '%';
  $('.good-info .next').textContent = s.grow.next ? tn(s.grow.remaining, '“{stage}” after {n} more check', '“{stage}” after {n} more checks', { stage: t(s.grow.next.name) }) : t('Fully grown – eternal');
  const btn = $('.act-check');
  btn.classList.toggle('done', s.doneToday);
  btn.querySelector('.ico').textContent = s.doneToday ? '✓' : '💧';
  btn.querySelector('.lbl').textContent = s.doneToday ? t('Done today') : t('Water it – done today');
  btn.title = s.doneToday ? t('Tap again to undo') : '';
  const y = addDays(today, -1), created = g.createdAt ? dayKey(new Date(g.createdAt)) : today;
  const yb = $('.g-yesterday');
  yb.hidden = set.has(y) || y < created;
  yb.textContent = t('Did it yesterday too? Add it');
}

async function checkGood(g, day, done) {
  const before = gStats(g);
  try {
    const s = await api(`good/${g.id}/check`, { method: 'POST', body: { day, done } });
    if (done && day === dayKey()) water();
    setState(s);
    const after = gStats(state.good.find((x) => x.id === g.id) || g);
    if (done && after.streak > before.streak && after.streak >= 2 && after.grow.index === before.grow.index) {
      toast({ art: plantArt(g, { backdrop: false, zoom: true }), title: t('{name} – done', { name: g.name }), text: streakText(after), small: true });
    }
  } catch (err) { alertSoft(err.message); }
}

// a few drops falling on the plant
function water() {
  const host = $('.bench-tree');
  if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  host.classList.remove('watering'); void host.offsetWidth; host.classList.add('watering');
  for (let i = 0; i < 9; i++) {
    const d = document.createElement('i');
    d.className = 'drop';
    d.style.left = `${38 + Math.random() * 24}%`;
    d.style.animationDelay = `${i * 0.07}s`;
    host.appendChild(d);
    setTimeout(() => d.remove(), 1400);
  }
  setTimeout(() => host.classList.remove('watering'), 1300);
}

// the tree talks: a few warm, situational lines
function goodLines(g) {
  const s = gStats(g), lines = [];
  lines.push({ t: s.doneToday ? t('Thank you! I can feel the water in my roots.') : t('A little water today? I am ready to grow.') });
  if (s.streak >= 2) lines.push({ t: t('{streak} – I am getting stronger.', { streak: streakText(s) }) });
  if (s.grow.next) lines.push({ t: tn(s.grow.remaining, 'Just {n} more check until I become “{stage}”.', '{n} more checks until I become “{stage}”.', { stage: t(s.grow.next.name) }) });
  if (g.reason) lines.push({ t: t('Remember why: “{reason}”', { reason: g.reason }) });
  if (s.fresh < 0.6) lines.push({ t: t('I am a little thirsty – but I am still here. Every day is a new start.') });
  lines.push({ t: t(['Small steps, every day. That is how a garden grows.', 'A gardener’s secret: show up a little every day.', 'Roots grow quietly, long before the first bloom.'][Math.floor(Date.now() / 60000) % 3]) });
  return lines;
}

function treeLines(h, now) {
  if (isGood(h)) return goodLines(h);
  const ms = now - currentStart(h), info = stageInfo(ms), wild = wildOf(h, now);
  const best = Math.max(...streaksOf(h, now).map((s) => s.dur));
  const lines = [];
  if (wild.length >= 3) lines.push({ t: t('My shoots are tickling me… {n} spots need a trim.', { n: wild.length }), care: true });
  else if (wild.length) lines.push({ t: tn(wild.length, 'Just {n} little thing to tidy. Got your shears?', 'Just {n} little things to tidy. Got your shears?'), care: true });
  if (info.next) lines.push({ t: t('{time} until I reach “{stage}”. Stay with me!', { time: countdown(info.remaining), stage: t(info.next.name) }) });
  if (ms >= best - 1000 && h.relapses.length) lines.push({ t: t('This is our best streak ever. I can feel it in my roots.') });
  if (ms < HOUR) lines.push({ t: t('Every great bonsai starts as a tiny seed. We just started – that counts.') });
  else if (ms < DAY) lines.push({ t: t('{time} already. The first day is the hardest – you are doing it.', { time: human(ms) }) });
  else lines.push({ t: t('{time} without “{habit}”. I grew {n} stages for you.', { time: human(ms), habit: lc(h.name), n: info.index }) });
  if (h.reason) lines.push({ t: t('Remember why: “{reason}”', { reason: h.reason }) });
  if (h.costPerDay) lines.push({ t: t('You kept {money} this streak. Treat yourself to something kind.', { money: money(h.costPerDay * ms / DAY) }) });
  lines.push({ t: t(['Breathe in. Breathe out. Roots grow slowly, and so do habits.', 'A gardener’s secret: show up a little every day.', 'Wind bends a tree, it does not break it.'][Math.floor(now / 60000) % 3]) });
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
  btn.hidden = !line.care; btn.textContent = t('✂ Trim now');
  bub.hidden = false;
  bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
  clearTimeout(bench.sayTimer);
  bench.sayTimer = setTimeout(hideBubble, 6500);
}
function hideBubble() { const b = $('.bubble'); if (b) b.hidden = true; }

function updateSummary(now = Date.now()) {
  const el = $('#summary');
  if (!state.habits.length && !state.good.length) { $('#summaryText').textContent = ''; $('#summaryGoals').hidden = true; return; }
  const parts = [];
  if (state.habits.length) {
    const cur = state.habits.map((h) => now - currentStart(h));
    const saved = state.habits.reduce((a, h, i) => a + (h.costPerDay || 0) * cur[i] / DAY, 0);
    const mins = state.habits.reduce((a, h, i) => a + (h.minutesPerDay || 0) * cur[i] / DAY, 0);
    parts.push(tn(state.habits.length, '{n} tree', '{n} trees'), t('longest streak {time}', { time: human(Math.max(...cur)) }));
    if (saved >= 0.01) parts.push(t('{money} kept', { money: money(saved) }));
    if (mins >= 1) parts.push(t('{time} reclaimed', { time: human(mins * 60000) }));
  }
  if (state.good.length) {
    const done = state.good.filter((g) => { const s = gStats(g); return s.doneToday || s.met; }).length;
    parts.push(tn(state.good.length, '{n} plant', '{n} plants'), t('{n} of {m} watered', { n: done, m: state.good.length }));
  }
  $('#summaryText').textContent = parts.join('  ·  ');
  // the savings goals live one tap away
  const link = $('#summaryGoals'), hasMoney = state.habits.some((h) => h.costPerDay > 0) || (state.goals || []).length > 0;
  const n = hasMoney ? nextGoal(state, now) : null;
  const label = !hasMoney ? '' : n ? `🏮 ${n.g.name} ${Math.floor(n.p.share * 100)} %` : `🏮 ${t('Savings goals')}`;
  link.hidden = !hasMoney;
  if (link.textContent !== label) link.textContent = label;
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
    el.title = o.waiting ? t('{visitor} would like {a_shape}', { visitor: t(visitor.name), a_shape: t(SHAPES[orderAt(o.serial).shape].a) }) : t('No visitor waiting');
    el._key = key;
  }
  el.querySelector('.slot-time').textContent = o.waiting ? t('has a wish') : o.nextAt ? t('in {time}', { time: noSec(countdown(o.nextAt - now)) }) : '';
  if (visitorsSeen !== null && o.waiting > visitorsSeen) {
    toast({ art: renderItem(visitor.id), title: t('A visitor is here'), text: t(visitor.name), sub: t('would like a bush shaped like {a_shape}.', { a_shape: t(SHAPES[orderAt(o.serial).shape].a), shape: t(SHAPES[orderAt(o.serial).shape].name) }), action: [t('Help'), () => { go('trees'); Orders.openOrder(state); }] });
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
  refreshWeather();
  allItems().forEach((h) => updateCard(h, now));
  Garden.tick(now);
  Hub.tickHub(now, view === 'home' && !document.hidden);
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
  for (const g of state.good) {
    const idx = gStats(g).grow.index, prev = stagesSeen[g.id];
    if (prev === undefined || idx < prev) { stagesSeen[g.id] = idx; dirty = true; }
    else if (idx > prev) { stagesSeen[g.id] = idx; dirty = true; celebrateGood(g, idx); }
  }
  if (dirty) LS.set('stages', stagesSeen);
}

function celebrateGood(g, idx) {
  toast({ art: plantArt(g, { backdrop: false, zoom: true }), title: t('{name} grew', { name: g.name }), text: t('Stage {n} · {stage}', { n: idx, stage: t(GROW[idx].name) }), small: true });
  const c = cards.get(g.id);
  if (c) { c.el.classList.remove('hop'); void c.el.offsetWidth; c.el.classList.add('hop'); }
  if (g.id === selected()?.id && $('.bench-card')) {
    const card = $('.bench-card');
    card.classList.remove('levelup'); void card.offsetWidth; card.classList.add('levelup');
    confetti($('.bench-tree'), ['#9dbb72', '#e892a8', '#f4d35e', '#a5c57a']);
  }
}

function celebrate(h, idx) {
  const pal = PALETTES[h.palette] || PALETTES.moss;
  toast({
    art: renderBonsai(h.id, idx, h.palette, { backdrop: false, zoom: true, style: h.style }),
    title: t('{name} grew', { name: h.name }),
    text: t('Stage {n} · {stage}', { n: idx, stage: t(STAGES[idx].name) }),
    small: true,
    action: idx >= 9 ? [t('Shape it'), () => Studio.openStudio(h)] : null,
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

// a frame preview: a small sample tree in the frame
let frameSample = null;
const sampleTree = () => (frameSample ||= renderBonsai('frame-sample', 15, 'moss', { backdrop: false, zoom: true }));
const frameArt = (k) => framedArt(k, sampleTree(), 96);
function rewardArt(a) {
  if (a.reward.scene) return sceneThumb(a.reward.scene);
  if (a.reward.frame) return frameArt(a.reward.frame);
  return a.reward.item ? Garden.itemArt(a.reward.item) : paletteArt(a.reward.palette);
}
function rewardName(a) {
  if (a.reward.frame) return t(FRAMES[a.reward.frame].name);
  return t(a.reward.scene ? SCENES[a.reward.scene].name : a.reward.item ? ITEMS[a.reward.item].name : PALETTES[a.reward.palette].name);
}
function rewardText(a) {
  const name = rewardName(a);
  if (a.reward.scene) return t('New horizon: {name}', { name });
  if (a.reward.frame) return t('New frame for your trees: {name}', { name });
  return a.reward.item ? t('New for your garden: {name}', { name }) : t('New leaf colour: {name}', { name });
}

// ---------- care ----------
function openCareFor(id) {
  const h = state.habits.find((x) => x.id === id);
  if (h) Care.openCare(h);
}

// ---------- garden sounds (per device) ----------
const SOUND_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
let soundWant = LS.get('sound', 'off') === 'on';
function soundScene() {
  const g = state.garden || {}, types = new Set((g.items || []).map((it) => it.type));
  const sk = Garden.skyInfo(), wx = sk && sk.wx;
  Sound.setScene({
    water: (g.streams || []).length > 0 || ['koi', 'basin', 'shishi'].some((k) => types.has(k)),
    shishi: types.has('shishi'), season: effectiveSeason() || 'summer',
    night: g.scene === 'night' || !!(sk && sk.light && sk.night >= 0.5),
    rain: wx ? ({ drizzle: 1, rain: 2, heavy: 3, storm: 3 }[wx.kind] || 0) : 0,
    storm: !!(wx && wx.kind === 'storm'), windy: !!(wx && wx.windy),
  });
}
function soundUi() {
  const b = $('#soundBtn');
  b.hidden = !Sound.supported();
  b.innerHTML = soundWant ? SOUND_ON : SOUND_OFF;
  b.setAttribute('aria-pressed', soundWant);
  b.title = soundWant ? t('Garden sounds on – tap to mute') : t('Garden sounds');
  b.classList.toggle('on', soundWant);
}
async function setSound(on, announceIt = false) {
  soundWant = on;
  LS.set('sound', on ? 'on' : 'off');
  soundUi();
  soundScene();
  const ok = await Sound.setEnabled(on);
  if (on && announceIt && ok) toast({ title: t('Garden sounds on'), text: t('Wind, water and wind chimes. The volume is under ⚙ Settings.'), small: true });
}
Sound.setVolume(LS.get('soundVol', 0.6));
$('#soundBtn').onclick = () => setSound(!soundWant, true);
// browsers only allow sound after a tap: if it was on last time, the first tap brings it back
if (soundWant) {
  const wake = () => { if (soundWant && !Sound.isOn()) Sound.setEnabled(true); };
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, wake, { once: true, capture: true });
}
soundUi();
{
  const f = $('#settingsForm');
  f.soundOn.onchange = () => setSound(f.soundOn.checked);
  f.soundVol.oninput = () => { LS.set('soundVol', Number(f.soundVol.value)); Sound.setVolume(f.soundVol.value); };
}

// ---------- year in review ----------
function openReview(year) {
  Review.openReview(state, { year, money, human, rewardArt });
}
function updateReviewCta() {
  const el = $('#reviewCta'), year = Review.reviewYear();
  const show = Review.reviewSeason() && Review.hasYear(state, year) && LS.get('reviewHide', '') !== String(year);
  el.hidden = !show;
  if (show) $('#reviewOpen span').textContent = t('Your {year} in the garden – look back', { year });
}
$('#reviewOpen').onclick = () => openReview();
$('#reviewHide').onclick = () => { LS.set('reviewHide', String(Review.reviewYear())); updateReviewCta(); };

// once per festival: its decorations are out
const EVENT_NOTES = {
  newyear: ['kadomatsu', 'New Year in the garden', 'Kadomatsu, lanterns and wish plaques are in your collection until 7 January.'],
  hanami: ['bonbori', 'Cherry blossom in the garden', 'A picnic blanket and blossom lanterns are in your collection until 15 April – and petals drift through the garden.'],
  tanabata: ['sasa', 'Tanabata in the garden', 'Wish bamboo and paper streamers are in your collection until 10 July – and the Milky Way is out.'],
  tsukimi: ['dango', 'Moon viewing in the garden', 'Moon dumplings and pampas grass are in your collection until 5 October – and a harvest moon rises.'],
};
function announceEvent() {
  const ev = eventActive();
  if (!ev || !EVENT_NOTES[ev]) return;
  const d = new Date(), season = `${ev}-${ev === 'newyear' && d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear()}`;
  if (LS.get('eventSeen', '') === season) return;
  LS.set('eventSeen', season);
  const [art, title, text] = EVENT_NOTES[ev];
  toast({ art: renderItem(art), title: t(title), text: t(text), action: [t('Decorate'), () => { go('garden'); Garden.setEditing(true); }] });
}

function announce() {
  const unlocked = Object.keys(state.achievements);
  if (achSeen === null) {
    achSeen = unlocked;
    LS.set('achSeen', achSeen);
    if (unlocked.length) {
      toast({ title: t('Welcome to your garden'), text: tn(unlocked.length, 'You have already earned {n} achievement.', 'You have already earned {n} achievements.'), action: [t('See them'), () => go('achievements')] });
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
      title: t('{n} achievements unlocked', { n: list.length }),
      text: list.slice(0, 3).map((a) => t(a.name)).join(' · ') + (list.length > 3 ? ' …' : ''),
      sub: t('New things for your garden are waiting.'),
      action: [t('See them'), () => go('achievements')],
    });
  } else {
    list.forEach((a) => toast({
      art: rewardArt(a), medal: a.cat,
      title: t('Achievement unlocked'), text: t(a.name), sub: rewardText(a),
      action: a.reward.frame ? [t('Try it'), () => { go('trees'); const h = selected(); if (h) openHabitForm(h.id, '', null, 'frame'); }]
        : a.reward.item || a.reward.scene ? [a.reward.scene ? t('Try it') : t('Place it'), () => { go('garden'); Garden.setEditing(true); }] : null,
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
      <div><h2>${t('Achievements')}</h2><p class="muted">${t('Each one adds something to your garden – decorations or new leaf colours.')}</p></div>
      <div class="ach-total"><b>${n}</b><span>${t('of {n}', { n: ACHIEVEMENTS.length })}</span><div class="bar"><i style="width:${(n / ACHIEVEMENTS.length) * 100}%"></i></div></div>
    </div>`];
  for (const cat of CATS) {
    const list = ACHIEVEMENTS.filter((a) => a.cat === cat);
    html.push(`<h3 class="ach-cat">${t(cat)}</h3><div class="ach-grid">`);
    for (const a of list) {
      const at = state.achievements[a.id];
      const r = progress(a, c);
      const pct = at ? 100 : Math.min(100, (Math.min(r.value, r.target) / r.target) * 100);
      const txt = achText(a, t);
      const desc = a.unit === 'money' ? txt.desc.replace(/\d+/, (m) => money(+m)) : txt.desc;
      html.push(`<div class="ach ${at ? 'done' : 'locked'}">
        <div class="medal c-${cat.toLowerCase()}">${rewardArt(a)}${at ? '' : '<i class="lock" aria-hidden="true"></i>'}</div>
        <div class="ach-body">
          <b>${esc(txt.name)}</b>
          <span class="ach-desc">${esc(desc)}</span>
          ${at ? `<span class="ach-when">${dayFmt.format(new Date(at))} · ${esc(rewardName(a))}</span>`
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
    return `<label class="swatch ${ok ? '' : 'locked'}" title="${esc(ok ? t(p.name) : t('{name} – unlock with “{ach}”', { name: t(p.name), ach: t(a?.name || '') }))}">
      <input type="radio" name="palette" value="${k}" ${k === selected ? 'checked' : ''} ${ok ? '' : 'disabled'}>
      <span style="background: linear-gradient(135deg, ${p.light}, ${p.mid} 55%, ${p.dark})"></span>
    </label>`;
  }).join('');
}

function buildFrames(selected) {
  const allowed = unlockedFrames(state.achievements);
  $('#frameChoices').innerHTML = Object.entries(FRAMES).map(([k, fr]) => {
    const ok = allowed.has(k), a = ok ? null : achievementFor(k);
    return `<label class="frame-opt ${ok ? '' : 'locked'}" title="${esc(ok ? t(fr.name) : t('{name} – unlock with “{ach}”', { name: t(fr.name), ach: t(a?.name || '') }))}">
      <input type="radio" name="frame" value="${k}" ${k === (selected || 'none') ? 'checked' : ''} ${ok ? '' : 'disabled'}>
      <span class="fa">${k === 'none' ? sampleTree() : frameArt(k)}${ok ? '' : '<i class="lock" aria-hidden="true">🔒</i>'}</span>
      <b>${esc(t(fr.name))}</b></label>`;
  }).join('');
}

function openHabitForm(id = null, presetName = '', kind = null, focus = null) {
  editId = id;
  const existing = findAny(id);
  const f = $('#habitForm');
  f.reset();
  f.kind.value = existing ? (isGood(existing) ? 'good' : 'quit') : kind === 'good' ? 'good' : 'quit';
  $('#kindPick').hidden = !!existing;
  fillHabitForm(existing, presetName);
  buildFrames(existing && existing.frame);
  $('#habitDlg').showModal();
  if (focus === 'frame') $('#framePick').scrollIntoView({ block: 'center' });
  if (!presetName) f.name.focus();
}

// ---------- "what it was": the tree's own list (McDonald's, chips, beer …) ----------
// ideas by what the tree is called, German or English; the first match wins
const WHAT_IDEAS = [
  [/weed|kiff|\bgras\b|cannabis|joint|thc/i, ['Joint', 'Bong', 'Vaporizer', 'Edibles']],
  [/energy|red ?bull|monster|koffein|caffeine|\bcola|kaffee|coffee/i, ['Red Bull', 'Monster', 'Cola', 'Coffee', 'Energy shot']],
  [/alkohol|alcohol|bier|beer|wein|wine|trink|drink|saufen|schnaps|booze/i, ['Beer', 'Wine', 'Sparkling wine', 'Spirits', 'Cocktail', 'Mixed drink']],
  [/junk|fast ?food|mcdonald|burger|pizza|döner|imbiss|chips|snack|take ?away|liefer|delivery/i, ["McDonald's", 'Burger King', 'Pizza', 'Kebab', 'Fries', 'Chips', 'Delivery']],
  [/süß|suess|sweet|zucker|sugar|schoko|chocolate|candy|kuchen|cake|nasch/i, ['Chocolate', 'Gummy bears', 'Cake', 'Ice cream', 'Biscuits', 'Candy']],
  [/rauch|smok|zigar|cigar|tabak|tobacco|vape|dampf|nikotin|nicotine/i, ['Cigarette', 'E-cigarette', 'Shisha', 'Rolling tobacco', 'Cigar']],
  [/scroll|social|tiktok|insta|youtube|reddit|handy|phone|smartphone|bildschirm|screen/i, ['TikTok', 'Instagram', 'YouTube', 'Reddit', 'News', 'Short videos']],
  [/gambl|glücksspiel|gluecksspiel|sportwett|wetten|casino|lotto|poker|betting/i, ['Sports betting', 'Online casino', 'Slot machines', 'Lottery', 'Poker']],
  [/gam|zock|konsole|console|playstation|xbox|nintendo/i, ['PC', 'Console', 'Mobile games']],
  [/shop|kaufen|amazon|bestellen/i, ['Amazon', 'Clothes', 'Electronics', 'Food delivery']],
];
const whatIdeasFor = (name) => ((WHAT_IDEAS.find(([re]) => re.test(name || '')) || [null, []])[1]).map((w) => t(w));
const whatKey = (w) => String(w).toLocaleLowerCase();
const whatClean = (w) => String(w || '').replace(/\s+/g, ' ').trim().slice(0, 40);
let whatDraft = [];
function whatAdd(list, raw) {
  const w = whatClean(raw);
  if (!w || list.length >= 40 || list.some((x) => whatKey(x) === whatKey(w))) return false;
  list.push(w);
  return true;
}
function paintWhatEdit() {
  const f = $('#habitForm');
  $('#whatEdit').hidden = !f.askWhat.checked;
  $('#whatList').innerHTML = whatDraft.length
    ? whatDraft.map((w, i) => `<button type="button" class="chip what-chip" data-what-del="${i}" aria-label="${esc(t('Remove {name}', { name: w }))}">${esc(w)} <span aria-hidden="true">×</span></button>`).join('')
    : `<span class="what-none">${t('Nothing on the list yet – add a few things or tap an idea.')}</span>`;
  const have = new Set(whatDraft.map(whatKey));
  const ideas = whatIdeasFor(f.name.value).filter((w) => !have.has(whatKey(w)));
  $('#whatIdeas').innerHTML = ideas.length ? `<span class="what-ideas-l">${t('Ideas')}</span>` + ideas.map((w) => `<button type="button" class="chip what-idea" data-what-idea="${esc(w)}">+ ${esc(w)}</button>`).join('') : '';
  $$('#whatList [data-what-del]').forEach((b) => b.onclick = () => { whatDraft.splice(Number(b.dataset.whatDel), 1); paintWhatEdit(); });
  $$('#whatIdeas [data-what-idea]').forEach((b) => b.onclick = () => { whatAdd(whatDraft, b.dataset.whatIdea); paintWhatEdit(); });
}
function whatFromInput() {
  const i = $('#whatInput');
  if (whatAdd(whatDraft, i.value) || whatClean(i.value)) i.value = '';
  paintWhatEdit();
  i.focus();
}
$('#habitForm').askWhat.onchange = () => paintWhatEdit();
$('#whatAddBtn').onclick = whatFromInput;
$('#whatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); whatFromInput(); } });
$('#habitForm').name.addEventListener('input', () => { if ($('#habitForm').askWhat.checked) paintWhatEdit(); });

// the same form plants a tree (let go) or a good-habit plant (grow)
function fillHabitForm(existing, presetName = '') {
  const f = $('#habitForm'), good = f.kind.value === 'good';
  const h = existing && !isGood(existing) ? existing : null, g = existing && isGood(existing) ? existing : null;
  $('.only-quit', f).hidden = good;
  $('.only-good', f).hidden = !good;
  f.startedAt.required = false;
  $('#habitTitle').textContent = existing ? (good ? t('Tend this plant') : t('Tend this tree')) : good ? t('Grow a good habit') : t('Plant a new tree');
  $('#habitSubmit').textContent = existing ? t('Save') : t('Plant');
  $('#nameLabel').textContent = good ? t('What do you want to do more often?') : t('What are you letting go of?');
  f.name.placeholder = good ? t('e.g. Reading') : t('e.g. Eating sweets');
  $('#reasonLabel').textContent = good ? t('Why it matters to me') : t("Why I'm quitting");
  f.name.value = existing ? existing.name : presetName;
  f.reason.value = existing?.reason || '';
  const taken = new Set(allItems().map((x) => x.name.toLowerCase()));
  $('#suggestChips').innerHTML = existing ? '' : (good ? GOOD_SUGGESTIONS : SUGGESTIONS).filter((s) => !taken.has(s.toLowerCase()))
    .map((s) => `<button type="button" data-fill="${esc(s)}">${esc(s)}</button>`).join('');
  if (good) {
    const plant = g ? g.plant : Object.keys(PLANTS)[state.good.length % 3];
    $('#plantChoices').innerHTML = Object.keys(PLANTS).map((k) => `<label class="plant-opt"><input type="radio" name="plant" value="${k}" ${k === plant ? 'checked' : ''}>
      <span class="pa">${plantSample(k)}</span><b>${esc(t(PLANTS[k].name))}</b></label>`).join('');
    f.per.value = g ? g.per : 'day';
    f.times.value = g && g.per === 'week' ? g.times : 3;
    $('.times-wrap', f).hidden = f.per.value !== 'week';
    const hours = Array.from({ length: 18 }, (_, i) => i + 6);
    $('#remindAt').innerHTML = `<option value="">${t('No reminder')}</option>` + hours.map((x) => `<option value="${x}">${t('every day at {h}:00', { h: x })}</option>`).join('');
    f.remindAt.value = g && g.remindAt !== null && g.remindAt !== undefined ? String(g.remindAt) : '';
    const n = state.settings && state.settings.ntfy;
    $('#remindHint').textContent = n && n.enabled && n.topic ? t('Only if it is not done yet that day.') : t('Reminders come to your phone once ntfy is set up under ⚙ Settings.');
  } else {
    f.startedAt.value = toLocalInput(h ? h.startedAt : new Date());
    f.startedAt.max = toLocalInput(new Date());
    $('#startLabel').textContent = h ? t('Tracking since') : t('Last time it happened');
    f.startedAt.closest('label').querySelector('small').textContent = h
      ? t('When you started tracking. Slips are kept separately.') : t('Leave as now to start fresh.');
    f.costPerDay.value = h?.costPerDay || '';
    f.minutesPerDay.value = h?.minutesPerDay || '';
    const free = ['moss', 'pine', 'maple', 'blossom', 'ginkgo'];
    buildPalette(h ? h.palette : free[state.habits.length % free.length]);
    f.askWhat.checked = !!h?.askWhat;
    whatDraft = [...(h?.what || [])];
    $('#whatInput').value = '';
    paintWhatEdit();
  }
}
$$('#kindPick input').forEach((i) => i.onchange = () => fillHabitForm(null, $('#habitForm').name.value));
$('#habitForm').per.onchange = (e) => { $('.times-wrap', $('#habitForm')).hidden = e.target.value !== 'week'; };

$('#habitForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, good = f.kind.value === 'good';
  const before = new Set(allItems().map((x) => x.id));
  try {
    let s;
    if (good) {
      const body = { name: f.name.value, plant: f.plant.value, per: f.per.value, times: f.times.value, remindAt: f.remindAt.value === '' ? null : Number(f.remindAt.value), reason: f.reason.value, frame: f.frame.value };
      s = editId ? await api('good/' + editId, { method: 'PUT', body }) : await api('good', { method: 'POST', body });
    } else {
      const body = {
        name: f.name.value,
        startedAt: new Date(f.startedAt.value || Date.now()).toISOString(),
        palette: f.palette.value,
        frame: f.frame.value,
        costPerDay: f.costPerDay.value || 0,
        minutesPerDay: f.minutesPerDay.value || 0,
        reason: f.reason.value,
        askWhat: f.askWhat.checked,
        what: (whatAdd(whatDraft, $('#whatInput').value), whatDraft),
      };
      s = editId ? await api('habits/' + editId, { method: 'PUT', body }) : await api('habits', { method: 'POST', body });
    }
    $('#habitDlg').close();
    // a new tree or plant goes straight onto the workbench
    const fresh = [...(s.habits || []), ...(s.good || [])].find((x) => !before.has(x.id));
    if (fresh) { selId = fresh.id; LS.set('selTree', fresh.id); }
    setState(s);
    if (fresh) go('trees');
  } catch (err) { alertSoft(err.message); }
});

// ---------- relapse ----------
let relapseEdit = null;
function openRelapse(id, rid = null) {
  relapseId = id;
  const h = state.habits.find((x) => x.id === id), r = rid && h ? h.relapses.find((x) => x.id === rid) : null;
  relapseEdit = r ? r.id : null;
  const f = $('#relapseForm');
  f.reset();
  f.at.value = toLocalInput(r ? new Date(r.at) : new Date());
  f.at.max = toLocalInput(new Date());
  f.at.disabled = !!r;
  $('#relapseTitle').textContent = r ? t('Edit this slip') : t('It happened.');
  $('#relapseLead').hidden = !!r;
  $('#relapseSubmit').textContent = r ? t('Save') : t('Plant a new seed');
  $('#relapseSubmit').className = r ? 'primary' : 'danger';
  const tags = new Set(r?.tags || []);
  $('#triggerChips').innerHTML = TRIGGERS.map((x) => `<button type="button" class="chip ${tags.has(x.id) ? 'on' : ''}" data-trigger="${x.id}" aria-pressed="${tags.has(x.id)}">${esc(t(x.label))}</button>`).join('');
  $$('#triggerChips [data-trigger]').forEach((b) => b.onclick = () => { const on = b.classList.toggle('on'); b.setAttribute('aria-pressed', on); });
  const ask = !!h && (h.askWhat || !!(r && r.what && r.what.length));
  $('#whatPick').hidden = !ask;
  $('#whatNew').value = '';
  $('#whatChips').innerHTML = '';
  if (ask) {
    const list = [...(h.what || [])];
    for (const w of r?.what || []) whatAdd(list, w);
    const on = new Set((r?.what || []).map(whatKey));
    list.forEach((w) => whatChip(w, on.has(whatKey(w))));
  }
  f.note.value = r?.note || '';
  $('#relapseDlg').showModal();
}
function whatChip(w, on) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip' + (on ? ' on' : '');
  b.dataset.what = w;
  b.textContent = w;
  b.setAttribute('aria-pressed', on);
  b.onclick = () => { const v = b.classList.toggle('on'); b.setAttribute('aria-pressed', v); };
  $('#whatChips').appendChild(b);
}
function whatNew() {
  const i = $('#whatNew'), w = whatClean(i.value);
  if (!w) return;
  const known = $$('#whatChips [data-what]').find((b) => whatKey(b.dataset.what) === whatKey(w));
  if (known) { known.classList.add('on'); known.setAttribute('aria-pressed', true); } else whatChip(w, true);
  i.value = '';
}
$('#whatNewBtn').onclick = () => { whatNew(); $('#whatNew').focus(); };
$('#whatNew').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); whatNew(); } });
const whatPicked = () => { whatNew(); return $$('#whatChips .on').map((b) => b.dataset.what).slice(0, 8); };

$('#relapseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    const what = $('#whatPick').hidden ? undefined : whatPicked();
    if (relapseEdit) {
      const s = await api(`habits/${relapseId}/relapses/${relapseEdit}`, { method: 'PUT', body: { note: f.note.value, tags: $$('#triggerChips .on').map((b) => b.dataset.trigger), ...(what ? { what } : {}) } });
      relapseEdit = null;
      $('#relapseDlg').close();
      setState(s);
      return;
    }
    const at = new Date(f.at.value || Date.now()).getTime(), hOld = state.habits.find((x) => x.id === relapseId);
    const ended = hOld ? Math.max(0, at - currentStart(hOld)) : 0;
    const s = await api(`habits/${relapseId}/relapses`, { method: 'POST', body: { at: new Date(f.at.value).toISOString(), note: f.note.value, tags: $$('#triggerChips .on').map((b) => b.dataset.trigger), ...(what && what.length ? { what } : {}) } });
    const pressedId = relapseId, tags = $$('#triggerChips .on').map((b) => b.dataset.trigger);
    const reflect = state.settings.reflect !== false;
    if (ended >= DAY && hOld && !reflect) setTimeout(() => toast({
      art: `<div class="toast-pressed">${renderBonsai(hOld.id, stageInfo(ended).index, hOld.palette, { backdrop: false })}</div>`,
      title: t('Pressed and kept'), text: t('{time} of “{name}” now rest in your herbarium. Your new seed is already in the pot.', { time: human(ended), name: hOld.name }),
      action: [t('Open herbarium'), () => openHerbarium(pressedId)],
    }), 1900);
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
    if (reflect) setTimeout(() => openReflect(pressedId, { tags, at, ended }), 250);
  } catch (err) { alertSoft(err.message); }
});

// ---------- a short look back after a slip: what was going on, what would have helped? ----------
let reflectId = null;
function openReflect(id, { tags = [], at = Date.now(), ended = 0 } = {}) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  reflectId = id;
  $('#reflectFor').textContent = h.name;
  const pr = $('#reflectPressed');
  pr.hidden = ended < DAY;
  if (ended >= DAY) {
    pr.innerHTML = `❧ ${esc(t('{time} of “{name}” now rest in your herbarium.', { time: human(ended), name: h.name }))} <button type="button" class="link" id="reflectHerb">${t('Open herbarium')}</button>`;
    $('#reflectHerb').onclick = () => { $('#reflectDlg').close(); openHerbarium(id); };
  }
  const f = $('#reflectForm');
  const known = tags.filter((k) => IF_IDEAS[k]);
  f.if.value = known.length ? t(IF_IDEAS[known[0]]) : '';
  f.then.value = '';
  const ifs = [...new Set([...known.map((k) => t(IF_IDEAS[k])), t('it gets to {hour}:00', { hour: new Date(at).getHours() }), ...Object.values(IF_IDEAS).map((x) => t(x))])].slice(0, 7);
  const thens = [...new Set([...contactIdea(), ...[...known.map((k) => THEN_FOR[k]), ...THEN_IDEAS].map((x) => t(x))])].slice(0, 8);
  $('#reflectIfs').innerHTML = ifs.map((x) => `<button type="button" class="chip" data-fill="if">${esc(x)}</button>`).join('');
  $('#reflectThens').innerHTML = thens.map((x) => `<button type="button" class="chip" data-fill="then">${esc(x)}</button>`).join('');
  $('#reflectRoom').hidden = (h.plans || []).length < 3;
  reflectPreview();
  $('#reflectDlg').showModal();
}
function reflectPreview() {
  const f = $('#reflectForm');
  const p = { if: f.if.value.trim(), then: f.then.value.trim() || '…' };
  $('#reflectPreview').innerHTML = `<span>${t('Your plan')}</span>${planHTML(p)}`;
}
$('#reflectForm').addEventListener('input', reflectPreview);
$('#reflectDlg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-fill]');
  if (!b) return;
  const f = $('#reflectForm'), input = f[b.dataset.fill];
  input.value = b.textContent;
  reflectPreview();
  if (b.dataset.fill === 'if' && !f.then.value.trim()) f.then.focus();
});
$('#reflectForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, h = state.habits.find((x) => x.id === reflectId);
  if (!h) return;
  if (!f.then.value.trim()) { toast({ title: t('Almost there'), text: t('Each plan needs a “then” – what will you do?') }); f.then.focus(); return; }
  try {
    setState(await api(`habits/${h.id}/plans`, { method: 'PUT', body: { plans: [{ if: f.if.value, then: f.then.value }, ...(h.plans || [])].slice(0, 3) } }));
    $('#reflectDlg').close();
    toast({ title: t('Your plan is ready'), text: t('Next time it shows up in the SOS screen – and before times that are often hard.') });
  } catch (err) { toast({ title: t('Could not save'), text: err.message }); }
};
$('#reflectOff').onclick = async () => {
  try {
    setState(await api('settings', { method: 'PUT', body: { reflect: false } }));
    $('#reflectDlg').close();
    toast({ title: t('All right'), text: t('No more questions after slips. You can switch the look back on again in the settings.') });
  } catch (err) { toast({ title: t('Could not save'), text: err.message }); }
};

// ---------- SOS: ride out a craving ----------
// Cravings rise and fall like a wave, usually within minutes. Breathe with the tree: 4 in, 4 hold, 6 out.
const SOS_MIN = 10;
const BREATH = [['Breathe in', 4], ['Hold', 4], ['Breathe out', 6]];
let sos = null;
const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function openSOS(id) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  const now = Date.now(), ms = now - currentStart(h), info = stageInfo(ms);
  $('#sosHabit').textContent = h.name;
  $('#sosArt').innerHTML = renderBonsai(h.id, info.index, h.palette, { backdrop: false, zoom: true, style: h.style });
  const why = [];
  if (h.reason) why.push(`<p class="sos-reason">${esc(quote(h.reason))}</p>`);
  if ((h.plans || []).length) why.push(`<div class="sos-plan"><span>${t('Your plan')}</span>${h.plans.map((p) => `<p>${planHTML(p)}</p>`).join('')}</div>`);
  contactButtons($('#sosContact'));
  why.push(`<p>${esc(t('Your streak: {time} · stage {n}', { time: human(ms), n: info.index }))}${info.next ? '<br>' + esc(t('“{stage}” in {time}', { stage: t(info.next.name), time: human(info.remaining) })) : ''}</p>`);
  if (h.costPerDay) why.push(`<p>${esc(t('Kept so far: {money}', { money: money((h.costPerDay * ms) / DAY) }))}</p>`);
  $('#sosWhy').innerHTML = why.join('');
  sos = { id, started: now, phase: -1 };
  $('#sosDlg').classList.remove('passed');
  $('#sosRing').classList.remove('big');
  $('#sosDlg').showModal();
  sosTick();
  sos.timer = setInterval(sosTick, 200);
}
function sosTick() {
  if (!sos) return;
  const el = Date.now() - sos.started, cycle = BREATH.reduce((a, b) => a + b[1], 0) * 1000;
  let rest = el % cycle, i = 0;
  while (rest >= BREATH[i][1] * 1000) { rest -= BREATH[i][1] * 1000; i++; }
  if (i !== sos.phase) {
    sos.phase = i;
    const ring = $('#sosRing');
    ring.style.transitionDuration = BREATH[i][1] + 's';
    ring.classList.toggle('big', i < 2); // in: grows, hold: stays, out: shrinks
  }
  $('#sosBreath b').textContent = t(BREATH[i][0]);
  $('#sosBreath span').textContent = String(Math.ceil(BREATH[i][1] - rest / 1000));
  const left = Math.max(0, SOS_MIN * 60000 - el);
  $('#sosBar').style.width = `${(100 * Math.min(1, el / (SOS_MIN * 60000))).toFixed(1)}%`;
  $('#sosLeft').textContent = left ? t('{time} to go – a craving usually fades within minutes.', { time: clock(left) }) : t('Ten minutes – you rode it out.');
  $('#sosDlg').classList.toggle('passed', !left);
}
$('#sosDlg').addEventListener('close', () => { if (sos) clearInterval(sos.timer); sos = null; });
$('#sosDone').onclick = async () => {
  if (!sos) return;
  const id = sos.id, minutes = Math.round((Date.now() - sos.started) / 60000);
  $('#sosDlg').close();
  try {
    const s = await api(`habits/${id}/urges`, { method: 'POST', body: { minutes } });
    setState(s);
    const h = s.habits.find((x) => x.id === id), n = ((h && h.urges) || []).length;
    if (selected()?.id === id && view === 'trees') water();
    toast({ title: t('Storm weathered'), text: n > 1 ? t('That makes {n} cravings you rode out.', { n }) : t('The first craving you rode out. The next one gets a little easier.'), small: true });
  } catch (err) { alertSoft(err.message); }
};
$('#sosSlip').onclick = () => { const id = sos && sos.id; $('#sosDlg').close(); if (id) openRelapse(id); };

// ---------- herbarium: every streak that ended, pressed and kept ----------
let herbFilter = 'all';
function specimens(now = Date.now()) {
  const out = [];
  for (const h of state.habits) streaksOf(h, now).slice(0, -1).forEach((s, i) => out.push({ h, i, start: s.start, end: s.end, dur: s.dur, stage: stageInfo(s.dur).index }));
  return out.sort((a, b) => b.end - a.end);
}
function openHerbarium(filter = 'all') {
  herbFilter = filter;
  renderHerbarium();
  if (!$('#herbDlg').open) $('#herbDlg').showModal();
}
function renderHerbarium() {
  const all = specimens(), trees = state.habits.filter((h) => all.some((s) => s.h === h && s.dur >= DAY));
  if (herbFilter !== 'all' && !trees.some((h) => h.id === herbFilter)) herbFilter = 'all';
  const list = all.filter((s) => herbFilter === 'all' || s.h.id === herbFilter);
  const big = list.filter((s) => s.dur >= DAY), small = list.length - big.length;
  const df = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
  const tilt = (s) => ((s.h.id.charCodeAt(0) + s.h.id.charCodeAt(s.h.id.length - 1) + s.i * 5) % 7) - 3;
  $('#herbBody').innerHTML = `
    ${trees.length > 1 ? `<div class="ins-filter">${[['all', t('All trees')], ...trees.map((h) => [h.id, h.name])]
      .map(([id, name]) => `<button class="chip ${herbFilter === id ? 'on' : ''}" data-hf="${esc(id)}">${esc(name)}</button>`).join('')}</div>` : ''}
    ${big.length ? `<div class="herb-grid">${big.map((s) => `<figure class="specimen" style="--tilt:${(tilt(s) * 0.7).toFixed(1)}deg">
        <div class="sp-art">${renderBonsai(s.h.id, s.stage, s.h.palette, { backdrop: false, zoom: true, season: seasonOf(new Date(s.end)) })}</div>
        <figcaption><b>${esc(s.h.name)}</b><span>${esc(human(s.dur))} · ${esc(t('stage {n}', { n: s.stage }))}</span>
          <small>${esc(df.format(new Date(s.start)))} – ${esc(df.format(new Date(s.end)))}</small></figcaption>
      </figure>`).join('')}</div>`
    : `<p class="herb-empty">${t('Still empty. When a streak of a day or more ends, its tree is pressed and kept here – so nothing you grew is lost.')}</p>`}
    ${small ? `<p class="muted small herb-more">${tn(small, '+ {n} shorter streak under a day', '+ {n} shorter streaks under a day')}</p>` : ''}`;
  $$('[data-hf]', $('#herbBody')).forEach((b) => b.onclick = () => { herbFilter = b.dataset.hf; renderHerbarium(); });
}

// ---------- detail ----------
function openDetail(id) {
  detailId = id;
  const gd = state.good.find((x) => x.id === id);
  if (gd) { openGoodDetail(gd); return; }
  const h = state.habits.find((x) => x.id === id);
  if (!h) { $('#detailDlg').close(); return; }
  const now = Date.now();
  const all = streaksOf(h, now).map((s) => s.dur);
  const best = Math.max(...all);
  const max = best || 1;
  const recent = all.slice(-40);
  const log = [...h.relapses].reverse();
  const whatN = new Map();
  for (const r of h.relapses) for (const w of r.what || []) { const k = w.toLocaleLowerCase(), v = whatN.get(k) || [w, 0]; v[1]++; whatN.set(k, v); }
  const whatTop = [...whatN.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const bestStage = stageInfo(best).index;
  const risk = riskOf(h, now);
  const wasOpen = $('#detailDlg').open;
  const pathScroll = $('#dPath')?.scrollLeft;

  $('#detail').innerHTML = `
    <div class="detail-head">
      <div><h2>${esc(h.name)}</h2>${h.reason ? `<p class="reason">${esc(quote(h.reason))}</p>` : ''}</div>
      <button class="close" data-close aria-label="${t('Close')}">×</button>
    </div>
    <div class="detail-grid">
      <div>
        <div class="detail-tree" id="detailTree"></div>
        <div class="detail-stage"><b id="dStage"></b><span id="dNext"></span></div>
      </div>
      <div>
        <div class="stats">
          <div class="stat"><b id="dCur"></b><span>${t('Current streak')}</span></div>
          <div class="stat"><b id="dBest"></b><span>${t('Best streak')}</span></div>
          <div class="stat"><b>${h.relapses.length}</b><span>${t('Slips')}</span></div>
          <div class="stat"><b>${human(all.reduce((a, b) => a + b, 0) / all.length)}</b><span>${t('Average streak')}</span></div>
          ${h.costPerDay ? `<div class="stat"><b id="dMoney"></b><span>${t('Kept this streak')}</span></div>` : ''}
          ${h.minutesPerDay ? `<div class="stat"><b id="dTime"></b><span>${t('Time reclaimed')}</span></div>` : ''}
          ${(h.urges || []).length ? `<div class="stat"><b>${h.urges.length}</b><span>${t('Cravings ridden out')}</span></div>` : ''}
        </div>
        <div class="section-title section-row">${t('Streaks')}${all.length > 1 ? `<button class="link" id="dHerb">❧ ${t('In the herbarium')}</button>` : ''}</div>
        <div class="streaks" title="${t('Each bar is one streak, the green one is now')}">
          ${recent.map((s, i) => `<i class="${i === recent.length - 1 ? 'cur' : ''}" style="height:${Math.max(4, (s / max) * 100).toFixed(1)}%"></i>`).join('')}
        </div>
        <div class="section-title section-row">${t('If-then plan')}<button class="link" id="dPlan">${(h.plans || []).length ? t('Edit plan') : t('+ Make a plan')}</button></div>
        ${risk ? `<p class="risk-line">⏳ ${esc(riskText(risk))}</p>` : ''}
        ${(h.plans || []).length ? `<ul class="plans">${h.plans.map((p) => `<li>${planHTML(p)}</li>`).join('')}</ul>`
          : `<p class="muted small plan-empty">${t('Decide now what you will do when it gets hard – for example: if I get stressed in the evening, then I go outside for ten minutes.')}</p>`}
        <div class="section-title">${t('Slips')}</div>
        ${whatTop.length ? `<p class="what-sum">${t('Most often')}: ${whatTop.map(([w, n], i) => `${i ? '' : '<b>'}${esc(w)}${i ? '' : '</b>'} <span>${n}×</span>`).join(' · ')}
          <button class="link" id="dWhatIns">${t('Year overview')} →</button></p>` : ''}
        ${log.length ? `<ul class="log">${log.map((r) => `<li><div><div class="when">${dateFmt.format(new Date(r.at))}</div>${r.what && r.what.length ? `<div class="log-what">${r.what.map((w) => `<span>${esc(w)}</span>`).join('')}</div>` : ''}${r.tags && r.tags.length ? `<div class="log-tags">${r.tags.map((tag) => `<span>${esc(t((TRIGGERS.find((x) => x.id === tag) || { label: tag }).label))}</span>`).join('')}</div>` : ''}${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}</div>
          <div class="log-acts"><button data-edit-relapse="${r.id}" title="${t('Edit this slip')}" aria-label="${t('Edit this slip')}">✎</button><button data-del-relapse="${r.id}" title="${t('Remove this entry')}" aria-label="${t('Remove')}">×</button></div></li>`).join('')}</ul>`
          : `<p class="muted">${t('None yet. Tracking since {date}.', { date: dateFmt.format(new Date(h.startedAt)) })}</p>`}
      </div>
    </div>
    <div class="section-title">${t('Growth path · best ever: stage {n}', { n: bestStage })}</div>
    <div class="path" id="dPath"></div>
    <div class="buttons" style="justify-content:space-between">
      <div><button class="link" id="dDelete">${t('Remove tree')}</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="dEdit">${t('Edit')}</button><button id="dShape">${t('✎ Shape')}</button><button id="dCare">${t('✂ Care')}</button><button id="dSOS">≋ ${t('SOS')}</button><button class="danger" id="dRelapse">${t('I slipped')}</button></div>
    </div>`;

  $('#dEdit').onclick = () => openHabitForm(id);
  $('#dRelapse').onclick = () => openRelapse(id);
  $('#dSOS').onclick = () => { $('#detailDlg').close(); openSOS(id); };
  $('#dPlan').onclick = () => openPlan(id);
  if ($('#dHerb')) $('#dHerb').onclick = () => openHerbarium(id);
  $('#dCare').onclick = () => { $('#detailDlg').close(); openCareFor(id); };
  $('#dShape').onclick = () => { $('#detailDlg').close(); Studio.openStudio(h); };
  $('#dDelete').onclick = async () => {
    if (!confirm(t('Remove “{name}” and its whole history? Achievements you earned stay.', { name: h.name }))) return;
    const s = await api('habits/' + id, { method: 'DELETE' });
    $('#detailDlg').close();
    setState(s);
  };
  $$('[data-edit-relapse]', $('#detail')).forEach((b) => b.onclick = () => openRelapse(id, b.dataset.editRelapse));
  $('#dWhatIns')?.addEventListener('click', () => { insightFilter = id; LS.set('insightFilter', id); $('#detailDlg').close(); go('insights'); });
  $$('[data-del-relapse]', $('#detail')).forEach((b) => b.onclick = async () => {
    if (!confirm(t('Remove this slip from the history?'))) return;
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

let goodCal = null; // month shown in a plant's story
function openGoodDetail(g) {
  const s = gStats(g), wasOpen = $('#detailDlg').open;
  if (!wasOpen || !goodCal || goodCal.id !== g.id) { const d = new Date(); goodCal = { id: g.id, y: d.getFullYear(), m: d.getMonth() }; }
  const since = dayFmt.format(new Date(g.createdAt || Date.now()));
  $('#detail').innerHTML = `
    <div class="detail-head">
      <div><h2>${esc(g.name)}</h2><p class="reason">${esc(goodGoal(g))}${g.reason ? ' · ' + esc(quote(g.reason)) : ''}</p></div>
      <button class="close" data-close aria-label="${t('Close')}">×</button>
    </div>
    <div class="detail-grid">
      <div>
        <div class="detail-tree">${plantArt(g, { title: g.name })}</div>
        <div class="detail-stage"><b>${t('Stage {n} of {max} · {stage}', { n: s.grow.index, max: MAX_GROW, stage: t(s.grow.name) })}</b>
          <span>${s.grow.next ? tn(s.grow.remaining, '“{stage}” after {n} more check', '“{stage}” after {n} more checks', { stage: t(s.grow.next.name) }) : t('Fully grown')}</span></div>
      </div>
      <div>
        <div class="stats">
          <div class="stat"><b>${s.streak}</b><span>${s.unit === 'week' ? t('Weeks in a row') : t('Days in a row')}</span></div>
          <div class="stat"><b>${s.best}</b><span>${t('Best streak')}</span></div>
          <div class="stat"><b>${s.total}</b><span>${t('Checks')}</span></div>
          <div class="stat"><b>${esc(since)}</b><span>${t('Growing since')}</span></div>
        </div>
        <div class="section-title">${t('Calendar')}</div>
        <div id="gCal"></div>
      </div>
    </div>
    <div class="section-title">${t('Growth path')}</div>
    <div class="path" id="dPath">${GROW.map((st, i) => `<div class="st ${i < s.grow.index ? 'past' : i === s.grow.index ? 'cur' : 'future'}" title="${esc(t(st.name))}">
      ${renderPlant(g.id, g.plant, i, { backdrop: false, zoom: true })}
      <span class="st-n">${i}</span><span class="st-name">${esc(t(st.name))}</span><span class="st-at">${i ? tn(st.at, '{n} check', '{n} checks') : t('start|path')}</span></div>`).join('')}</div>
    ${quickHTML(g)}
    <div class="buttons" style="justify-content:space-between">
      <div><button class="link" id="dDelete">${t('Remove plant')}</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="dEdit">${t('Edit')}</button>
        <button class="${s.doneToday ? '' : 'primary'}" id="dCheck">${s.doneToday ? t('✓ Done today – undo') : t('💧 Done today')}</button></div>
    </div>`;
  const drawCal = () => {
    $('#gCal').innerHTML = Cal.monthHTML(state, Cal.buildIndex(state), { y: goodCal.y, m: goodCal.m, filter: g.id, compact: true });
    $$('#gCal [data-month]').forEach((b) => b.onclick = () => { const d = new Date(goodCal.y, goodCal.m + Number(b.dataset.month), 1); goodCal.y = d.getFullYear(); goodCal.m = d.getMonth(); drawCal(); });
  };
  drawCal();
  $('#dEdit').onclick = () => openHabitForm(g.id);
  $('#dCheck').onclick = () => checkGood(g, dayKey(), !s.doneToday);
  quickWire(g);
  $('#dDelete').onclick = async () => {
    if (!confirm(t('Remove “{name}” and its whole history? Achievements you earned stay.', { name: g.name }))) return;
    const st = await api('good/' + g.id, { method: 'DELETE' });
    $('#detailDlg').close();
    setState(st);
  };
  if (!wasOpen) $('#detailDlg').showModal();
  const p = $('#dPath'), cur = p.querySelector('.cur');
  if (cur) p.scrollLeft = cur.offsetLeft - p.clientWidth / 2 + cur.offsetWidth / 2;
}

// ---------- shortcuts and NFC stickers: a secret link that checks a plant off ----------
function quickUrl(token) {
  const base = String((state.settings.ntfy && state.settings.ntfy.appUrl) || location.origin).replace(/#.*$/, '').replace(/\/+$/, '');
  return `${base}/q/${token}`;
}
function quickHTML(g) {
  const head = `<div class="section-title section-row">${t('Shortcut and NFC sticker')}${g.quick
    ? `<span class="q-acts"><button class="link" id="qNew">${t('New link')}</button><button class="link" id="qDel">${t('Remove link')}</button></span>` : ''}</div>`;
  if (!g.quick) {
    return head + `<p class="muted small quick-intro">${esc(t('Check “{name}” off without opening the app – with Siri, a shortcut on your home screen or an NFC sticker right where it happens.', { name: g.name }))}
      <button class="link" id="qMake">${t('Create a link')}</button></p>`;
  }
  return head + `<div class="quick-row"><input id="qUrl" readonly value="${esc(quickUrl(g.quick))}" aria-label="${t('Link')}"><button id="qCopy">${t('Copy')}</button></div>
    <details class="quick-how"><summary>${t('How to set it up')}</summary>
      <p><b>${t('iPhone – Siri, home screen, NFC:')}</b> ${esc(t('In the Shortcuts app, make a new shortcut with the action “Get Contents of URL”, paste the link and set the method to POST. Name it, for example, “{name} done” – then “Hey Siri, {name} done” checks it off. For a sticker: Shortcuts → Automation → NFC.', { name: g.name }))}</p>
      <p><b>${t('Android – NFC sticker:')}</b> ${esc(t('Write the link onto an NFC sticker, for example with the free app NFC Tools (Write → Add a record → URL). Hold your phone to the sticker: the link opens and checks the plant off.'))}</p>
      <p><b>${t('Home Assistant and others:')}</b> ${esc(t('Send a POST request to the link; the answer is one line of text.'))}</p>
      <p class="muted">${esc(t('The link works without your password: whoever has it can check off this plant – nothing else. It works wherever your phone can reach your server, at home or via VPN.'))}</p>
    </details>`;
}
function quickWire(g) {
  const redraw = (s) => { setState(s); const fresh = state.good.find((x) => x.id === g.id); if (fresh) openGoodDetail(fresh); };
  const make = async () => { try { redraw(await api(`good/${g.id}/quick`, { method: 'POST' })); } catch (err) { toast({ title: t('Could not save'), text: err.message }); } };
  if ($('#qMake')) $('#qMake').onclick = make;
  if ($('#qNew')) $('#qNew').onclick = (e) => {
    if (!e.target.classList.contains('sure')) { e.target.classList.add('sure'); e.target.textContent = t('The old link stops working – sure?'); return; }
    make().then(() => toast({ title: t('New link'), text: t('Put the new link into your shortcut or onto your sticker.') }));
  };
  if ($('#qDel')) $('#qDel').onclick = async (e) => {
    if (!e.target.classList.contains('sure')) { e.target.classList.add('sure'); e.target.textContent = t('Really remove?'); return; }
    try { redraw(await api(`good/${g.id}/quick`, { method: 'DELETE' })); } catch (err) { toast({ title: t('Could not save'), text: err.message }); }
  };
  if ($('#qCopy')) $('#qCopy').onclick = async () => {
    const input = $('#qUrl');
    let ok = false;
    try { await navigator.clipboard.writeText(input.value); ok = true; } catch { /* not over plain http */ }
    if (!ok) { input.focus(); input.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } }
    toast(ok ? { title: t('Copied'), text: t('The link is on your clipboard.') } : { title: t('Copy by hand'), text: t('The link is selected – copy it with your device’s copy command.') });
  };
}

// ---------- calendar view ----------
const calView = { y: new Date().getFullYear(), m: new Date().getMonth(), filter: LS.get('calFilter', 'all'), sel: dayKey() };
function showCalendar() {
  const el = $('#calendar');
  const idx = Cal.buildIndex(state), items = allItems();
  if (calView.filter !== 'all' && !findAny(calView.filter)) calView.filter = 'all';
  const chips = items.length > 1 ? `<div class="ins-filter" role="tablist">${[['all', t('Everything')], ...items.map((h) => [h.id, h.name])]
    .map(([id, name]) => `<button class="chip ${calView.filter === id ? 'on' : ''}" data-cf="${esc(id)}">${esc(name)}</button>`).join('')}</div>` : '';
  el.innerHTML = `<div class="ach-head"><div><h2>${t('Calendar')}</h2><p class="muted">${t('Every day of your garden at a glance. Tap a day for details.')}</p></div>
      <button class="pill" data-cal-today>${t('Today')}</button></div>
    ${chips}
    <div class="cal-wrap">${Cal.monthHTML(state, idx, { y: calView.y, m: calView.m, filter: calView.filter, sel: calView.sel })}
      <aside class="cal-day">${Cal.dayHTML(state, idx, calView.sel, { filter: calView.filter })}</aside></div>`;
  $$('[data-cf]', el).forEach((b) => b.onclick = () => { calView.filter = b.dataset.cf; LS.set('calFilter', calView.filter); showCalendar(); });
  $$('[data-month]', el).forEach((b) => b.onclick = () => { const d = new Date(calView.y, calView.m + Number(b.dataset.month), 1); calView.y = d.getFullYear(); calView.m = d.getMonth(); showCalendar(); });
  $$('.cal-grid [data-day]', el).forEach((b) => b.onclick = () => { calView.sel = b.dataset.day; showCalendar(); });
  $('[data-cal-today]', el).onclick = () => { const d = new Date(); calView.y = d.getFullYear(); calView.m = d.getMonth(); calView.sel = dayKey(); showCalendar(); };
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
  $('#dStage').textContent = t('Stage {n} of {max} · {stage}', { n: info.index, max: MAX_STAGE, stage: t(info.name) });
  $('#dNext').textContent = info.next ? t('{stage} in {time}', { stage: t(info.next.name), time: countdown(info.remaining) }) : t('Fully grown');
  $('#dCur').innerHTML = timerHTML(cur);
  $('#dBest').textContent = human(best);
  if ($('#dMoney')) $('#dMoney').textContent = money(h.costPerDay * cur / DAY);
  if ($('#dTime')) $('#dTime').textContent = human(h.minutesPerDay * cur / DAY * 60000);
  const p = $('#dPath');
  if (p.dataset.key !== key) {
    const bestIdx = stageInfo(best).index;
    p.innerHTML = STAGES.map((st, i) => `<div class="st ${i < info.index ? 'past' : i === info.index ? 'cur' : 'future'} ${i > info.index && i <= bestIdx ? 'best' : ''}" title="${esc(t(st.name))}">
      ${renderBonsai(h.id, i, h.palette, { backdrop: false, zoom: true, style: h.style })}
      <span class="st-n">${i}</span><span class="st-name">${esc(t(st.name))}</span><span class="st-at">${shortAt(st.at)}</span>
    </div>`).join('');
    p.dataset.key = key;
  }
}

// ---------- misc wiring ----------
function alertSoft(msg) { if (msg !== 'locked') alert(msg); }

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-close],[data-suggest],[data-suggest-good],[data-fill]');
  if (!t) return;
  if (t.dataset.close !== undefined) t.closest('dialog').close();
  if (t.dataset.suggest) openHabitForm(null, t.dataset.suggest);
  if (t.dataset.suggestGood) openHabitForm(null, t.dataset.suggestGood, 'good');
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
    openFromHash();
  } catch { $('#loginError').textContent = t('That is not the password.'); }
});
// a heads-up on the phone links to …#sos=<tree>: open the SOS for that tree right away
function openFromHash() {
  const m = /^#sos=([\w-]{1,64})$/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (state.habits.some((h) => h.id === m[1])) { $$('dialog[open]').forEach((d) => d.close()); openSOS(m[1]); }
}
window.addEventListener('hashchange', openFromHash);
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
  safetyNote();
  f.lang.value = st.lang || 'auto';
  f.season.value = st.season || 'auto';
  f.skyLight.checked = (st.sky || {}).light !== false;
  const c = st.contact || {};
  f.cName.value = c.name || '';
  f.cPhone.value = c.phone || '';
  f.cVia.value = c.via === 'whatsapp' ? 'whatsapp' : 'sms';
  f.cText.value = c.text || '';
  f.cText.placeholder = t('Hey, this is a hard moment for me. Do you have a minute?');
  f.reflect.checked = st.reflect !== false;
  f.skyQ.value = '';
  $('#skyResults').innerHTML = '';
  skyCurrent();
  $('#soundGroup').hidden = !Sound.supported();
  f.soundOn.checked = soundWant;
  f.soundVol.value = LS.get('soundVol', 0.6);
  const now = seasonOf(new Date());
  $('#seasonNow').textContent = t({ winter: 'It is winter right now – snow on the leaf pads.', spring: 'It is spring right now – fresh buds.', summer: 'It is summer right now – lush green.', autumn: 'It is autumn right now – golden leaves.' }[now]);
  f.enabled.checked = !!n.enabled;
  f.url.value = n.url || 'https://ntfy.sh';
  f.topic.value = n.topic || '';
  f.token.value = '';
  $('#tokenState').innerHTML = n.tokenSet ? `${t('A token is saved. Leave empty to keep it')} · <button type="button" class="link" id="clearToken">${t('remove it')}</button>` : '';
  if ($('#clearToken')) $('#clearToken').onclick = () => { f.dataset.clearToken = '1'; $('#tokenState').textContent = t('The token will be removed when you save.'); };
  delete f.dataset.clearToken;
  f.appUrl.value = n.appUrl || location.origin;
  for (const k of ['care', 'stages', 'achievements', 'orders', 'weekly', 'risk', 'goals', 'discreet']) f[k].checked = n[k] !== false;
  f.quietFrom.value = n.quietFrom ?? 22;
  f.quietTo.value = n.quietTo ?? 8;
  $('#ntfyError').textContent = state.settings.notifyError ? t('Last problem: {msg}', { msg: state.settings.notifyError }) : '';
  $('#ntfyTestState').textContent = '';
  $('#backupError').textContent = '';
  f.querySelector('.ntfy-fields').classList.toggle('off', !f.enabled.checked);
  $('#settingsDlg').showModal();
  loadSnapshots();
}
function settingsBody() {
  const f = $('#settingsForm');
  return {
    lang: f.lang.value,
    season: f.season.value,
    sky: { light: f.skyLight.checked },
    contact: { name: f.cName.value, phone: f.cPhone.value, via: f.cVia.value, text: f.cText.value },
    reflect: f.reflect.checked,
    ntfy: {
      enabled: f.enabled.checked, url: f.url.value, topic: f.topic.value, appUrl: f.appUrl.value,
      ...(f.token.value ? { token: f.token.value } : {}), ...(f.dataset.clearToken ? { clearToken: true } : {}),
      care: f.care.checked, stages: f.stages.checked, achievements: f.achievements.checked, orders: f.orders.checked, weekly: f.weekly.checked, risk: f.risk.checked, goals: f.goals.checked, discreet: f.discreet.checked,
      quietFrom: +f.quietFrom.value, quietTo: +f.quietTo.value,
    },
  };
}
$('#settingsBtn').onclick = openSettings;

// ---------- the trusted person: one tap to call or write ----------
function contactLinks() {
  const c = (state.settings && state.settings.contact) || {};
  const tel = String(c.phone || '').replace(/[^\d+]/g, '');
  if (tel.replace(/\D/g, '').length < 3) return null;
  const msg = c.text || t('Hey, this is a hard moment for me. Do you have a minute?');
  const wa = tel.replace(/^\+/, '').replace(/^00/, '');
  return {
    name: c.name || '',
    call: `tel:${tel}`,
    write: c.via === 'whatsapp' ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : `sms:${tel}?&body=${encodeURIComponent(msg)}`,
    whatsapp: c.via === 'whatsapp',
  };
}
function contactButtons(el) {
  const c = contactLinks();
  el.hidden = !c;
  if (!c) { el.innerHTML = ''; return; }
  el.innerHTML = `<a class="sos-call" href="${esc(c.call)}">📞 ${esc(c.name ? t('Call {name}', { name: c.name }) : t('Call someone'))}</a>`
    + `<a class="sos-write" href="${esc(c.write)}"${c.whatsapp ? ' target="_blank" rel="noopener"' : ''}>💬 ${esc(c.name ? t('Write to {name}', { name: c.name }) : t('Send a message'))}</a>`;
}
// with a trusted person, "call them" becomes the first idea for a plan
const contactIdea = () => { const c = contactLinks(); return c && c.name ? [t('I call {name}', { name: c.name })] : []; };

// ---------- savings goals ----------
let goalEdit = null;
const day0 = (ts) => new Date(ts).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
function openGoals() {
  goalEdit = null;
  resetGoalForm();
  renderGoals();
  $('#goalsDlg').showModal();
}
$('#summaryGoals').onclick = openGoals;
function renderGoals(now = Date.now()) {
  const jar = jarOf(state, now), n = nextGoal(state, now);
  $('#jarArt').innerHTML = renderWishLantern(n ? n.p.share : 0);
  $('#jarBalance').textContent = money(jar.balance);
  $('#jarRate').textContent = jar.perDay > 0 ? t('+ {money} every day', { money: money(jar.perDay) })
    : t('Give a tree its “cost per day” and the jar starts to fill.');
  $('#goalCur').textContent = t('Amount ({cur})', { cur: currency });
  const open = (state.goals || []).filter((g) => !g.redeemedAt);
  $('#goalList').innerHTML = open.length ? open.map((g) => {
    const p = goalProgress(g, jar, now), pct = Math.floor(p.share * 100);
    const sub = p.reached ? `<b class="goal-ready">${t('Reached – treat yourself!')}</b>`
      : esc(t('{pct} % · {money} to go', { pct, money: money(p.left) })) + (p.eta ? ` · ${esc(t('around {date}', { date: day0(p.eta) }))}` : '');
    return `<li class="goal${p.reached ? ' reached' : ''}" data-id="${g.id}">
      <div class="goal-top"><b>${esc(g.name)}</b><span>${money(g.amount)}</span></div>
      <div class="goal-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(p.share * 100).toFixed(1)}%"></i></div>
      <div class="goal-sub"><span>${sub}</span>
        <span class="goal-acts">${p.reached ? `<button type="button" class="primary small" data-act="redeem">✓ ${t('Treated myself')}</button>` : ''}
          <button type="button" class="link" data-act="edit">${t('Edit')}</button><button type="button" class="link" data-act="del">${t('Delete')}</button></span></div>
    </li>`;
  }).join('') : `<li class="goal-empty muted">${t('No goal yet. What would you like to treat yourself to with the money you keep?')}</li>`;
  const done = (state.goals || []).filter((g) => g.redeemedAt).sort((a, b) => new Date(b.redeemedAt) - new Date(a.redeemedAt));
  $('#goalDone').hidden = !done.length;
  $('#goalDoneTitle').textContent = tn(done.length, 'Treated yourself once', 'Treated yourself {n} times');
  $('#goalDoneList').innerHTML = done.map((g) => `<li data-id="${g.id}"><span>✓ <b>${esc(g.name)}</b> · ${money(g.amount)}</span><span class="muted small">${day0(g.redeemedAt)} · <button type="button" class="link" data-act="undo">${t('undo')}</button></span></li>`).join('');
}
function resetGoalForm() {
  const f = $('#goalForm');
  f.reset();
  goalEdit = null;
  $('#goalSave').textContent = t('+ Add goal');
  $('#goalCancel').hidden = true;
}
$('#goalCancel').onclick = resetGoalForm;
$('#goalForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, body = { name: f.name.value, amount: Number(String(f.amount.value).replace(',', '.')) };
  try {
    setState(await api(goalEdit ? `goals/${goalEdit}` : 'goals', { method: goalEdit ? 'PUT' : 'POST', body }));
    resetGoalForm();
    renderGoals();
  } catch (err) { toast({ title: t('Could not save'), text: err.message }); }
};
$('#goalsDlg').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const id = b.closest('[data-id]').dataset.id, g = (state.goals || []).find((x) => x.id === id);
  if (!g) return;
  const act = b.dataset.act;
  if (act === 'edit') {
    const f = $('#goalForm');
    goalEdit = id;
    f.name.value = g.name;
    f.amount.value = g.amount;
    $('#goalSave').textContent = t('Save goal');
    $('#goalCancel').hidden = false;
    f.name.focus();
    return;
  }
  if (act === 'del' && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = t('Really delete?'); return; }
  try {
    if (act === 'del') setState(await api(`goals/${id}`, { method: 'DELETE' }));
    if (act === 'redeem' || act === 'undo') setState(await api(`goals/${id}`, { method: 'PUT', body: { redeemed: act === 'redeem' } }));
    if (act === 'redeem') toast({ art: `<div class="toast-wish">${renderWishLantern(1)}</div>`, title: t('Enjoy it!'), text: t('{money} for “{name}” come out of your jar. You earned it.', { money: money(g.amount), name: g.name }) });
    if (goalEdit === id) resetGoalForm();
    renderGoals();
  } catch (err) { toast({ title: t('Could not save'), text: err.message }); }
});
// a goal the jar covers now: celebrate once on this device
function celebrateGoals() {
  const seen = LS.get('goalsSeen');
  const reached = (state.goals || []).filter((g) => g.reachedAt && !g.redeemedAt).map((g) => g.id);
  if (!Array.isArray(seen)) { LS.set('goalsSeen', reached); return; } // a new device does not celebrate old news
  const fresh = reached.filter((id) => !seen.includes(id));
  if (!fresh.length) return;
  LS.set('goalsSeen', [...new Set([...seen, ...fresh])].slice(-200));
  const g = state.goals.find((x) => x.id === fresh[0]);
  toast({ art: `<div class="toast-wish">${renderWishLantern(1)}</div>`, title: t('Savings goal reached'),
    text: t('Your jar holds enough for “{name}”. Treat yourself!', { name: g.name }), action: [t('Savings goals'), openGoals] });
}

// ---------- sky and weather ----------
let wxAt = 0, wxBusy = false;
async function refreshWeather(force = false) {
  const p = state.settings && state.settings.sky && state.settings.sky.place;
  if (!p) return;
  if (wxBusy || (!force && Date.now() - wxAt < 15 * MIN)) return;
  wxBusy = true;
  wxAt = Date.now();
  try {
    const w = await api('weather');
    Garden.setSky({ weather: w && !w.error && w.code !== undefined ? w : null });
    if ($('#settingsDlg').open) skyCurrent(w);
  } catch { /* the garden keeps its usual sky */ }
  finally { wxBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWeather(); });
function skyCurrent(w = null) {
  const p = (state.settings.sky || {}).place, el = $('#skyCurrent');
  if (!p) { el.textContent = t('Off – search for your town to see real rain, snow and fog in the garden.'); return; }
  const info = Garden.skyInfo(), now = w && !w.error ? w : info && info.weather;
  const label = now ? ` – ${t(weatherLabel(now.code))}${now.temp !== null && now.temp !== undefined ? `, ${Math.round(now.temp)} °C` : ''}` : (w && w.error ? ` – ${t('no weather right now')}` : '');
  el.innerHTML = `${esc(t('Weather from {place}', { place: p.name }))}${esc(label)} · <button type="button" class="link" id="skyRemove">${t('remove')}</button>`;
  $('#skyRemove').onclick = () => setPlace(null);
}
async function setPlace(place) {
  try {
    setState(await api('settings', { method: 'PUT', body: { sky: { place } } }));
    $('#skyResults').innerHTML = '';
    $('#settingsForm').skyQ.value = '';
    skyCurrent();
    if (place) await refreshWeather(true); else Garden.setSky({ weather: null });
  } catch (err) { $('#skyCurrent').textContent = err.message; }
}
async function searchPlace() {
  const q = $('#settingsForm').skyQ.value.trim();
  if (q.length < 2) return;
  $('#skyResults').innerHTML = `<span class="muted small">${t('Searching…')}</span>`;
  try {
    const list = await api('geocode?q=' + encodeURIComponent(q));
    $('#skyResults').innerHTML = list.length
      ? list.map((x, i) => `<button type="button" class="chip" data-i="${i}">${esc(x.name)}${x.region ? ` <small>${esc(x.region)}</small>` : ''}</button>`).join('')
      : `<span class="muted small">${t('No town found – try another spelling.')}</span>`;
    $$('#skyResults [data-i]').forEach((b) => b.onclick = () => { const x = list[+b.dataset.i]; setPlace({ name: x.name, lat: x.lat, lon: x.lon }); });
  } catch (err) { $('#skyResults').innerHTML = `<span class="muted small">${esc(err.message)}</span>`; }
}
$('#skySearch').onclick = searchPlace;
$('#settingsForm').skyQ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); searchPlace(); } });
$('#settingsForm').skyLight.onchange = async (e) => {
  try { setState(await api('settings', { method: 'PUT', body: { sky: { light: e.target.checked } } })); } catch { /* saved with the form */ }
};
$('#settingsForm').enabled.onchange = (e) => $('#settingsForm .ntfy-fields').classList.toggle('off', !e.target.checked);
$('#randTopic').onclick = () => {
  const a = new Uint8Array(9); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
  $('#settingsForm').topic.value = 'habitree-' + [...a].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
};
$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = settingsBody();
  try { setState(await api('settings', { method: 'PUT', body })); $('#settingsDlg').close(); applyLang(body.lang); }
  catch (err) { $('#ntfyError').textContent = err.message; }
});

// ---------- backup ----------
const snapFmt = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' });
const contents = (s) => [tn(s.trees, '{n} tree', '{n} trees'), tn(s.slips, '{n} slip', '{n} slips'),
  s.plants ? tn(s.plants, '{n} plant', '{n} plants') : '', s.plants ? tn(s.checks || 0, '{n} check', '{n} checks') : '',
  tn(s.achievements, '{n} achievement', '{n} achievements')].filter(Boolean).join(' · ');
const REPLACE_NOTE = 'Your current garden will be replaced. A snapshot of it stays on your server, so you can go back.';

function download(href) {
  const a = document.createElement('a');
  a.href = href; a.download = '';
  document.body.appendChild(a); a.click(); a.remove();
}

async function loadSnapshots() {
  const list = $('#snapList');
  try {
    const { snapshots } = await api('backups');
    list.innerHTML = snapshots.length ? snapshots.map((x) => `<li><div><b>${esc(snapFmt.format(new Date(x.at)))}</b>
        <span>${esc(x.kind === 'restore' ? t('before a restore') : t('daily snapshot'))} · ${esc(contents(x))}</span></div>
        <button type="button" data-snap-dl="${esc(x.name)}" title="${t('Download')}" aria-label="${t('Download')}">⤓</button>
        <button type="button" data-snap="${esc(x.name)}" data-at="${esc(x.at)}">${t('Restore')}</button></li>`).join('')
      : `<li class="snap-empty">${t('No snapshots yet – the first one is made today.')}</li>`;
    list.querySelectorAll('[data-snap-dl]').forEach((b) => b.onclick = () => download('/api/backups/' + encodeURIComponent(b.dataset.snapDl)));
    list.querySelectorAll('[data-snap]').forEach((b) => b.onclick = async () => {
      if (!confirm(t('Go back to the snapshot from {date}?', { date: snapFmt.format(new Date(b.dataset.at)) }) + '\n\n' + t(REPLACE_NOTE))) return;
      try { afterRestore(await api(`backups/${encodeURIComponent(b.dataset.snap)}/restore`, { method: 'POST' })); }
      catch (err) { $('#backupError').textContent = err.message; }
    });
  } catch (err) { list.innerHTML = `<li class="snap-empty">${esc(err.message)}</li>`; }
}

// ---------- keeping the garden safe ----------
// This browser keeps a copy of the last garden it saw. If the server starts with a different, new garden –
// most often after an update of a container that had no folder of its own – the copy can bring it back.
const hasGarden = (s) => !!s && ((s.habits || []).length > 0 || (s.good || []).length > 0);
const copyContents = (d) => {
  const good = d.good || [], habits = d.habits || [];
  return { trees: habits.length, slips: habits.reduce((a, h) => a + (h.relapses || []).length, 0), plants: good.length,
    checks: good.reduce((a, g) => a + (g.checks || []).length, 0), achievements: Object.keys(d.achievements || {}).length };
};
let safetyTimer = null, rescueChecked = false;
function keepSafetyCopy() {
  if (!hasGarden(state) || !state.gardenId) return; // an empty garden never replaces a copy
  const old = LS.get('safety', null);
  if (old && old.gardenId !== state.gardenId && hasGarden(old.data)) return; // an earlier garden waits for an answer
  clearTimeout(safetyTimer);
  safetyTimer = setTimeout(async () => {
    try {
      const res = await fetch('/api/backup');
      if (!res.ok) return;
      const data = await res.json();
      LS.set('safety', { gardenId: state.gardenId, savedAt: new Date().toISOString(), data });
      safetyNote();
    } catch { /* storage full or offline: the server still has the garden */ }
  }, 2500);
}
function offerRescue() {
  if (rescueChecked || !state.gardenId) return;
  rescueChecked = true;
  const copy = LS.get('safety', null);
  if (!copy || !hasGarden(copy.data) || copy.gardenId === state.gardenId) return;
  const empty = !hasGarden(state);
  $('#rescueTitle').textContent = empty ? t('Your garden is still here') : t('An earlier garden is still here');
  $('#rescueText').textContent = empty
    ? t('Habitree started with an empty garden – most likely after an update without its own data folder. This browser kept a copy of your garden.')
    : t('This browser kept a copy of the garden you had before. Bring it back? Your current garden is replaced, and a snapshot of it stays on your server.');
  $('#rescueWhat').textContent = contents(copyContents(copy.data));
  $('#rescueWhen').textContent = t('saved in this browser on {date}', { date: snapFmt.format(new Date(copy.savedAt)) });
  $('#rescueDlg').showModal();
}
$('#rescueDlg').addEventListener('close', async () => {
  const v = $('#rescueDlg').returnValue;
  if (v === 'forget') { LS.set('safety', null); keepSafetyCopy(); safetyNote(); return; }
  if (v !== 'restore') return;
  const copy = LS.get('safety', null);
  if (!copy) return;
  try { afterRestore(await api('restore', { method: 'POST', body: copy.data })); }
  catch (err) { alertSoft(err.message); }
});
function safetyNote() {
  const copy = LS.get('safety', null), el = $('#safetyNote');
  el.hidden = !copy || !copy.savedAt;
  if (copy && copy.savedAt) el.textContent = t('This browser keeps a copy of your garden too (last saved {date}). If the server ever starts with an empty garden, Habitree offers to bring it back.', { date: snapFmt.format(new Date(copy.savedAt)) });
}
// the steps keep each sentence whole, so they translate as sentences
function storageSteps() {
  const code = (s) => `<code>${s}</code>`;
  $('#storageSteps').innerHTML = `
    <li><b>${t('Download a backup now.')}</b> <button type="button" class="link" id="storageBackup2">${t('⤓ Download backup')}</button></li>
    <li><b>${t('Give Habitree a folder on your NAS.')}</b> ${t('In UGOS: {path}, name {name}, location {folder}, and paste the {file} from Habitree’s README. Its line {line} keeps the garden in {data}.', {
      path: `<i>${t('Docker → Project → Create')}</i>`, name: code('habitree'), folder: code('docker/habitree'), file: code('docker-compose.yml'), line: code('./data:/data'), data: code('docker/habitree/data') })}<br>
      <span class="muted small">${t('Created the container by hand instead? Edit it and add a folder on your NAS (for example {folder}) for the container path {path}, with read and write access.', { folder: code('docker/habitree/data'), path: code('/data') })}</span></li>
    <li><b>${t('Start Habitree and bring your garden back:')}</b> ${t('⚙ Settings → Restore from a file. This browser also keeps a copy and offers it when the garden comes up empty.')}</li>`;
  $('#storageBackup2').onclick = () => download('/api/backup');
}
$('#storageHow').onclick = () => { storageSteps(); $('#storageDlg').showModal(); };
$('#storageBackup').onclick = () => download('/api/backup');

function afterRestore(s) {
  // what the restored garden already had is not news: no flood of toasts and celebrations
  achSeen = Object.keys(s.achievements || {});
  LS.set('achSeen', achSeen);
  stagesSeen = {};
  LS.set('stages', stagesSeen);
  visitorsSeen = null;
  LS.set('safety', null);
  setState(s);
  $('#settingsDlg').close();
  if (applyLang((s.settings && s.settings.lang) || 'auto')) return;
  const good = s.good || [];
  toast({ title: t('Backup restored'), text: contents({ trees: s.habits.length, slips: s.habits.reduce((a, h) => a + h.relapses.length, 0), plants: good.length, checks: good.reduce((a, g) => a + g.checks.length, 0), achievements: Object.keys(s.achievements).length }), small: true });
}

$('#backupDownload').onclick = () => download('/api/backup');
$('#backupRestore').onclick = () => $('#backupFile').click();
$('#backupFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  $('#backupError').textContent = '';
  let data;
  try { data = JSON.parse(await file.text()); } catch { $('#backupError').textContent = t('this is not a Habitree backup'); return; }
  try {
    const sum = await api('restore?dry=1', { method: 'POST', body: data });
    const ask = (sum.exportedAt ? t('Restore the backup from {date}?', { date: snapFmt.format(new Date(sum.exportedAt)) }) : t('Restore this backup?')) +
      '\n\n' + t('It contains {contents}.', { contents: contents(sum) }) + '\n' + t(REPLACE_NOTE);
    if (!confirm(ask)) return;
    afterRestore(await api('restore', { method: 'POST', body: data }));
  } catch (err) { $('#backupError').textContent = err.message; }
};
$('#ntfyWeekly').onclick = async () => {
  $('#ntfyTestState').textContent = t('Sending…');
  try {
    setState(await api('settings', { method: 'PUT', body: settingsBody() }));
    await api('notify/weekly', { method: 'POST' });
    $('#ntfyTestState').textContent = t('Sent – check your phone.');
    $('#ntfyError').textContent = '';
  } catch (err) { $('#ntfyTestState').textContent = ''; $('#ntfyError').textContent = err.message; }
};
$('#ntfyTest').onclick = async () => {
  $('#ntfyTestState').textContent = t('Sending…');
  try {
    setState(await api('settings', { method: 'PUT', body: settingsBody() }));
    await api('notify/test', { method: 'POST' });
    $('#ntfyTestState').textContent = t('Sent – check your phone.');
    $('#ntfyError').textContent = '';
  } catch (err) { $('#ntfyTestState').textContent = ''; $('#ntfyError').textContent = err.message; }
};

Garden.initGarden($('#view-garden'), {
  onTree: (id) => openDetail(id),
  onPlant: () => openHabitForm(),
  onSeen: () => updateBadges(),
  onSky: () => soundScene(),
  onGoals: () => openGoals(),
  save: async (garden) => {
    try { setState(await api('garden', { method: 'PUT', body: garden })); } catch (err) { alertSoft(err.message); }
  },
});

// the start page: every tree and plant at a glance, and the way into the garden
function showOnBench(id) {
  if (!findAny(id)) return;
  selId = id;
  LS.set('selTree', id);
  bench.key = '';
  go('trees');
  markSelected();
  tick();
}
Hub.initHub($('#hub'), {
  go,
  bench: showOnBench,
  focus: (id) => { go('garden'); requestAnimationFrame(() => Garden.focus(id)); },
  water: (g, done) => checkGood(g, dayKey(), done),
  sos: (id) => openSOS(id),
  plan: (id) => openPlan(id),
  care: (id) => openCareFor(id),
  order: () => { go('trees'); Orders.openOrder(state); },
  goals: () => openGoals(),
  arrange: () => { go('garden'); Garden.setEditing(true); },
  herbarium: () => openHerbarium(),
  plant: (kind) => openHabitForm(null, '', kind),
});
$('#brandBtn').onclick = () => go('home');

(async function init() {
  go(VIEWS.includes(view) ? view : 'home');
  const s = await api('session');
  if (s.lang && s.lang !== LS.get('lang', 'auto') && applyLang(s.lang)) return;
  currency = s.currency || 'EUR';
  $$('.cur').forEach((el) => { el.textContent = currency; });
  $('#logoutBtn').hidden = !s.authRequired;
  if (s.authRequired && !s.authed) return showLogin();
  await refresh();
  Garden.onShow();
  openFromHash();
})();
