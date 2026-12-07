import {
  STAGES, MAX_STAGE, stageInfo, PALETTES, ITEMS, ACHIEVEMENTS, CATS, context, progress,
  newlyUnlocked, unlockedPalettes, achievementFor, streaksOf, currentStart, DAY, HOUR, MIN, SCENES, wildOf, WILD_MAX,
} from './game.js';
import { sceneThumb } from './scenes.js';
import * as Care from './care.js';
import { renderBonsai } from './bonsai.js';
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

function setState(s) {
  state = { habits: s.habits || [], garden: s.garden || { items: [], trees: {}, streams: [] }, achievements: s.achievements || {}, stats: s.stats || { trims: 0, careDays: [] } };
  Garden.initSeen(state.achievements);
  renderTrees();
  Garden.updateGarden(state);
  if (view === 'achievements') renderAchievements();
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
  if (v === 'garden') Garden.onShow();
}

function updateBadges() {
  const n = Object.keys(state.achievements).length;
  $('#achCount').textContent = `${n}/${ACHIEVEMENTS.length}`;
  $('.tab[data-view=garden] .dot').hidden = Garden.newItemsCount(state.achievements) === 0;
}

// ---------- trees view ----------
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
  $('.empty', wrap)?.remove();
  const ids = new Set(state.habits.map((h) => h.id));
  for (const [id, c] of cards) if (!ids.has(id)) { c.el.remove(); cards.delete(id); }
  state.habits.forEach((h) => {
    let c = cards.get(h.id);
    if (!c) {
      const el = document.createElement('article');
      el.className = 'card new';
      el.innerHTML = `<button class="scene" aria-label="Open"></button>
        <div class="meta">
          <h3></h3>
          <div class="timer"></div>
          <div class="stage"><b class="lvl"></b><span class="sname"></span></div>
          <div class="bar"><i></i></div>
          <div class="next"></div>
          <div class="card-actions"><button class="care-btn" title="Care for this tree"></button><button class="slip">I slipped</button></div>
        </div>`;
      el.querySelector('.scene').onclick = () => openDetail(h.id);
      el.querySelector('.slip').onclick = () => openRelapse(h.id);
      el.querySelector('.care-btn').onclick = () => openCareFor(h.id);
      el.addEventListener('animationend', (e) => { if (e.target === el) el.classList.remove('new'); });
      c = { el, stage: -1, pal: '' };
      cards.set(h.id, c);
    }
    wrap.appendChild(c.el);
    c.el.querySelector('h3').textContent = h.name;
    c.el.querySelector('.scene').setAttribute('aria-label', `Open ${h.name}`);
    c.key = '';
  });
  tick();
}

function updateCard(h, now) {
  const c = cards.get(h.id);
  if (!c || c.busy) return;
  const ms = now - currentStart(h);
  const info = stageInfo(ms);
  const wild = wildOf(h, now);
  const key = `${info.index}:${h.palette}:${wild.join(',')}`;
  if (c.key !== key) {
    c.el.querySelector('.scene').innerHTML = renderBonsai(h.id, info.index, h.palette, { title: h.name, wild });
    c.key = key;
    const btn = c.el.querySelector('.care-btn');
    btn.textContent = wild.length ? `✂ Care · ${wild.length}` : '✂ Groomed';
    btn.classList.toggle('needs', wild.length >= 3);
  }
  c.el.querySelector('.timer').innerHTML = timerHTML(ms);
  c.el.querySelector('.lvl').textContent = `Stage ${info.index}`;
  c.el.querySelector('.sname').textContent = info.name;
  c.el.querySelector('.bar > i').style.width = (info.progress * 100).toFixed(2) + '%';
  c.el.querySelector('.next').textContent = info.next ? `${info.next.name} in ${countdown(info.remaining)}` : 'Fully grown – eternal';
}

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

// ---------- the clock ----------
function tick() {
  const now = Date.now();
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
    art: renderBonsai(h.id, idx, h.palette, { backdrop: false, zoom: true }),
    title: `${h.name} grew`,
    text: `Stage ${idx} · ${STAGES[idx].name}`,
    small: true,
  });
  const c = cards.get(h.id);
  if (c) {
    c.el.classList.remove('levelup'); void c.el.offsetWidth; c.el.classList.add('levelup');
    confetti(c.el.querySelector('.scene'), [pal.light, pal.mid, pal.accent, '#e6b84a']);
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
  $('#relapseDlg').showModal();
}

$('#relapseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    const s = await api(`habits/${relapseId}/relapses`, { method: 'POST', body: { at: new Date(f.at.value).toISOString(), note: f.note.value } });
    $('#relapseDlg').close();
    if ($('#detailDlg').open) $('#detailDlg').close();
    // let the leaves fall first
    const c = cards.get(relapseId);
    const svgs = [c?.el.querySelector('.scene svg'), Garden.treeSvg(relapseId)].filter(Boolean);
    if (svgs.length) {
      if (c) c.busy = true;
      Garden.setBusy(relapseId, true);
      svgs.forEach((svg) => svg.classList.add('falling'));
      await new Promise((r) => setTimeout(r, 1600));
      if (c) c.busy = false;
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
        ${log.length ? `<ul class="log">${log.map((r) => `<li><div><div class="when">${dateFmt.format(new Date(r.at))}</div>${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}</div>
          <button data-del-relapse="${r.id}" title="Remove this entry" aria-label="Remove">×</button></li>`).join('')}</ul>`
          : `<p class="muted">None yet. Tracking since ${dateFmt.format(new Date(h.startedAt))}.</p>`}
      </div>
    </div>
    <div class="section-title">Growth path · best ever: stage ${bestStage}</div>
    <div class="path" id="dPath"></div>
    <div class="buttons" style="justify-content:space-between">
      <div><button class="link" id="dDelete">Remove tree</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="dEdit">Edit</button><button id="dCare">✂ Care</button><button class="danger" id="dRelapse">I slipped</button></div>
    </div>`;

  $('#dEdit').onclick = () => openHabitForm(id);
  $('#dRelapse').onclick = () => openRelapse(id);
  $('#dCare').onclick = () => { $('#detailDlg').close(); openCareFor(id); };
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
  const key = h.palette + info.index;
  const d = $('#detail');
  const wild = wildOf(h, now);
  if (d.dataset.key !== key + wild.join(',')) { $('#detailTree').innerHTML = renderBonsai(h.id, info.index, h.palette, { title: h.name, wild }); d.dataset.key = key + wild.join(','); }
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
      ${renderBonsai(h.id, i, h.palette, { backdrop: false, zoom: true })}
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

Garden.initGarden($('#view-garden'), {
  onTree: (id) => openDetail(id),
  onPlant: () => openHabitForm(),
  onSeen: () => updateBadges(),
  save: async (garden) => {
    try { setState(await api('garden', { method: 'PUT', body: garden })); } catch (err) { alertSoft(err.message); }
  },
});

(async function init() {
  go(['garden', 'trees', 'achievements'].includes(view) ? view : 'garden');
  const s = await api('session');
  currency = s.currency || 'EUR';
  $$('.cur').forEach((el) => { el.textContent = currency; });
  $('#logoutBtn').hidden = !s.authRequired;
  if (s.authRequired && !s.authed) return showLogin();
  await refresh();
  Garden.onShow();
})();
