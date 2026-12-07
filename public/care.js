// Care mode – inspired by "Bonsai Barber": snip stray shoots and suckers with the shears,
// pluck weeds and dead leaves with the tweezers until the tree looks groomed again.

import { wildOf, WILD_MAX, WILD_EVERY, currentStart, stageInfo } from './game.js';
import { renderBonsai } from './bonsai.js';
import { t, tn } from './i18n.js';

const $ = (s, el = document) => el.querySelector(s);
const TOOL_FOR = { shoot: 'shears', sucker: 'shears', weed: 'tweezers', deadleaf: 'tweezers' };
const TIPS = [
  'Cut stray shoots close to the leaf pad – the silhouette stays calm.',
  'Suckers at the base steal strength from the trunk. Snip them early.',
  'Dead leaves invite pests. Pluck them out with the tweezers.',
  'Weeds in the pot drink the water meant for your tree.',
  'A few minutes of care a day keeps a bonsai beautiful for decades.',
  'Swipe the shears right through a shoot – or just tap it.',
];
const WRONG = {
  shears: 'Weeds and dead leaves come out with the tweezers.',
  tweezers: 'Shoots are too tough for tweezers – use the shears.',
};

let dlg, stage, opts, habit, tool = 'shears', left = new Set(), pending = new Set(), flushTimer = null, last = null, cutting = false, total = 0;

// ---------- sound (tiny synthesized snip / pluck) ----------
let ac = null;
function sound(kind) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime;
    if (kind === 'snip') {
      for (const [dt, freq] of [[0, 3200], [0.05, 2400]]) {
        const len = 0.035, buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
        bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 2; g.gain.value = 0.5;
        src.buffer = buf; src.connect(bp).connect(g).connect(ac.destination); src.start(t + dt);
      }
    } else {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.12);
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.15);
    }
  } catch { /* no audio – fine */ }
}

// ---------- ui ----------
export function initCare(dialog, options) {
  dlg = dialog;
  opts = options;
  stage = $('#careStage', dlg);
  dlg.querySelectorAll('[data-tool]').forEach((b) => b.onclick = () => setTool(b.dataset.tool));
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); cutting = true; last = [e.clientX, e.clientY]; stage.setPointerCapture(e.pointerId); probe(e.clientX, e.clientY); trail(e.clientX, e.clientY, true); });
  stage.addEventListener('pointermove', (e) => {
    if (!cutting) return;
    // check every few pixels along the stroke so fast swipes still cut
    const [x0, y0] = last, dx = e.clientX - x0, dy = e.clientY - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
    for (let i = 1; i <= n; i++) probe(x0 + (dx * i) / n, y0 + (dy * i) / n);
    last = [e.clientX, e.clientY];
    trail(e.clientX, e.clientY);
  });
  const end = () => { cutting = false; };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  dlg.addEventListener('close', () => { flush(); habit = null; });
  document.addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.key === '1') setTool('shears');
    if (e.key === '2') setTool('tweezers');
  });
}

function setTool(t) {
  tool = t;
  dlg.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  stage.dataset.tool = t;
}

export function openCare(h) {
  habit = h;
  const now = Date.now();
  const wild = wildOf(h, now);
  left = new Set(wild);
  total = wild.length;
  pending.clear();
  const info = stageInfo(now - currentStart(h));
  $('#careTitle', dlg).textContent = t('Tend “{name}”', { name: h.name });
  stage.innerHTML = renderBonsai(h.id, info.index, h.palette, { wild, title: h.name, style: h.style }) + '<svg class="care-trail"><polyline points=""/></svg>';
  // start with the tool that is needed most
  const kinds = [...stage.querySelectorAll('.wild')].map((g) => TOOL_FOR[g.dataset.kind]);
  setTool(kinds.filter((t) => t === 'tweezers').length > kinds.length / 2 ? 'tweezers' : 'shears');
  $('#careTip', dlg).textContent = t(TIPS[Math.floor(Math.random() * TIPS.length)]);
  $('#careTip', dlg).classList.remove('warn');
  update();
  if (!dlg.open) dlg.showModal();
}

function update() {
  const n = left.size;
  const tidy = Math.round(100 * (1 - n / WILD_MAX));
  $('#careTidy', dlg).textContent = t('{n}% groomed', { n: tidy });
  $('#careBar', dlg).style.width = tidy + '%';
  const counts = { shoot: 0, sucker: 0, weed: 0, deadleaf: 0 };
  stage.querySelectorAll('.wild:not(.snipped)').forEach((g) => counts[g.dataset.kind]++);
  $('#careCounts', dlg).innerHTML = [
    ['shoot', 'stray shoots'], ['sucker', 'suckers'], ['deadleaf', 'dead leaves'], ['weed', 'weeds'],
  ].map(([k, l]) => `<li class="${counts[k] ? '' : 'done'}"><b>${counts[k]}</b> ${t(l)}<span>${TOOL_FOR[k] === 'shears' ? t('shears') : t('tweezers')}</span></li>`).join('');
  const sub = $('#careSub', dlg);
  if (n) sub.textContent = tn(n, '{n} spot to tidy up', '{n} spots to tidy up');
  else {
    const now = Date.now();
    const care = habit.care || {};
    const since = total ? now : Math.max(new Date(care.since || 0).getTime(), currentStart(habit));
    const nextIn = Math.max(0, since + (Math.floor((now - since) / WILD_EVERY) + 1) * WILD_EVERY - now);
    const h = Math.floor(nextIn / 3600e3), m = Math.floor((nextIn % 3600e3) / 60000);
    sub.textContent = t('Nothing to trim. New growth in about {time}.', { time: h ? t('{h} h {m} min', { h, m }) : t('{n} min', { n: m }) });
  }
  stage.classList.toggle('groomed', n === 0);
}

function probe(x, y) {
  const hit = document.elementFromPoint(x, y);
  const g = hit && hit.closest && hit.closest('.wild');
  if (!g || g.classList.contains('snipped') || !stage.contains(g)) return;
  const kind = g.dataset.kind;
  if (TOOL_FOR[kind] !== tool) {
    const tip = $('#careTip', dlg);
    tip.textContent = t(WRONG[tool]);
    tip.classList.remove('warn'); void tip.offsetWidth; tip.classList.add('warn');
    g.classList.remove('nope'); void g.getBoundingClientRect(); g.classList.add('nope');
    return;
  }
  g.classList.add('snipped', kind === 'weed' || kind === 'deadleaf' ? 'plucked' : 'cut');
  sound(tool === 'shears' ? 'snip' : 'pluck');
  const k = Number(g.dataset.k);
  left.delete(k);
  pending.add(k);
  update();
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 600);
  if (!left.size && total) {
    $('#careTip', dlg).classList.remove('warn');
    $('#careTip', dlg).textContent = t('Beautifully groomed. Your tree looks like it just left the master’s workshop.');
    opts.celebrate?.(stage);
  }
}

function trail(x, y, reset) {
  const svg = stage.querySelector('.care-trail'); if (!svg) return;
  const r = stage.getBoundingClientRect();
  const pl = svg.querySelector('polyline');
  const pts = reset ? [] : (pl.getAttribute('points') || '').trim().split(' ').filter(Boolean).slice(-12);
  pts.push(`${(x - r.left).toFixed(0)},${(y - r.top).toFixed(0)}`);
  pl.setAttribute('points', pts.join(' '));
  svg.classList.remove('fade'); void svg.getBoundingClientRect(); svg.classList.add('fade');
}

async function flush() {
  clearTimeout(flushTimer);
  if (!pending.size || !habit) return;
  const cut = [...pending];
  pending.clear();
  try { await opts.save(habit.id, cut); } catch { cut.forEach((k) => pending.add(k)); }
}

export function isOpen() { return dlg && dlg.open; }
