// The garden: a paper diorama where all trees live and decorations, streams and horizons can be arranged.

import { ITEMS, SCENES, stageInfo, currentStart, unlockedItems, unlockedScenes, achievementFor, wildOf, goodStats, dayKey, eventActive, isEventItem, fireworksNow, EVENTS, nextGoal } from './game.js';
import { renderPlant } from './plants.js';
import { renderItem, renderWishLantern } from './items.js';
import { renderBonsai, getSeason } from './bonsai.js';
import { sceneSVG, sceneThumb } from './scenes.js';
import { f, smooth } from './paper.js';
import { t, durShort, U, locale } from './i18n.js';
import { lightAt, moonPhase, weatherOf, weatherLabel } from './sky.js';

const Y0 = 0.42, Y1 = 0.97;            // usable ground (fractions of the scene height)
const TREE_W = 20;                     // tree width in % at the front
const ITEM_SCALE = 1.25;
const VW = 1600, VH = 900;             // garden coordinate system
const scaleAt = (y) => 0.52 + 0.48 * Math.max(0, Math.min(1, (y - Y0) / (Y1 - Y0)));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let root, scroller, scene, layer, tagLayer, water, bgWrap, fxWrap, tools, inv, hint, editBtn;
let opts = {};
let st = null;
let editing = false, selected = null, drag = null, saveTimer = null, centered = false;
let drawing = null;       // null | { pts: [] } while a stream is being drawn
let sceneShown = null;
let evShown;              // seasonal event the garden was last drawn for
const els = new Map();    // key -> element

// ---------- sky: time of day and real weather ----------
let sky = { light: true, place: null, weather: null }; // from the settings and /api/weather
let skyMin = -1, skyNow = null;
// where the lamps sit in their decoration: x %, y %, size in % of the decoration's width, height ÷ width
const LIGHTS = {
  lantern: [[50, 47, 95]],
  chochin: [[74, 51, 125]],
  lanterns: [[17, 43, 30], [33.5, 48, 30], [50, 50, 30], [66.5, 48, 30], [83, 43, 30]],
  bonbori: [[19, 28, 42], [81, 28, 42]],
  teahouse: [[50, 68.5, 66, 0.36, 'front']], // the paper walls light up from inside
  wishlantern: [[50, 55, 110]],
};

// ---------- the wish lantern: fills with the savings for the next goal ----------
let wish = { fill: 0, title: '', min: -1 };
function wishNow(now = Date.now()) {
  const m = Math.floor(now / 60000);
  if (st && wish.min !== m) {
    wish.min = m;
    const n = nextGoal(st, now), fill = n ? Math.floor(n.p.share * 50) / 50 : 0;
    const title = t('Wish lantern') + ' – ' + (n ? t('{goal}: {pct} %', { goal: n.g.name, pct: Math.floor(n.p.share * 100) }) : t('set yourself a savings goal'));
    if (fill !== wish.fill || title !== wish.title) {
      wish = { fill, title, min: m };
      for (const el of els.values()) if (el._obj && el._obj.type === 'wishlantern') paintWish(el);
    }
  }
  return wish;
}
function paintWish(el) {
  el.classList.add('g-wish');
  el.querySelector('.g-art').innerHTML = renderWishLantern(wish.fill);
  el.title = wish.title;
  el.classList.toggle('g-unlit', wish.fill <= 0);
}
const artOf = (type) => (type === 'wishlantern' ? renderWishLantern(wishNow().fill) : renderItem(type));
function addGlow(el, type) {
  if (!LIGHTS[type]) return;
  if (LIGHTS[type].some((l) => l[4] !== 'front')) el.classList.add('g-light');
  for (const [x, y, w, a = 1, front] of LIGHTS[type]) {
    const g = document.createElement('i');
    g.className = front ? 'g-glow front' : 'g-glow';
    g.style.cssText = `--gx:${x}%;--gy:${y}%;--gw:${w}%;--ga:${(1 / a).toFixed(3)}`;
    el.appendChild(g);
  }
}
const WX_ICON = { clear: '☀', clouds: '⛅', overcast: '☁', fog: '〰', drizzle: '☂', rain: '☂', heavy: '☔', storm: '⚡', snow: '❄' };
export function setSky(next) {
  sky = { ...sky, ...next };
  skyMin = -1;
  if (bgWrap) renderScene();
}
export const skyInfo = () => skyNow;
function skyState(now = Date.now()) {
  const m = Math.floor(now / 60000);
  if (m === skyMin && skyNow) return skyNow;
  skyMin = m;
  const L = sky.light ? lightAt(now, sky.place) : { night: 0, warm: 0, morning: false };
  const w = sky.place && sky.weather && !sky.weather.error && sky.weather.at && now - new Date(sky.weather.at).getTime() < 3 * 3600e3 ? sky.weather : null;
  const wx = w ? weatherOf(w) : null;
  skyNow = { night: L.night, warm: L.warm, morning: L.morning, moon: Math.round(moonPhase(now) * 40) / 40, wx, real: !!wx, weather: w, light: !!sky.light };
  return skyNow;
}

const seenItems = () => { try { return JSON.parse(localStorage.getItem('bonsai.seenItems')) || null; } catch { return null; } };
const setSeenItems = (v) => { try { localStorage.setItem('bonsai.seenItems', JSON.stringify(v)); } catch { /* ignore */ } };

// ---------- streams ----------
// a winding band of water, wider at the front (perspective)
function streamSVG(s, sel) {
  const P = s.pts.map(([x, y]) => [x * VW, y * VH]);
  if (P.length < 2) return '';
  const half = (y) => 9 + 30 * clamp((y / VH - Y0) / (Y1 - Y0), 0, 1);
  const band = (extra) => {
    const L = [], R = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
      const w = half(P[i][1]) + extra;
      L.push([P[i][0] + nx * w * 0.45, P[i][1] + ny * w * 0.45]);   // flattened: we look at the ground at an angle
      R.push([P[i][0] - nx * w * 0.45, P[i][1] - ny * w * 0.45]);
    }
    const Rr = [...R].reverse();
    const cap = (p, q, c) => `Q${f(c[0])},${f(c[1])} ${f(q[0])},${f(q[1])} `;
    const end = P[P.length - 1], start = P[0];
    return `M${f(L[0][0])},${f(L[0][1])} ${smooth(L)}` + cap(L[L.length - 1], Rr[0], end) + smooth(Rr) + cap(Rr[Rr.length - 1], L[0], start) + 'Z';
  };
  const center = `M${f(P[0][0])},${f(P[0][1])} ${smooth(P)}`;
  return `<g class="stream${sel ? ' sel' : ''}" data-key="s:${s.id}">
    <path d="${band(12)}" fill="#cdbf9f" filter="url(#pcBig)"/>
    <path d="${band(7)}" fill="#a9a395"/>
    <path d="${band(0)}" fill="#86b0bd"/>
    <path d="${band(-7)}" fill="#a2c6cf"/>
    <path class="flow" d="${center}" stroke="#eef7f8" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-dasharray="16 34"/>
    <path class="flow slow" d="${center}" stroke="#d7ebee" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-dasharray="6 46" transform="translate(0 5)"/>
  </g>`;
}

function renderWater() {
  const list = (st && st.garden.streams) || [];
  let out = list.map((s) => streamSVG(s, selected === 's:' + s.id)).join('');
  if (drawing && drawing.pts.length > 1) out += streamSVG({ id: 'draft', pts: drawing.pts }, false);
  water.innerHTML = out;
}

function renderScene() {
  const id = (st && st.garden.scene) || 'dawn', season = getSeason(), fw = fireworksNow(), ev = eventActive();
  const sk = skyState(), wx = sk.wx;
  const key = `${id}:${season}:${fw}:${ev}:${sk.night}:${sk.warm}:${sk.morning}:${sk.moon}:${wx ? `${wx.kind}:${Math.round(wx.cloud / 25)}:${wx.windy}:${Math.round(wx.wind / 10)}` : '-'}:${sk.light}`;
  if (sceneShown === key) return;
  const { bg, fx } = sceneSVG(id, season, { fireworks: fw, event: ev, sky: sk.light || wx ? sk : null });
  bgWrap.innerHTML = bg;
  fxWrap.innerHTML = fx;
  sceneShown = key;
  // the garden itself: dimmer at night with the lamps lit, warmer at sunrise and sunset, a little grey in the rain
  const night = id === 'night' ? (sk.light ? 0.7 : 0) : sk.night;
  scene.classList.toggle('is-night', night >= 0.5);
  scene.classList.toggle('windy', !!(wx && wx.windy));
  scene.style.setProperty('--glow', String(Math.max(night, sk.morning ? 0 : sk.warm * 0.4)));
  const f = [];
  if (sk.warm && id !== 'night') f.push(`sepia(${(0.14 * sk.warm).toFixed(2)})`);
  if (wx && wx.grey) f.push(wx.kind === 'fog' ? 'contrast(.88) brightness(1.03)' : 'saturate(.88) brightness(.97)');
  if (night) f.push(`brightness(${(1 - 0.38 * night).toFixed(2)}) saturate(${(1 - 0.3 * night).toFixed(2)})`);
  scene.style.setProperty('--obj-filter', f.join(' ') || 'none');
  scene.style.setProperty('--obj-hover', [...f, 'brightness(1.05)'].join(' '));
  scene.style.setProperty('--lamp-filter', night ? `brightness(${(1 - 0.12 * night).toFixed(2)})` : 'none');
  // a small paper label with the real weather
  const chip = root.querySelector('.g-sky');
  if (chip) {
    chip.hidden = !wx;
    if (wx) {
      const w = sk.weather, icon = wx.kind === 'clear' && night >= 0.5 ? '☾' : WX_ICON[wx.kind];
      chip.textContent = `${icon} ${t(weatherLabel(w.code))}${w.temp !== null && w.temp !== undefined ? ` · ${Math.round(w.temp)} °C` : ''} · ${w.place}`;
    }
  }
  opts.onSky?.(sk);
}

// ---------- setup ----------
export function initGarden(container, options) {
  opts = options;
  root = container;
  root.innerHTML = `
    <div class="g-bar">
      <p class="g-hint"></p>
      <button class="pill" id="gEdit">${t('Arrange garden')}</button>
    </div>
    <div class="g-frame">
      <div class="g-scroll">
        <div class="g-scene">
          <div class="g-bgwrap"></div>
          <svg class="g-water" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="none" aria-hidden="true"></svg>
          <div class="g-layer"></div>
          <div class="g-fxwrap"></div>
          <div class="g-tags"></div>
          <div class="g-tools" hidden>
            <button data-act="flip" title="${t('Mirror')}">${t('⇋ Flip')}</button>
            <button data-act="remove" title="${t('Put back into the collection')}">${t('Put away')}</button>
          </div>
          <div class="g-empty" hidden><p>${t('Your garden is waiting for its first tree.')}</p><button class="primary" data-plant>${t('+ Plant a tree')}</button></div>
        </div>
      </div>
      <div class="g-sky" hidden></div>
    </div>
    <div class="g-inv" hidden>
      <div class="g-inv-head"><b>${t('Horizon')}</b><span class="g-scene-sub"></span></div>
      <div class="g-scenes"></div>
      <div class="g-inv-head" style="margin-top:18px"><b>${t('Your collection')}</b><span class="g-inv-sub"></span></div>
      <div class="g-inv-grid"></div>
    </div>`;
  scroller = root.querySelector('.g-scroll');
  scene = root.querySelector('.g-scene');
  layer = root.querySelector('.g-layer');
  water = root.querySelector('.g-water');
  bgWrap = root.querySelector('.g-bgwrap');
  fxWrap = root.querySelector('.g-fxwrap');
  tagLayer = root.querySelector('.g-tags');
  tools = root.querySelector('.g-tools');
  inv = root.querySelector('.g-inv');
  hint = root.querySelector('.g-hint');
  editBtn = root.querySelector('#gEdit');

  editBtn.onclick = () => setEditing(!editing);
  root.querySelector('[data-plant]').onclick = () => opts.onPlant?.();
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !selected) return;
    if (selected.startsWith('s:')) {
      if (b.dataset.act === 'remove') {
        st.garden.streams = st.garden.streams.filter((s) => 's:' + s.id !== selected);
        select(null); renderWater(); scheduleSave();
      }
      return;
    }
    const el = els.get(selected); if (!el) return;
    if (b.dataset.act === 'flip') { el._obj.flip = !el._obj.flip; place(el); scheduleSave(); }
    if (b.dataset.act === 'remove' && el._kind === 'item') {
      st.garden.items = st.garden.items.filter((it) => it.id !== el._obj.id);
      el.remove(); els.delete(selected); select(null); scheduleSave();
    }
  });

  scene.addEventListener('pointerdown', onDown);
  scene.addEventListener('pointermove', onMove);
  scene.addEventListener('pointerup', onUp);
  scene.addEventListener('pointercancel', onUp);
  layer.addEventListener('click', (e) => {
    if (editing) return;
    const el = e.target.closest('.g-tree');
    if (el) { opts.onTree?.(el._obj.habitId); return; }
    const it = e.target.closest('.g-item');
    if (it && it._obj && it._obj.type === 'wishlantern') opts.onGoals?.();
  });
  document.addEventListener('keydown', (e) => {
    if (!editing || !root.offsetParent) return;
    if (e.key === 'Escape' && drawing) { drawing = null; renderWater(); updateHint(); return; }
    if (!selected || e.target.closest('input,textarea')) return;
    const removable = selected.startsWith('s:') || els.get(selected)?._kind === 'item';
    if ((e.key === 'Delete' || e.key === 'Backspace') && removable) tools.querySelector('[data-act=remove]').click();
  });
  window.addEventListener('resize', positionTools);
}

export function onShow() {
  if (!centered && scroller.scrollWidth > scroller.clientWidth) {
    scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
    centered = true;
  }
}

export function setEditing(on) {
  editing = on;
  drawing = null;
  root.classList.toggle('editing', on);
  root.classList.remove('drawing');
  editBtn.textContent = on ? t('Done') : t('Arrange garden');
  editBtn.classList.toggle('primary', on);
  inv.hidden = !on;
  if (!on) select(null);
  if (on) { renderInventory(); markItemsSeen(); }
  renderWater();
  updateHint();
}

// ---------- rendering ----------
// "7 January" / "7. Januar"
const dayMonth = ([m, d]) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(new Date(2000, m - 1, d));

function treeDefault(i, n) {
  const x = 0.16 + (0.68 * (i + 0.5)) / Math.max(1, n);
  return { x, y: i % 2 ? 0.64 : 0.8 };
}
// the open spot furthest from everything already standing (for new trees and plants in an arranged garden)
function freeSpot(taken) {
  let best = null, bestD = -Infinity;
  for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 13; gx++) {
    const x = 0.08 + gx * 0.07, y = 0.6 + gy * 0.06;
    let d = Infinity;
    for (const p of taken) {
      const dy = (y - p.y) * 9; // < 0: behind it, where a tall tree in front would hide the plant
      d = Math.min(d, Math.hypot((p.x - x) * 16, dy < 0 ? dy * 0.45 : dy * 1.3));
    }
    d += y * 0.4; // slightly prefer the front rows
    if (d > bestD) { bestD = d; best = { x, y }; }
  }
  return best;
}

function make(kind, key, w) {
  const el = document.createElement('div');
  el.className = `g-obj g-${kind}`;
  el.dataset.key = key;
  el._kind = kind;
  el._w = w;
  el.innerHTML = '<div class="g-art"></div>';
  if (kind === 'tree') {
    el._tag = document.createElement('div');
    el._tag.className = 'g-tag';
    el._tag.innerHTML = '<b></b><span></span>';
    tagLayer.appendChild(el._tag);
  }
  layer.appendChild(el);
  els.set(key, el);
  return el;
}

function place(el) {
  const o = el._obj, s = scaleAt(o.y);
  el.style.left = (o.x * 100).toFixed(3) + '%';
  el.style.top = (o.y * 100).toFixed(3) + '%';
  el.style.width = (el._w * s).toFixed(3) + '%';
  el.style.zIndex = String(Math.round(o.y * 1000) + (el._kind === 'tree' ? 1 : 0));
  el.classList.toggle('flip', !!o.flip);
  if (el._tag) { el._tag.style.left = el.style.left; el._tag.style.top = el.style.top; }
}

export function updateGarden(state) {
  st = state;
  wish.min = -1; // goals or trees may have changed
  st.garden.streams ||= [];
  st.garden.scene ||= 'dawn';
  const keep = new Set();
  const growing = [...st.habits, ...(st.good || [])];
  // trees keep their old default row; plants without a place look for an open spot
  const spots = {};
  st.habits.forEach((h, i) => { spots[h.id] = st.garden.trees[h.id] || treeDefault(i, st.habits.length); });
  const taken = [...Object.values(spots), ...(st.good || []).map((g) => st.garden.trees[g.id]).filter(Boolean), ...st.garden.items.map((it) => ({ x: it.x, y: it.y }))];
  (st.good || []).forEach((g, i) => {
    if (st.garden.trees[g.id]) return;
    spots[g.id] = taken.length ? freeSpot(taken) : treeDefault(i, st.good.length);
    taken.push(spots[g.id]);
  });
  growing.forEach((h, i) => {
    const key = 't:' + h.id;
    keep.add(key);
    const el = els.get(key) || make('tree', key, Array.isArray(h.checks) ? TREE_W * 0.8 : TREE_W);
    if (!(drag && drag.el === el)) {
      const p = st.garden.trees[h.id] || spots[h.id];
      el._obj = { habitId: h.id, x: p.x, y: p.y, flip: !!p.flip };
      place(el);
    }
    el._habit = h;
    el._tag.querySelector('b').textContent = h.name;
    el._key = '';
  });
  const ev = eventActive();
  evShown = ev;
  for (const it of st.garden.items) {
    if (isEventItem(it.type) && ITEMS[it.type].event !== ev) continue; // packed away until the next season
    const key = 'i:' + it.id;
    keep.add(key);
    let el = els.get(key);
    if (!el) {
      el = make('item', key, (ITEMS[it.type]?.w || 6) * ITEM_SCALE);
      el.querySelector('.g-art').innerHTML = artOf(it.type);
      el.title = it.type === 'wishlantern' ? wishNow().title : ITEMS[it.type] ? t(ITEMS[it.type].name) : '';
      addGlow(el, it.type);
      if (it.type === 'wishlantern') { el.classList.add('g-wish'); el.classList.toggle('g-unlit', wish.fill <= 0); }
    }
    if (!(drag && drag.el === el)) { el._obj = it; place(el); }
  }
  for (const [key, el] of els) if (!keep.has(key)) { el.remove(); el._tag?.remove(); els.delete(key); if (selected === key) select(null); }
  root.querySelector('.g-empty').hidden = growing.length > 0;
  renderScene();
  renderWater();
  tick(Date.now());
  if (editing) renderInventory();
  updateHint();
}

const shortStreak = (ms) => durShort(ms);

export function tick(now) {
  if (!st) return;
  renderScene(); // fireworks start at 18:00 on New Year's Eve
  wishNow(now); // the savings grow by the minute
  if (eventActive() !== evShown && !drag) { updateGarden(st); return; } // seasonal decorations come out or are packed away
  const today = dayKey(new Date(now));
  for (const g of st.good || []) {
    const el = els.get('t:' + g.id);
    if (!el) continue;
    const s = goodStats(g, today);
    const key = `g:${s.grow.index}:${g.plant}:${s.fresh}:${s.doneToday}:${getSeason()}`;
    if (el._key !== key && !el._busy) {
      el.querySelector('.g-art').innerHTML = renderPlant(g.id, g.plant, s.grow.index, { backdrop: false, fresh: s.fresh, watered: s.doneToday });
      el._key = key;
    }
    const txt = (s.unit === 'week' ? `${s.periodDone}/${s.target}` : `${s.streak}${U('d')}`) + (s.doneToday || s.met ? ' ✓' : ' 💧');
    if (el._t !== txt) { el._tag.querySelector('span').textContent = txt; el._t = txt; }
  }
  for (const h of st.habits) {
    const el = els.get('t:' + h.id);
    if (!el) continue;
    const ms = now - currentStart(h);
    const info = stageInfo(ms);
    const wild = wildOf(h, now);
    const key = `${info.index}:${h.palette}:${wild.join(',')}:${h.styleAt || ''}`;
    if (el._key !== key && !el._busy) {
      el.querySelector('.g-art').innerHTML = renderBonsai(h.id, info.index, h.palette, { backdrop: false, wild, style: h.style });
      el._key = key;
    }
    const t = shortStreak(ms) + (wild.length >= 3 ? ' ✂' : '');
    if (el._t !== t) { el._tag.querySelector('span').textContent = t; el._t = t; }
  }
}

export function treeSvg(habitId) {
  return els.get('t:' + habitId)?.querySelector('svg') || null;
}
export function setBusy(habitId, busy) {
  const el = els.get('t:' + habitId); if (el) el._busy = busy;
}

// ---------- editing ----------
function select(key, at) {
  if (selected && !selected.startsWith('s:')) els.get(selected)?.classList.remove('sel');
  selected = key;
  if (key && !key.startsWith('s:')) els.get(key)?.classList.add('sel');
  tools.hidden = !key;
  if (key) {
    const isStream = key.startsWith('s:');
    const el = els.get(key);
    tools.querySelector('[data-act=flip]').hidden = isStream;
    tools.querySelector('[data-act=remove]').hidden = !(isStream || el?._kind === 'item');
    tools._at = at;
    positionTools();
  }
  renderWater();
}

function positionTools() {
  if (!selected || tools.hidden) return;
  const sr = scene.getBoundingClientRect();
  if (selected.startsWith('s:')) {
    if (tools._at) { tools.style.left = tools._at[0] + 'px'; tools.style.top = Math.max(44, tools._at[1] - 14) + 'px'; }
    return;
  }
  const el = els.get(selected); if (!el) return;
  const r = el.querySelector('.g-art').getBoundingClientRect();
  tools.style.left = (r.left + r.width / 2 - sr.left) + 'px';
  tools.style.top = Math.max(44, r.top - sr.top - 8) + 'px';
}

function scenePoint(e) {
  const r = scene.getBoundingClientRect();
  return [clamp((e.clientX - r.left) / r.width, 0.01, 0.99), clamp((e.clientY - r.top) / r.height, Y0, 0.99)];
}

function onDown(e) {
  if (!editing || e.target.closest('.g-tools')) return;
  if (drawing) {
    e.preventDefault();
    scene.setPointerCapture(e.pointerId);
    drawing.pts = [scenePoint(e)];
    drawing.active = true;
    return;
  }
  const streamEl = e.target.closest('.stream');
  const el = e.target.closest('.g-obj');
  if (!el) {
    if (streamEl) {
      const r = scene.getBoundingClientRect();
      select(streamEl.dataset.key, [e.clientX - r.left, e.clientY - r.top]);
    } else select(null);
    return;
  }
  e.preventDefault();
  const rect = scene.getBoundingClientRect();
  drag = { el, sx: e.clientX, sy: e.clientY, ox: el._obj.x, oy: el._obj.y, w: rect.width, h: rect.height, moved: false };
  el.setPointerCapture(e.pointerId);
  select(el.dataset.key);
}
function onMove(e) {
  if (drawing && drawing.active) {
    const p = scenePoint(e), last = drawing.pts[drawing.pts.length - 1];
    const r = scene.getBoundingClientRect();
    if (Math.hypot((p[0] - last[0]) * r.width, (p[1] - last[1]) * r.height) > 14) { drawing.pts.push(p); renderWater(); }
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  drag.el.classList.add('dragging');
  drag.el._obj.x = clamp(drag.ox + dx / drag.w, 0.02, 0.98);
  drag.el._obj.y = clamp(drag.oy + dy / drag.h, Y0, Y1);
  place(drag.el);
  positionTools();
}
function onUp() {
  if (drawing && drawing.active) {
    const pts = drawing.pts;
    drawing = null;
    root.classList.remove('drawing');
    if (pts.length >= 3) { st.garden.streams.push({ id: rid(), pts }); scheduleSave(); }
    renderWater();
    updateHint();
    return;
  }
  if (!drag) return;
  const d = drag; drag = null;
  d.el.classList.remove('dragging');
  if (d.moved) scheduleSave();
}

function scheduleSave() {
  for (const el of els.values()) if (el._kind === 'tree') st.garden.trees[el._obj.habitId] = { x: el._obj.x, y: el._obj.y, flip: !!el._obj.flip };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => opts.save?.({ items: st.garden.items, trees: st.garden.trees, streams: st.garden.streams, scene: st.garden.scene }), 450);
  updateHint();
}

function addItem(type) {
  if (ITEMS[type].tool) { // the stream is drawn, not placed
    select(null);
    drawing = { pts: [], active: false };
    root.classList.add('drawing');
    updateHint();
    scroller.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }
  const view = scroller.scrollLeft + scroller.clientWidth / 2;
  const x = clamp(view / scene.clientWidth + (Math.random() - 0.5) * 0.08, 0.05, 0.95);
  const it = { id: rid(), type, x, y: 0.7 + Math.random() * 0.12, flip: Math.random() < 0.3 };
  st.garden.items.push(it);
  const el = make('item', 'i:' + it.id, ITEMS[type].w * ITEM_SCALE);
  el.querySelector('.g-art').innerHTML = artOf(type);
  el.title = type === 'wishlantern' ? wishNow().title : t(ITEMS[type].name);
  if (type === 'wishlantern') { el.classList.add('g-wish'); el.classList.toggle('g-unlit', wish.fill <= 0); }
  addGlow(el, type);
  el._obj = it;
  place(el);
  el.classList.add('pop');
  select('i:' + it.id);
  scheduleSave();
}

function setScene(id) {
  st.garden.scene = id;
  renderScene();
  renderInventory();
  scheduleSave();
}

// ---------- collection ----------
export function newItemsCount(achievements) {
  const seen = seenItems();
  if (!seen) return 0;
  return [...unlockedItems(achievements)].filter((k) => !seen.includes(k)).length;
}
function markItemsSeen() {
  if (!st) return;
  setSeenItems([...unlockedItems(st.achievements)]);
  opts.onSeen?.();
}
export function initSeen(achievements) {
  if (!seenItems()) setSeenItems([...unlockedItems(achievements)]);
}

const STREAM_ART = `<svg viewBox="0 0 100 60" class="item"><path d="M8,52 C30,50 26,30 50,30 C74,30 70,12 92,10" stroke="#cdbf9f" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M8,52 C30,50 26,30 50,30 C74,30 70,12 92,10" stroke="#86b0bd" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M8,52 C30,50 26,30 50,30 C74,30 70,12 92,10" stroke="#eef7f8" stroke-width="2" fill="none" stroke-dasharray="6 10"/></svg>`;
export const itemArt = (k) => (k === 'stream' ? STREAM_ART : renderItem(k));

function renderInventory() {
  if (!st) return;
  const scenes = unlockedScenes(st.achievements);
  inv.querySelector('.g-scene-sub').textContent = t('{n} of {m} unlocked', { n: scenes.size, m: Object.keys(SCENES).length });
  inv.querySelector('.g-scenes').innerHTML = Object.entries(SCENES).map(([k, sc]) => {
    const ok = scenes.has(k), a = ok ? null : achievementFor(k);
    return `<button class="scene-tile ${ok ? '' : 'locked'} ${st.garden.scene === k ? 'on' : ''}" data-scene="${k}" ${ok ? '' : 'disabled'} title="${esc(ok ? t(sc.name) : t('Unlock with “{ach}”', { ach: t(a?.name || '') }))}">
      ${sceneThumb(k)}<span class="inv-name">${esc(t(sc.name))}</span><span class="inv-sub">${ok ? (st.garden.scene === k ? t('active') : '&nbsp;') : esc(t(a?.name || ''))}</span></button>`;
  }).join('');
  inv.querySelectorAll('.scene-tile:not(.locked)').forEach((b) => b.onclick = () => setScene(b.dataset.scene));

  const have = unlockedItems(st.achievements);
  const seen = seenItems() || [];
  const placed = {};
  for (const it of st.garden.items) placed[it.type] = (placed[it.type] || 0) + 1;
  placed.stream = st.garden.streams.length;
  const keys = Object.keys(ITEMS);
  const seasonal = (k) => have.has(k) && ITEMS[k].event;
  const sorted = [...keys.filter(seasonal), ...keys.filter((k) => have.has(k) && !seasonal(k)), ...keys.filter((k) => !have.has(k))];
  inv.querySelector('.g-inv-sub').textContent = t('{n} of {m} unlocked · tap to place, drag to move', { n: have.size, m: keys.length });
  inv.querySelector('.g-inv-grid').innerHTML = sorted.map((k) => {
    const ok = have.has(k);
    const a = ok ? null : achievementFor(k);
    const tool = ITEMS[k].tool, ev = ITEMS[k].event;
    const lockedText = ok ? '' : ev ? t('Only between {from} and {to}', { from: dayMonth(EVENTS[ev].from), to: dayMonth(EVENTS[ev].to) }) : t('Unlock with “{ach}”', { ach: t(a?.name || '') });
    return `<button class="inv-tile ${ok ? '' : 'locked'} ${ev ? 'seasonal' : ''}" data-type="${k}" ${ok ? '' : 'disabled'} title="${esc(ok ? (tool ? t('Draw a stream into the sand') : t('Place {item}', { item: t(ITEMS[k].name) })) : lockedText)}">
      <span class="inv-art">${itemArt(k)}</span>
      <span class="inv-name">${esc(t(ITEMS[k].name))}${tool ? ' · ' + t('draw') : ''}</span>
      <span class="inv-sub">${ok ? (placed[k] ? t('{n} placed', { n: placed[k] }) : ev ? esc(t('until {date}', { date: dayMonth(EVENTS[ev].to) })) : '&nbsp;') : esc(ev ? t(EVENTS[ev].name) : t(a?.name || ''))}</span>
      ${ok && ev ? `<i class="badge ev">${esc(t(EVENTS[ev].name))}</i>` : ok && !seen.includes(k) ? `<i class="badge">${t('new')}</i>` : ''}
    </button>`;
  }).join('');
  inv.querySelectorAll('.inv-tile:not(.locked)').forEach((b) => b.onclick = () => addItem(b.dataset.type));
}

function updateHint() {
  if (!st) return;
  if (drawing) hint.textContent = t('Draw the stream: drag across the sand. Esc cancels.');
  else if (editing) hint.textContent = t('Drag trees and decorations. Tap a stream to remove it. Things further back look smaller.');
  else if (!st.habits.length && !(st.good || []).length) hint.textContent = '';
  else hint.textContent = t('Tap a tree to see its story.');
}

// ---------- the garden seen from the start page ----------
// A still copy of the scene as it looks right now – horizon, light, weather, trees and decorations –
// without names, tools or anything to click. Ids inside the copy get their own names, so the copy and
// the garden never share a gradient or a clip.
export function postcard() {
  if (!scene) return '';
  const copy = scene.cloneNode(true);
  copy.querySelectorAll('.g-tags, .g-tools, .g-empty').forEach((x) => x.remove());
  copy.querySelectorAll('.sel, .pop, .g-focus').forEach((x) => x.classList.remove('sel', 'pop', 'g-focus'));
  copy.classList.add('g-still');
  let html = copy.outerHTML;
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  if (ids.size) {
    html = html.replace(/\sid="([^"]+)"/g, ' id="$1-pc"')
      .replace(/url\(#([^)"']+)\)/g, (m, id) => (ids.has(id) ? `url(#${id}-pc)` : m))
      .replace(/href="#([^"]+)"/g, (m, id) => (ids.has(id) ? `href="#${id}-pc"` : m));
  }
  return html;
}

// show one tree: scroll it into the middle and let it light up for a moment
export function focus(habitId) {
  const el = els.get('t:' + habitId);
  if (!el || !scroller) return;
  const left = el.offsetLeft - scroller.clientWidth / 2;
  scroller.scrollTo({ left: Math.max(0, left), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  centered = true;
  for (const x of [el, el._tag]) { if (!x) continue; x.classList.remove('g-focus'); void x.offsetWidth; x.classList.add('g-focus'); }
  setTimeout(() => { el.classList.remove('g-focus'); el._tag?.classList.remove('g-focus'); }, 2800);
}
