// Shaping orders – a little homage to "Bonsai Barber": a visitor brings an overgrown bush and wishes for a shape.
// Snip everything that sticks out, keep what belongs to the shape, then the visitor gives you stars.

import { SHAPES, orderAt, ordersOf } from './game.js';
import { renderItem } from './items.js';
import { rng, f, P, gshadow, star } from './paper.js';
import { t, tn } from './i18n.js';

const $ = (s, el = document) => el.querySelector(s);
const CX = 100, CY = 92, BOX_W = 116, BOX_H = 104, TOL = 4.2;

// ---------- shapes (unit box, y grows downwards) ----------
function circlePts(cx, cy, r, n = 56, a0 = 0, a1 = Math.PI * 2) {
  return Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
}
function rawShape(id) {
  switch (id) {
    case 'ball': return circlePts(0, 0, 0.5);
    case 'heart': return Array.from({ length: 72 }, (_, i) => {
      const t = (i / 72) * Math.PI * 2;
      return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
    });
    case 'cloud': {
      const circles = [[-0.3, 0.08, 0.22], [-0.06, -0.1, 0.28], [0.24, -0.02, 0.24], [0.4, 0.12, 0.15]];
      return Array.from({ length: 96 }, (_, i) => {
        const a = (i / 96) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
        let r = 0;
        for (const [cx, cy, R] of circles) {
          const b = cx * dx + cy * dy, disc = b * b - (cx * cx + cy * cy - R * R);
          if (disc >= 0) r = Math.max(r, b + Math.sqrt(disc));
        }
        if (dy > 0) r = Math.min(r, 0.2 / dy); // flat bottom
        return [dx * r, dy * r];
      });
    }
    case 'star': return Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.22 : 0.5;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    case 'mushroom': return [...circlePts(0, 0, 0.5, 40, Math.PI, Math.PI * 2).map(([x, y]) => [x, y * 0.9]), [0.5, 0], [0.16, 0], [0.18, 0.4], [-0.18, 0.4], [-0.16, 0], [-0.5, 0]];
    case 'pine': return [[0, -0.55], [0.17, -0.3], [0.09, -0.3], [0.31, -0.03], [0.19, -0.03], [0.45, 0.3], [-0.45, 0.3], [-0.19, -0.03], [-0.31, -0.03], [-0.09, -0.3], [-0.17, -0.3]];
    case 'diamond': return [[0, -0.55], [0.42, 0], [0, 0.55], [-0.42, 0]];
    case 'moon': {
      const deg = Math.PI / 180, out = [];
      for (let t = 303.1; t >= 56.9; t -= 4) out.push([0.5 * Math.cos(t * deg), 0.5 * Math.sin(t * deg)]);
      for (let p = 85.45; p <= 274.55; p += 4) out.push([0.24 + 0.42 * Math.cos(p * deg), 0.42 * Math.sin(p * deg)]);
      const rot = -22 * deg;
      return out.map(([x, y]) => [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    default: return circlePts(0, 0, 0.5);
  }
}
const bboxOf = (pts) => pts.reduce((b, [x, y]) => ({ minX: Math.min(b.minX, x), maxX: Math.max(b.maxX, x), minY: Math.min(b.minY, y), maxY: Math.max(b.maxY, y) }),
  { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
export function shapePoly(id) {
  const raw = rawShape(id), b = bboxOf(raw);
  const s = Math.min(BOX_W / (b.maxX - b.minX), BOX_H / (b.maxY - b.minY));
  const mx = (b.minX + b.maxX) / 2, my = (b.minY + b.maxY) / 2;
  return raw.map(([x, y]) => [CX + (x - mx) * s, CY + (y - my) * s]);
}
const polyPath = (poly) => 'M' + poly.map(([x, y]) => `${f(x)},${f(y)}`).join(' L') + 'Z';

function inside([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// signed distance to the outline: negative inside
function sdist(p, poly) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)));
    d = Math.min(d, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy));
  }
  return inside(p, poly) ? -d : d;
}

// ---------- the bush ----------
export function bushOf(serial, poly) {
  const r = rng('order:' + serial);
  const ph1 = r() * 6.28, ph2 = r() * 6.28, amp = 11 + r() * 6;
  const margin = (x, y) => { const a = Math.atan2(y - CY, x - CX); return 11 + amp * (0.55 + 0.45 * Math.sin(3 * a + ph1)) * (0.7 + 0.3 * Math.sin(5 * a + ph2)); };
  const b = bboxOf(poly), step = 8.2, tufts = [];
  for (let row = 0, y = b.minY - 30; y <= b.maxY + 16; y += step * 0.87, row++) {
    for (let x = b.minX - 32 + (row % 2) * step / 2; x <= b.maxX + 32; x += step) {
      const px = x + (r() - 0.5) * 2.4, py = y + (r() - 0.5) * 2.4;
      if (py > 150) continue;
      const d = sdist([px, py], poly);
      if (d <= margin(px, py)) tufts.push({ x: px, y: py, d, s: 6.4 + r() * 1.9, tone: r(), rot: r() * 360 });
    }
  }
  tufts.sort((a, b2) => a.y - b2.y);
  tufts.forEach((t, k) => { t.k = k; });
  return tufts;
}

export function bushSVG(tufts, poly, colors, cutSet, { result = false } = {}) {
  const [dark, mid, light] = colors;
  const b = bboxOf(poly);
  // the trunk ends where it meets the wished shape (so it never pokes into empty space)
  let top = CY;
  for (let y = 158; y > 30; y--) if (inside([CX, y], poly)) { top = y - 8; break; }
  const trunk = `<path d="M${CX - 8},163 C${CX - 5},152 ${CX - 4},${f(top + 12)} ${CX - 1.5},${f(top)} L${CX + 1.5},${f(top)} C${CX + 4},${f(top + 12)} ${CX + 5},152 ${CX + 8},163Z" fill="#7a5a43"/>` +
    `<path d="M${CX + 1.5},${f(top)} C${CX + 4},${f(top + 12)} ${CX + 5},152 ${CX + 8},163 L${CX + 2},163Z" fill="#5f4534"/>`;
  const pot = gshadow(CX, 189, 34, 3.2, 0.14) +
    `<g filter="url(#pc)"><path d="M${CX - 30},166 L${CX + 30},166 L${CX + 24},188 L${CX - 24},188Z" fill="#c46e48"/>` +
    `<path d="M${CX + 6},166 L${CX + 30},166 L${CX + 24},188 L${CX + 3},188Z" fill="#a95a3a"/>` +
    `<path d="M${CX - 34},160.5 L${CX + 34},160.5 L${CX + 33},166.5 L${CX - 33},166.5Z" fill="#dd8d66"/></g>` +
    `<ellipse cx="${CX}" cy="162.5" rx="29" ry="2.2" fill="#5a4331"/>`;
  const leaves = tufts.filter((t) => !result || !cutSet.has(t.k)).map((t) => {
    const s = t.s, top = t.tone > 0.72 ? light : mid;
    // a little cut-paper leaf cluster: dark base, lighter top, slightly rotated
    const blob = (r) => { let d = ''; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, rr = r * (i % 2 ? 0.86 : 1); d += `${i ? 'L' : 'M'}${f(Math.cos(a) * rr)},${f(Math.sin(a) * rr)} `; } return d + 'Z'; };
    return `<g class="tuft${cutSet.has(t.k) && !result ? ' cut' : ''}" data-k="${t.k}"><g class="tv" transform="translate(${f(t.x)} ${f(t.y)}) rotate(${f(t.rot)})">` +
      `<path d="${blob(s)}" fill="#2a1a0c" opacity=".18" transform="translate(.6 1.4)"/>` +
      `<path d="${blob(s)}" fill="${dark}"/>` +
      `<path d="${blob(s * 0.7)}" fill="${top}" transform="translate(-.8 -1.2)"/></g>` +
      (result ? '' : `<circle class="hit" cx="${f(t.x)}" cy="${f(t.y)}" r="4.4" fill="transparent"/>`) + '</g>';
  }).join('');
  const guide = `<path class="guide" d="${polyPath(poly)}" fill="none" stroke="${result ? '#2e2a25' : '#fffdf7'}" stroke-width="${result ? 1.6 : 2}" stroke-dasharray="${result ? '5 4' : '6 5'}" stroke-linejoin="round" opacity="${result ? 0.55 : 0.95}"/>`;
  return `<svg viewBox="0 0 200 200" class="bush">
    <rect width="200" height="200" fill="#f3ebdc"/>
    <path d="M-10,170 C40,160 80,166 110,168 C150,171 180,160 210,164 L210,210 L-10,210Z" fill="#e2d5bb"/>
    ${trunk}${pot}<g class="tufts">${leaves}</g>${guide}</svg>`;
}

// the wished shape as a small filled picture
function wishSVG(id, color) {
  return `<svg viewBox="30 30 140 130" class="wish"><path d="${polyPath(shapePoly(id))}" fill="${color}" filter="url(#pc)"/></svg>`;
}

// ---------- the order dialog ----------
let dlg, stageEl, opts, cur = null, cutSet = new Set(), groups = [], group = null, last = null, lastSound = 0;

// {a_shape} is the shape with its article ("a heart"), so every language can pick the right form
const GREET = [
  'Could you trim my bush into {a_shape}, please?',
  'I have always dreamed of {a_shape}. Can you do it?',
  'My bush is a mess. {A_shape} would make me so happy!',
];
const VERDICT = {
  3: ['Perfect! That is exactly what I had in mind.', 'Wonderful work – I will tell everyone in the garden!'],
  2: ['Lovely! Just a few twigs out of place.', 'Very nice – I like it a lot.'],
  1: ['Hmm… I can see what you were going for.', 'Well, it is a start. It will grow back.'],
  0: ['Oh dear… maybe next time.', 'That is… not quite what I asked for.'],
};

function snip() {
  const now = performance.now();
  if (now - lastSound < 70) return;
  lastSound = now;
  try {
    const ac = (snip.ac ||= new (window.AudioContext || window.webkitAudioContext)());
    const len = 0.03, buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.random() * 800; g.gain.value = 0.35;
    src.buffer = buf; src.connect(bp).connect(g).connect(ac.destination); src.start();
  } catch { /* no audio */ }
}

export function initOrders(dialog, options) {
  dlg = dialog;
  opts = options;
  stageEl = $('#orderStage', dlg);
  stageEl.addEventListener('pointerdown', (e) => {
    if (!cur || cur.done) return;
    e.preventDefault();
    stageEl.setPointerCapture(e.pointerId);
    group = [];
    last = [e.clientX, e.clientY];
    probe(e.clientX, e.clientY);
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (!group) return;
    const [x0, y0] = last, dx = e.clientX - x0, dy = e.clientY - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    for (let i = 1; i <= n; i++) probe(x0 + (dx * i) / n, y0 + (dy * i) / n);
    last = [e.clientX, e.clientY];
  });
  const end = () => { if (group && group.length) groups.push(group); group = null; updateUndo(); };
  stageEl.addEventListener('pointerup', end);
  stageEl.addEventListener('pointercancel', end);
  $('#orderUndo', dlg).onclick = undo;
  $('#orderGuide', dlg).onclick = () => { stageEl.classList.toggle('no-guide'); $('#orderGuide', dlg).classList.toggle('on', !stageEl.classList.contains('no-guide')); };
  $('#orderDone', dlg).onclick = finish;
  $('#orderClose', dlg).onclick = () => dlg.close();
  document.addEventListener('keydown', (e) => { if (dlg.open && (e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } });
}

export function openOrder(state) {
  const o = ordersOf(state.stats, Date.now());
  if (!o.waiting) return false;
  const { shape, visitor } = orderAt(o.serial);
  const poly = shapePoly(shape);
  cur = { serial: o.serial, shape, visitor, poly, tufts: bushOf(o.serial, poly), done: false };
  cutSet = new Set(); groups = []; group = null;
  const a = t(SHAPES[shape].a);
  $('#orderAvatar', dlg).innerHTML = renderItem(visitor.id);
  $('#orderWho', dlg).textContent = t(visitor.name);
  $('#orderSay', dlg).textContent = t(GREET[o.serial % GREET.length], { a_shape: a, A_shape: a.charAt(0).toUpperCase() + a.slice(1) });
  $('#orderWish', dlg).innerHTML = wishSVG(shape, visitor.bush[1]);
  $('#orderWishName', dlg).textContent = t(SHAPES[shape].name);
  $('#orderResult', dlg).hidden = true;
  $('#orderTools', dlg).hidden = false;
  stageEl.classList.remove('no-guide', 'finished');
  $('#orderGuide', dlg).classList.add('on');
  stageEl.innerHTML = bushSVG(cur.tufts, poly, visitor.bush, cutSet);
  updateUndo();
  if (!dlg.open) dlg.showModal();
  return true;
}

function probe(x, y) {
  const hit = document.elementFromPoint(x, y);
  const g = hit && hit.closest && hit.closest('.tuft');
  if (!g || !stageEl.contains(g) || g.classList.contains('cut')) return;
  g.classList.add('cut');
  const k = Number(g.dataset.k);
  cutSet.add(k);
  group.push(k);
  snip();
}

function undo() {
  if (!cur || cur.done || !groups.length) return;
  for (const k of groups.pop()) {
    cutSet.delete(k);
    stageEl.querySelector(`.tuft[data-k="${k}"]`)?.classList.remove('cut');
  }
  updateUndo();
}
function updateUndo() {
  $('#orderUndo', dlg).disabled = !groups.length;
  $('#orderCount', dlg).textContent = cutSet.size ? tn(cutSet.size, '{n} snip', '{n} snips') : t('Swipe the shears through everything that sticks out.');
}

export function scoreOf(tufts, cut) {
  let out = 0, outCut = 0, inn = 0, innKept = 0;
  for (const t of tufts) {
    if (t.d > TOL) { out++; if (cut.has(t.k)) outCut++; }
    else if (t.d < -TOL) { inn++; if (!cut.has(t.k)) innKept++; }
  }
  const removed = out ? outCut / out : 1, kept = inn ? innKept / inn : 1;
  const score = Math.round(100 * Math.pow(removed, 0.8) * Math.pow(kept, 1.5));
  return { score, stars: score >= 90 ? 3 : score >= 75 ? 2 : score >= 50 ? 1 : 0, removed, kept };
}

async function finish() {
  if (!cur || cur.done) return;
  cur.done = true;
  const res = scoreOf(cur.tufts, cutSet);
  stageEl.classList.add('finished');
  stageEl.innerHTML = bushSVG(cur.tufts, cur.poly, cur.visitor.bush, cutSet, { result: true });
  $('#orderTools', dlg).hidden = true;
  const r = $('#orderResult', dlg);
  r.hidden = false;
  $('#orderScore', dlg).textContent = `${res.score}%`;
  $('#orderStars', dlg).innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 40 40" class="ostar ${i < res.stars ? 'on' : ''}" style="--i:${i}"><path d="${star(20, 21, 17, 5, 0.46)}"/></svg>`).join('');
  const lines = VERDICT[res.stars];
  $('#orderVerdict', dlg).textContent = t('“{q}”', { q: t(lines[cur.serial % lines.length]) });
  $('#orderDetail', dlg).textContent = t('Overgrowth removed: {a}% · Shape kept: {b}%', { a: Math.round(res.removed * 100), b: Math.round(res.kept * 100) });
  if (res.stars >= 2) opts.celebrate?.(stageEl);
  try { await opts.save(res.score, res.stars); } catch (e) { $('#orderDetail', dlg).textContent += ' · ' + t('Could not save: {msg}', { msg: e.message }); }
}
