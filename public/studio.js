// The styling studio: shape your own tree – prune branches, trim or fill leaf pads, wire branches,
// set the trunk's lean, movement and height, choose a pot. Undo / redo every step, cancel without
// saving, go back to natural growth, or restore any earlier saved version.

import { stageInfo, currentStart, streaksOf, potTierFor, POT_NAMES, cleanStyle, styleIsNatural, MAX_STAGE, PALETTES } from './game.js';
import { renderBonsai, naturalOf } from './bonsai.js';
import { t, tn, locale } from './i18n.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TIPS = {
  prune: 'Tap or swipe through a branch to remove it – its side branches go with it. The crown can be taken off, too.',
  trim: 'Tap a leaf pad to make it smaller. Tap again for even more.',
  grow: 'Tap a leaf pad to let it grow fuller.',
  wire: 'Hold a branch and drag it up or down – the wire keeps it in place as the tree grows.',
};
const tr = (k, v) => t(k, v); // `t` is shadowed by loop variables below
const POT_COLORS = ['#cda476', '#cd774f', '#64625c', '#47669c', '#a9c7b1', '#3b352f'];

let dlg, stage, opts, h = null, style, savedJSON = '', undo = [], redo = [], tool = 'prune', preview = 20;
let stroke = null, wiring = null, rafPending = false, pendingRender = null;

const snap = () => JSON.stringify(style);
const dirty = () => snap() !== savedJSON;

function click() {
  try {
    const ac = (click.ac ||= new (window.AudioContext || window.webkitAudioContext)());
    const len = 0.03, buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 2800; g.gain.value = 0.4;
    src.buffer = buf; src.connect(bp).connect(g).connect(ac.destination); src.start();
  } catch { /* no audio */ }
}

export function initStudio(dialog, options) {
  dlg = dialog;
  opts = options;
  stage = $('#studioStage', dlg);
  dlg.querySelectorAll('[data-stool]').forEach((b) => b.onclick = () => setTool(b.dataset.stool));
  $('#studioUndo', dlg).onclick = doUndo;
  $('#studioRedo', dlg).onclick = doRedo;
  $('#studioReset', dlg).onclick = () => { if (!styleIsNatural(style)) commit(cleanStyle({})); };
  $('#studioSave', dlg).onclick = save;
  $('#studioCancel', dlg).onclick = tryClose;
  $('#studioX', dlg).onclick = tryClose;
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); tryClose(); });
  $('#studioPreview', dlg).oninput = (e) => { preview = +e.target.value; render(); };

  // trunk sliders: live while dragging, one undo step per change
  for (const [name, key, scale] of [['lean', 'lean', 100], ['move', 'move', 100], ['height', 'height', 100]]) {
    const input = $(`#studioSliders [name=${name}]`, dlg);
    let before = null;
    input.addEventListener('pointerdown', () => { before = snap(); });
    input.addEventListener('focus', () => { before ??= snap(); });
    input.addEventListener('input', () => { style[key] = +input.value / scale; render(); });
    input.addEventListener('change', () => { if (before && before !== snap()) { undo.push(before); redo = []; } before = null; render(); });
  }
  $('#studioSliders', dlg).addEventListener('click', (e) => {
    const b = e.target.closest('[data-natural]'); if (!b) return;
    const k = b.dataset.natural;
    if (style[k] !== null) commit({ ...style, [k]: null });
  });

  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  document.addEventListener('keydown', (e) => {
    if (!dlg.open || e.target.closest('input[type=text],textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); }
    const map = { 1: 'prune', 2: 'trim', 3: 'grow', 4: 'wire' };
    if (map[e.key] && !e.ctrlKey && !e.metaKey) setTool(map[e.key]);
  });
}

export function openStudio(habit) {
  h = habit;
  style = cleanStyle(habit.style);
  savedJSON = snap();
  undo = []; redo = [];
  const now = Date.now();
  const cur = stageInfo(now - currentStart(habit)).index;
  preview = Math.max(cur, 12);
  const best = stageInfo(Math.max(...streaksOf(habit, now).map((s) => s.dur))).index;
  h._maxPot = potTierFor(best);
  $('#studioTitle', dlg).textContent = t('Shape “{name}”', { name: habit.name });
  $('#studioSub', dlg).textContent = cur < 9
    ? t('Your tree is still a seedling – you can already plan its future shape.')
    : t('Prune, trim and wire. Your tree keeps your design as it grows.');
  const slider = $('#studioPreview', dlg);
  slider.min = 9; slider.max = MAX_STAGE; slider.value = preview;
  slider.dataset.now = cur;
  setTool('prune');
  render();
  if (!dlg.open) dlg.showModal();
}

function setTool(t) {
  tool = t;
  dlg.querySelectorAll('[data-stool]').forEach((b) => b.classList.toggle('on', b.dataset.stool === t));
  stage.dataset.tool = t;
  $('#studioTip', dlg).textContent = tr(TIPS[t]);
}

function commit(next) {
  const before = snap();
  style = cleanStyle(next);
  if (snap() !== before) { undo.push(before); redo = []; }
  render();
}
function doUndo() { if (!undo.length) return; redo.push(snap()); style = JSON.parse(undo.pop()); render(); }
function doRedo() { if (!redo.length) return; undo.push(snap()); style = JSON.parse(redo.pop()); render(); }

function render() {
  if (!h) return;
  const cur = +$('#studioPreview', dlg).dataset.now;
  stage.innerHTML = renderBonsai(h.id, preview, h.palette, { style, title: h.name, season: undefined });
  $('#studioStageNo', dlg).textContent = preview === cur ? t('{n} · today', { n: preview }) : preview > cur ? t('{n} · in the future', { n: preview }) : `${preview}`;
  const sl = $('#studioSliders', dlg);
  const nat = naturalOf(h.id);
  sl.querySelector('[name=lean]').value = Math.round((style.lean ?? nat.lean) * 100);
  sl.querySelector('[name=move]').value = Math.round((style.move ?? nat.move) * 100);
  sl.querySelector('[name=height]').value = Math.round((style.height ?? 1) * 100);
  for (const k of ['lean', 'move', 'height']) sl.querySelector(`[data-natural=${k}]`).hidden = style[k] === null;
  // pots the tree has already earned
  $('#studioPots', dlg).innerHTML = `<button class="pot-chip ${style.pot === null ? 'on' : ''}" data-pot="auto"><i style="background:linear-gradient(135deg,#cda476,#47669c)"></i>${t('Grows with the tree')}</button>` +
    POT_NAMES.map((n, t) => {
      const ok = t <= h._maxPot;
      return `<button class="pot-chip ${style.pot === t ? 'on' : ''}" data-pot="${t}" ${ok ? '' : 'disabled'} title="${esc(ok ? tr(n) : tr('Reached at a later stage'))}"><i style="background:${POT_COLORS[t]}"></i>${esc(tr(n))}</button>`;
    }).join('');
  $('#studioPots', dlg).querySelectorAll('[data-pot]:not([disabled])').forEach((b) => b.onclick = () => commit({ ...style, pot: b.dataset.pot === 'auto' ? null : +b.dataset.pot }));
  // earlier saved versions
  const hist = (h.styleHistory || []).slice(-6).reverse();
  $('#studioHistory', dlg).innerHTML = hist.length
    ? `<span class="studio-label">${t('Earlier versions · tap to restore')}</span><div class="hist">${hist.map((v, i) =>
      `<button class="hist-item" data-hist="${i}" title="${esc(t('Saved {date}', { date: new Date(v.at).toLocaleString(locale()) }))}">${renderBonsai(h.id, preview, h.palette, { style: v.style, backdrop: false })}<small>${new Date(v.at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}</small></button>`).join('')}</div>`
    : '';
  $('#studioHistory', dlg).querySelectorAll('[data-hist]').forEach((b) => b.onclick = () => commit(hist[+b.dataset.hist].style));
  // summary + buttons
  const n = style.cut.length, p = Object.keys(style.pad).length, w = Object.keys(style.wire).length;
  $('#studioSummary', dlg).textContent = styleIsNatural(style) ? t('Natural growth – nothing changed yet.')
    : [n && t('{n} pruned', { n }), p && tn(p, '{n} pad shaped', '{n} pads shaped'), w && t('{n} wired', { n: w }), style.lean !== null && t('trunk lean'), style.move !== null && t('movement'), style.height !== null && t('height'), style.pot !== null && t(POT_NAMES[style.pot])]
      .filter(Boolean).join(' · ');
  $('#studioUndo', dlg).disabled = !undo.length;
  $('#studioRedo', dlg).disabled = !redo.length;
  $('#studioReset', dlg).disabled = styleIsNatural(style);
  $('#studioSave', dlg).disabled = !dirty();
}

function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; render(); });
}

// ---------- pointer tools ----------
function partAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const g = el && el.closest && el.closest('[data-part]');
  return g && stage.contains(g) ? g.dataset.part : null;
}

function onDown(e) {
  e.preventDefault();
  stage.setPointerCapture(e.pointerId);
  const part = partAt(e.clientX, e.clientY);
  if (tool === 'wire') {
    if (!part || part === 'apex') { $('#studioTip', dlg).textContent = t('Hold one of the side branches – the crown stays upright.'); return; }
    const id = part.replace(/f\d$/, '');
    wiring = { id, y0: e.clientY, a0: style.wire[id] || 0, before: snap() };
    stage.classList.add('wiring');
    return;
  }
  stroke = { before: snap(), seen: new Set(), last: [e.clientX, e.clientY] };
  applyAt(e.clientX, e.clientY);
}

function onMove(e) {
  if (wiring) {
    const scale = 200 / stage.getBoundingClientRect().height;
    const a = Math.max(-45, Math.min(45, Math.round(wiring.a0 + (wiring.y0 - e.clientY) * scale * 0.9)));
    if ((style.wire[wiring.id] || 0) !== a) {
      style.wire = { ...style.wire, [wiring.id]: a };
      if (!a) delete style.wire[wiring.id];
      scheduleRender();
    }
    return;
  }
  if (!stroke) return;
  const [x0, y0] = stroke.last, dx = e.clientX - x0, dy = e.clientY - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
  for (let i = 1; i <= n; i++) applyAt(x0 + (dx * i) / n, y0 + (dy * i) / n);
  stroke.last = [e.clientX, e.clientY];
}

function onUp() {
  stage.classList.remove('wiring');
  if (wiring) {
    if (wiring.before !== snap()) { undo.push(wiring.before); redo = []; }
    wiring = null;
    render();
    return;
  }
  if (!stroke) return;
  if (stroke.before !== snap()) { undo.push(stroke.before); redo = []; }
  stroke = null;
  clearTimeout(pendingRender);
  pendingRender = setTimeout(render, 380);
}

function applyAt(x, y) {
  const part = partAt(x, y);
  if (!part || stroke.seen.has(part)) return;
  stroke.seen.add(part);
  if (tool === 'prune') {
    if (style.cut.includes(part)) return;
    style.cut = [...style.cut, part];
    // let the pruned branch (and its side branches) drop
    stage.querySelectorAll(`[data-part="${part}"], [data-part^="${part}f"]`).forEach((el) => el.classList.add('pruned'));
    click();
    clearTimeout(pendingRender);
    pendingRender = setTimeout(render, 420);
  } else {
    const f = tool === 'trim' ? 0.86 : 1.14;
    const v = Math.max(0.4, Math.min(1.4, (style.pad[part] ?? 1) * f));
    style.pad = { ...style.pad, [part]: Math.round(v * 100) / 100 };
    click();
    render();
  }
}

// ---------- save / close ----------
async function save() {
  if (!dirty()) return;
  $('#studioSave', dlg).disabled = true;
  try {
    await opts.save(h.id, style);
    savedJSON = snap();
    dlg.close();
  } catch (e) {
    $('#studioTip', dlg).textContent = t('Could not save: {msg}', { msg: e.message });
    $('#studioSave', dlg).disabled = false;
  }
}

function tryClose() {
  if (dirty() && !confirm(t('Discard your changes? The tree keeps its last saved shape.'))) return;
  dlg.close();
}

export const studioPalette = (h) => PALETTES[h.palette] || PALETTES.moss;
