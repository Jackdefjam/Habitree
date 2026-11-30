// The garden: a paper diorama where all trees live and decorations can be arranged.

import { ITEMS, stageInfo, currentStart, unlockedItems, achievementFor } from './game.js';
import { renderItem } from './items.js';
import { renderBonsai } from './bonsai.js';
import { f, scallop } from './paper.js';

const Y0 = 0.42, Y1 = 0.97;            // usable ground (fractions of the scene height)
const TREE_W = 16;                     // tree width in % at the front
const ITEM_SCALE = 1.25;
const scaleAt = (y) => 0.52 + 0.48 * Math.max(0, Math.min(1, (y - Y0) / (Y1 - Y0)));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let root, scroller, scene, layer, tagLayer, tools, inv, hint, editBtn;
let opts = {};
let st = null;
let editing = false, selected = null, drag = null, saveTimer = null, centered = false;
const els = new Map(); // key -> element

const seenItems = () => { try { return JSON.parse(localStorage.getItem('bonsai.seenItems')) || null; } catch { return null; } };
const setSeenItems = (v) => { try { localStorage.setItem('bonsai.seenItems', JSON.stringify(v)); } catch { /* ignore */ } };

// ---------- backdrop ----------
function hedge(y, step, r, color, seed) {
  let d = `M-20,${y}`;
  for (let x = -20, i = 0; x < 1620; x += step, i++) d += ` A${r},${r} 0 0 1 ${x + step},${y + ((i * seed) % 7) - 3}`;
  return `<path d="${d} L1620,${y + 120} L-20,${y + 120}Z" fill="${color}" filter="url(#pcBig)"/>`;
}

function backdropSVG() {
  let rakes = '';
  let y = 418, gap = 10;
  while (y < 860) {
    const a = 2 + (y - 410) / 90;
    const d = `M-10,${f(y)} Q400,${f(y - a)} 800,${f(y)} T1610,${f(y)}`;
    rakes += `<path d="${d}" stroke="#d8cbb0" stroke-width="2.2" fill="none"/><path d="${d}" stroke="#f9f3e7" stroke-width="1.6" fill="none" transform="translate(0 2.4)"/>`;
    gap *= 1.07; y += gap;
  }
  const cloud = (cx, cy, w, h) => `<path d="${scallop(cx, cy, w, h, Math.round(w / 34), [0.2, 0.7, 0.4, 0.9, 0.5])}" fill="#fbf7ef" filter="url(#pcBig)"/>`;
  return `<svg class="g-bg" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
    <rect width="1600" height="900" fill="#f1e8d6"/>
    <circle cx="1250" cy="165" r="118" fill="#efc7a1" filter="url(#pcBig)"/>
    <circle cx="1250" cy="165" r="86" fill="#f3d6b8"/>
    ${cloud(330, 150, 260, 46)}${cloud(820, 96, 180, 34)}${cloud(1420, 270, 220, 40)}
    <path d="M-20,330 L110,248 L210,300 L330,186 L470,290 L560,236 L700,312 L820,214 L960,300 L1080,226 L1220,302 L1340,206 L1480,292 L1620,236 L1620,440 L-20,440Z" fill="#d3d8c8" filter="url(#pcBig)"/>
    <path d="M-20,350 C150,296 300,330 420,318 C560,304 640,352 800,334 C960,316 1100,288 1260,330 C1380,360 1500,316 1620,326 L1620,440 L-20,440Z" fill="#b9c5ae" filter="url(#pcBig)"/>
    ${hedge(372, 52, 34, '#6f8a5b', 5)}${hedge(388, 66, 44, '#86a06c', 3)}
    <path d="M-20,404 C300,394 600,410 900,400 C1200,392 1400,404 1620,398 L1620,920 L-20,920Z" fill="#ece2cc" filter="url(#pcBig)"/>
    ${rakes}
    ${hedge(872, 40, 26, '#7d9a5f', 4)}${hedge(886, 46, 30, '#94ad74', 6)}
  </svg>`;
}

// ---------- setup ----------
export function initGarden(container, options) {
  opts = options;
  root = container;
  root.innerHTML = `
    <div class="g-bar">
      <p class="g-hint"></p>
      <button class="pill" id="gEdit">Arrange garden</button>
    </div>
    <div class="g-frame">
      <div class="g-scroll">
        <div class="g-scene">
          ${backdropSVG()}
          <div class="g-layer"></div>
          <div class="g-tags"></div>
          <div class="g-tools" hidden>
            <button data-act="flip" title="Mirror">⇋ Flip</button>
            <button data-act="remove" title="Put back into the collection">Put away</button>
          </div>
          <div class="g-empty" hidden><p>Your garden is waiting for its first tree.</p><button class="primary" data-plant>+ Plant a tree</button></div>
        </div>
      </div>
    </div>
    <div class="g-inv" hidden>
      <div class="g-inv-head"><b>Your collection</b><span></span></div>
      <div class="g-inv-grid"></div>
    </div>`;
  scroller = root.querySelector('.g-scroll');
  scene = root.querySelector('.g-scene');
  layer = root.querySelector('.g-layer');
  tagLayer = root.querySelector('.g-tags');
  tools = root.querySelector('.g-tools');
  inv = root.querySelector('.g-inv');
  hint = root.querySelector('.g-hint');
  editBtn = root.querySelector('#gEdit');

  editBtn.onclick = () => setEditing(!editing);
  root.querySelector('[data-plant]').onclick = () => opts.onPlant?.();
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !selected) return;
    const el = els.get(selected); if (!el) return;
    if (b.dataset.act === 'flip') { el._obj.flip = !el._obj.flip; place(el); scheduleSave(); }
    if (b.dataset.act === 'remove' && el._kind === 'item') {
      st.garden.items = st.garden.items.filter((it) => it.id !== el._obj.id);
      el.remove(); els.delete(selected); select(null); scheduleSave();
    }
  });

  layer.addEventListener('pointerdown', onDown);
  layer.addEventListener('pointermove', onMove);
  layer.addEventListener('pointerup', onUp);
  layer.addEventListener('pointercancel', onUp);
  layer.addEventListener('click', (e) => {
    if (editing) return;
    const el = e.target.closest('.g-tree');
    if (el) opts.onTree?.(el._obj.habitId);
  });
  scene.addEventListener('pointerdown', (e) => { if (editing && !e.target.closest('.g-obj, .g-tools')) select(null); });
  document.addEventListener('keydown', (e) => {
    if (!editing || !selected || !root.offsetParent) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && els.get(selected)?._kind === 'item' && !e.target.closest('input,textarea')) {
      tools.querySelector('[data-act=remove]').click();
    }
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
  root.classList.toggle('editing', on);
  editBtn.textContent = on ? 'Done' : 'Arrange garden';
  editBtn.classList.toggle('primary', on);
  inv.hidden = !on;
  if (!on) select(null);
  if (on) { renderInventory(); markItemsSeen(); }
  updateHint();
}

// ---------- rendering ----------
function treeDefault(i, n) {
  const x = 0.16 + (0.68 * (i + 0.5)) / Math.max(1, n);
  return { x, y: i % 2 ? 0.64 : 0.8 };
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
  const keep = new Set();
  st.habits.forEach((h, i) => {
    const key = 't:' + h.id;
    keep.add(key);
    const el = els.get(key) || make('tree', key, TREE_W);
    if (!(drag && drag.el === el)) {
      const p = st.garden.trees[h.id] || treeDefault(i, st.habits.length);
      el._obj = { habitId: h.id, x: p.x, y: p.y, flip: !!p.flip };
      place(el);
    }
    el._habit = h;
    el._tag.querySelector('b').textContent = h.name;
    el.title = editing ? '' : `${h.name} – open`;
  });
  for (const it of st.garden.items) {
    const key = 'i:' + it.id;
    keep.add(key);
    let el = els.get(key);
    if (!el) { el = make('item', key, (ITEMS[it.type]?.w || 6) * ITEM_SCALE); el.querySelector('.g-art').innerHTML = renderItem(it.type); el.title = ITEMS[it.type]?.name || ''; }
    if (!(drag && drag.el === el)) { el._obj = it; place(el); }
  }
  for (const [key, el] of els) if (!keep.has(key)) { el.remove(); el._tag?.remove(); els.delete(key); if (selected === key) select(null); }
  root.querySelector('.g-empty').hidden = st.habits.length > 0;
  tick(Date.now(), true);
  if (editing) renderInventory();
  updateHint();
}

function shortStreak(ms) {
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return `${d}d ${h % 24}h`;
  if (h >= 1) return `${h}h ${m % 60}m`;
  return `${m}m`;
}

export function tick(now, force = false) {
  if (!st) return;
  for (const h of st.habits) {
    const el = els.get('t:' + h.id);
    if (!el) continue;
    const ms = now - currentStart(h);
    const info = stageInfo(ms);
    if (force || el._stage !== info.index || el._pal !== h.palette) {
      if (!el._busy) {
        el.querySelector('.g-art').innerHTML = renderBonsai(h.id, info.index, h.palette, { backdrop: false });
        el._stage = info.index; el._pal = h.palette;
      }
    }
    const t = shortStreak(ms);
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
function select(key) {
  if (selected) els.get(selected)?.classList.remove('sel');
  selected = key;
  if (key) els.get(key)?.classList.add('sel');
  tools.hidden = !key;
  if (key) {
    const el = els.get(key);
    tools.querySelector('[data-act=remove]').hidden = el._kind !== 'item';
    positionTools();
  }
}

function positionTools() {
  if (!selected || tools.hidden) return;
  const el = els.get(selected); if (!el) return;
  const r = el.querySelector('.g-art').getBoundingClientRect(), sr = scene.getBoundingClientRect();
  tools.style.left = (r.left + r.width / 2 - sr.left) + 'px';
  tools.style.top = Math.max(44, r.top - sr.top - 8) + 'px';
}

function onDown(e) {
  if (!editing) return;
  const el = e.target.closest('.g-obj'); if (!el) return;
  e.preventDefault();
  const rect = scene.getBoundingClientRect();
  drag = { el, sx: e.clientX, sy: e.clientY, ox: el._obj.x, oy: el._obj.y, w: rect.width, h: rect.height, moved: false };
  el.setPointerCapture(e.pointerId);
  select(el.dataset.key);
}
function onMove(e) {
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
  if (!drag) return;
  const d = drag; drag = null;
  d.el.classList.remove('dragging');
  if (d.moved) {
    if (d.el._kind === 'tree') st.garden.trees[d.el._obj.habitId] = { x: d.el._obj.x, y: d.el._obj.y, flip: !!d.el._obj.flip };
    scheduleSave();
  }
}

function scheduleSave() {
  // keep tree positions (including flips) in the model
  for (const el of els.values()) if (el._kind === 'tree') st.garden.trees[el._obj.habitId] = { x: el._obj.x, y: el._obj.y, flip: !!el._obj.flip };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => opts.save?.({ items: st.garden.items, trees: st.garden.trees }), 450);
  updateHint();
}

function addItem(type) {
  const view = scroller.scrollLeft + scroller.clientWidth / 2;
  const x = clamp(view / scene.clientWidth + (Math.random() - 0.5) * 0.08, 0.05, 0.95);
  const it = { id: rid(), type, x, y: 0.7 + Math.random() * 0.12, flip: Math.random() < 0.3 };
  st.garden.items.push(it);
  const el = make('item', 'i:' + it.id, ITEMS[type].w * ITEM_SCALE);
  el.querySelector('.g-art').innerHTML = renderItem(type);
  el._obj = it;
  place(el);
  el.classList.add('pop');
  select('i:' + it.id);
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

function renderInventory() {
  if (!st) return;
  const have = unlockedItems(st.achievements);
  const seen = seenItems() || [];
  const placed = {};
  for (const it of st.garden.items) placed[it.type] = (placed[it.type] || 0) + 1;
  const keys = Object.keys(ITEMS);
  const sorted = [...keys.filter((k) => have.has(k)), ...keys.filter((k) => !have.has(k))];
  inv.querySelector('.g-inv-head span').textContent = `${have.size} of ${keys.length} unlocked · tap to place, drag to move`;
  inv.querySelector('.g-inv-grid').innerHTML = sorted.map((k) => {
    const ok = have.has(k);
    const a = ok ? null : achievementFor(k);
    return `<button class="inv-tile ${ok ? '' : 'locked'}" data-type="${k}" ${ok ? '' : 'disabled'} title="${ok ? `Place ${esc(ITEMS[k].name)}` : `Unlock with “${esc(a?.name || '')}”`}">
      <span class="inv-art">${renderItem(k)}</span>
      <span class="inv-name">${esc(ITEMS[k].name)}</span>
      <span class="inv-sub">${ok ? (placed[k] ? `${placed[k]} placed` : '&nbsp;') : esc(a?.name || '')}</span>
      ${ok && !seen.includes(k) ? '<i class="badge">new</i>' : ''}
    </button>`;
  }).join('');
  inv.querySelectorAll('.inv-tile:not(.locked)').forEach((b) => b.onclick = () => addItem(b.dataset.type));
}

function updateHint() {
  if (!st) return;
  if (editing) hint.textContent = 'Drag trees and decorations. Things further back look smaller.';
  else if (!st.habits.length) hint.textContent = '';
  else hint.textContent = 'Tap a tree to see its story.';
}
