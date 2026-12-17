// The start page – the hub. First a look through open shōji doors into the garden as it is right now
// (light, weather, every tree and decoration), with sandals ready on the step. Below: what wants
// attention today, every good habit to water in one tap, and every tree with its running streak.
// Almost everything here leads into the garden or onto the workbench.

import { stageInfo, currentStart, wildOf, goodStats, dayKey, riskOf, riskWindow, ordersOf, orderAt, SHAPES, ACHIEVEMENTS, eventActive, EVENTS, jarOf, nextGoal, DAY, MIN } from './game.js';
import { renderBonsai } from './bonsai.js';
import { renderPlant } from './plants.js';
import { renderItem } from './items.js';
import { t, tn, U, locale } from './i18n.js';
import { weatherLabel } from './sky.js';
import { cleanDays, allStreaks } from './stats.js';
import * as Garden from './garden.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let root = null, act = {}, st = null;
let minute = -1, doorsPlayed = false, entering = false, justWatered = null, pressing = false;

export function initHub(el, actions) {
  root = el;
  act = actions;
  root.addEventListener('click', onClick);
  // never redraw under a finger or a mouse button that is about to click
  root.addEventListener('pointerdown', () => { pressing = true; });
  window.addEventListener('pointerup', () => { setTimeout(() => { pressing = false; }, 0); });
  window.addEventListener('pointercancel', () => { pressing = false; });
}

// ---------- small helpers ----------
function timerHTML(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const y = Math.floor(s / (365 * 86400)), d = Math.floor((s % (365 * 86400)) / 86400);
  const h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const u = (v, l) => `${v}<span class="u">${l}</span>`;
  if (y) return u(y, U('y')) + u(d, U('d')) + u(pad2(h), U('h'));
  if (d) return u(d, U('d')) + u(pad2(h), U('h')) + u(pad2(m), U('m'));
  return u(pad2(h), U('h')) + u(pad2(m), U('m')) + u(pad2(sec), U('s'));
}
function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d >= 1) return `${d}${U('d')} ${h}${U('h')}`;
  if (h >= 1) return `${h}${U('h')} ${pad2(m)}${U('m')}`;
  return `${Math.max(1, m)}${U('m')}`;
}
// "21 days" for sentences; since = the German dative ("seit 21 Tagen")
function spanText(ms, since = false) {
  const m = Math.floor(ms / MIN), h = Math.floor(m / 60), d = Math.floor(h / 24);
  const x = since ? '|since' : '';
  if (d >= 1) return tn(d, '{n} day' + x, '{n} days' + x);
  if (h >= 1) return tn(h, '{n} hour' + x, '{n} hours' + x);
  return tn(Math.max(1, m), '{n} minute' + x, '{n} minutes' + x);
}
const hh = (h) => `${pad2(h)}:00`;
const money = (v) => new Intl.NumberFormat(locale() || 'en', { style: 'currency', currency: (st && st.currency) || 'EUR', maximumFractionDigits: v < 100 ? 2 : 0 }).format(v);
const plantDone = (g, today) => { const s = goodStats(g, today); return s.doneToday || (s.unit === 'week' && s.met); };

// a small torii: "show it in the garden"
const GATE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.2c3 .9 15 .9 18 0M4.8 9.4h14.4M7.4 7.3V20M16.6 7.3V20M10.2 9.4v2.6M13.8 9.4v2.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
// geta – wooden sandals with vermilion straps, waiting on the step
const GETA_ONE = `<rect x="-9" y="-16" width="18" height="34" rx="6" fill="#5e4430"/><rect x="-9" y="-19" width="18" height="34" rx="6" fill="#cf9f69"/>
    <rect x="-6.5" y="-16.5" width="13" height="29" rx="4.5" fill="#dcb17d"/>
    <path d="M0 -12 L-8 3 M0 -12 L8 3" fill="none" stroke="#c8452c" stroke-width="3.4" stroke-linecap="round"/><circle cx="0" cy="-12" r="2.2" fill="#a8341f"/>`;
const GETA = `<svg viewBox="0 0 120 60" aria-hidden="true">
  <ellipse cx="60" cy="45" rx="56" ry="13" fill="#a59d8d"/><ellipse cx="60" cy="42" rx="53" ry="11" fill="#bdb5a5"/>
  <g transform="translate(46 34) rotate(-10) scale(1 .8)">${GETA_ONE}</g>
  <g transform="translate(74 35) rotate(9) scale(1 .8)">${GETA_ONE}</g>
</svg>`;

// ---------- what the page says ----------
function greeting(now) {
  const h = new Date(now).getHours();
  return h >= 5 && h < 11 ? t('Good morning') : h >= 11 && h < 17 ? t('Good afternoon') : h >= 17 && h < 22 ? t('Good evening') : t('Good night');
}
function dayLine(now) {
  const day = new Intl.DateTimeFormat(locale() || 'en', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const sk = Garden.skyInfo(), w = sk && sk.wx && sk.weather;
  if (!w) return day;
  const temp = w.temp !== null && w.temp !== undefined ? `, ${Math.round(w.temp)} °C` : '';
  return t('{day} – in the garden: {weather}', { day, weather: t(weatherLabel(w.code)) + temp });
}
function statusLine(now) {
  const trees = st.habits, plants = st.good || [], today = dayKey(new Date(now)), out = [];
  if (!trees.length && !plants.length) return t('Your garden is still empty. Plant a tree for a habit you want to let go of – it grows with every moment you stay away.');
  if (trees.length === 1) out.push(t('“{name}” has been growing for {time}.', { name: trees[0].name, time: spanText(now - currentStart(trees[0]), true) }));
  else if (trees.length) {
    const best = trees.map((h) => ({ h, ms: now - currentStart(h) })).sort((a, b) => b.ms - a.ms)[0];
    out.push(tn(trees.length, 'One tree is growing.', '{n} trees are growing.'), t('“{name}” has held out the longest: {time}.', { name: best.h.name, time: spanText(best.ms) }));
  }
  const jar = jarOf(st, now);
  if (jar.balance >= 1) out.push(t('Your savings jar holds {money}.', { money: money(jar.balance) })); // the same jar as the savings goals
  if (plants.length) {
    const open = plants.filter((g) => !plantDone(g, today)).length;
    out.push(open ? tn(open, 'One plant is still waiting for water today.', '{n} plants are still waiting for water today.') : t('All plants are watered for today.'));
  }
  return out.join(' ');
}

// what wants attention: most urgent first, five at most
function tasks(now) {
  const out = [];
  for (const h of st.habits) {
    const w = riskWindow(riskOf(h, now), now);
    if (!w || now < w.start - 30 * MIN || now >= w.end) continue;
    const plan = (h.plans || [])[0];
    out.push({
      icon: '⏳',
      text: now < w.start ? t('“{name}”: from {time} it often gets hard.', { name: h.name, time: hh(new Date(w.start).getHours()) }) : t('“{name}”: this is often a hard time.', { name: h.name }),
      sub: plan ? t('Your plan: if {if}, then {then}.', { if: plan.if || t('the craving comes'), then: plan.then }) : '',
      action: plan ? [t('Breathe'), 'sos', h.id] : [t('Make a plan'), 'plan', h.id],
    });
  }
  const wild = st.habits.map((h) => ({ h, n: wildOf(h, now).length })).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n);
  if (wild.length) {
    out.push({ icon: '✂', text: wild.length === 1 ? t('“{name}” is growing wild – time for some care.', { name: wild[0].h.name })
      : t('{n} trees are growing wild – “{name}” the most.', { n: wild.length, name: wild[0].h.name }), action: [t('Care'), 'care', wild[0].h.id] });
  }
  const o = ordersOf(st.stats, now);
  if (o.waiting > 0) {
    const { visitor, shape } = orderAt(o.serial);
    out.push({ art: renderItem(visitor.id), text: t('{visitor} would like {a_shape}', { visitor: t(visitor.name), a_shape: t(SHAPES[shape].a) }) + '.', action: [t('Help'), 'order'] });
  }
  for (const g of (st.goals || []).filter((x) => x.reachedAt && !x.redeemedAt)) out.push({ icon: '🏮', text: t('Savings goal reached: {goal}.', { goal: g.name }), action: [t('Open'), 'goals'] });
  const fresh = Garden.newItemsCount(st.achievements);
  if (fresh) out.push({ icon: '✦', text: tn(fresh, 'A new decoration is waiting for its place.', '{n} new decorations are waiting for their place.'), action: [t('Place it'), 'arrange'] });
  const ev = eventActive(new Date(now));
  if (ev) {
    const [m, d] = EVENTS[ev].to, end = new Intl.DateTimeFormat(locale() || 'en', { day: 'numeric', month: 'long' }).format(new Date(2000, m - 1, d));
    out.push({ icon: '🎐', text: t('{event} in the garden – until {date}.', { event: t(EVENTS[ev].name), date: end }), action: [t('Look'), 'enter'] });
  }
  // the next stage that is close – something to look forward to
  const soon = st.habits.map((h) => ({ h, info: stageInfo(now - currentStart(h)) })).filter((x) => x.info.next && x.info.remaining < 12 * 3600e3)
    .sort((a, b) => a.info.remaining - b.info.remaining)[0];
  if (soon) out.push({ icon: '🌱', text: t('“{name}” becomes “{stage}” in {time}.', { name: soon.h.name, stage: t(soon.info.next.name), time: countdown(soon.info.remaining) }), action: [t('Look'), 'bench', soon.h.id] });
  return out.slice(0, 5);
}

// ---------- drawing ----------
export function renderHub(state) {
  st = state;
  if (!root) return;
  if (!st.settings) { root.innerHTML = ''; return; } // not loaded yet: nothing rather than an empty garden
  const now = Date.now();
  minute = Math.floor(now / MIN);
  const keep = document.activeElement && root.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  const today = dayKey(new Date(now));
  const trees = st.habits, plants = st.good || [];
  const empty = !trees.length && !plants.length;
  const list = tasks(now);

  const plantsHTML = plants.map((g) => {
    const s = goodStats(g, today), done = plantDone(g, today);
    const status = s.unit === 'week' ? t('{n} of {m} this week', { n: s.periodDone, m: s.target })
      : s.streak ? tn(s.streak, '{n} day in a row', '{n} days in a row') : t('Today is a good day to start.');
    return `<li class="hp${done ? ' done' : ''}${justWatered === g.id ? ' drink' : ''}">
      <span class="hp-art">${renderPlant(g.id, g.plant, s.grow.index, { backdrop: false, zoom: true, fresh: s.fresh, watered: s.doneToday })}</span>
      <button type="button" class="hp-text" data-k="pb:${esc(g.id)}" data-act="bench" data-id="${esc(g.id)}"><b>${esc(g.name)}</b><span>${esc(status)}</span></button>
      <button type="button" class="hp-water${s.doneToday ? ' on' : ''}" data-k="pw:${esc(g.id)}" data-act="water" data-id="${esc(g.id)}" aria-pressed="${s.doneToday}"
        ${s.doneToday ? `title="${esc(t('Tap again to undo'))}"` : ''}>${s.doneToday ? `✓ ${t('Watered')}` : `💧 ${t('Water')}`}</button>
    </li>`;
  }).join('');
  justWatered = null;

  const tasksHTML = list.length ? `<ul class="hub-tasks">${list.map((x, i) => `<li>
      <span class="ht-ico" aria-hidden="true">${x.art ? `<span class="ht-icoart">${x.art}</span>` : x.icon}</span>
      <span class="ht-say">${esc(x.text)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>
      <button type="button" data-k="t:${i}" data-act="${x.action[1]}" ${x.action[2] ? `data-id="${esc(x.action[2])}"` : ''}>${esc(x.action[0])}</button></li>`).join('')}</ul>`
    : `<p class="hub-calm">${t('All is calm in the garden.')}</p>`;

  const treesHTML = trees.map((h) => {
    const ms = now - currentStart(h), info = stageInfo(ms), wild = wildOf(h, now);
    return `<li class="hb" data-stage="${info.index}">
      <button type="button" class="hb-main" data-k="tb:${esc(h.id)}" data-act="bench" data-id="${esc(h.id)}">
        <span class="hb-art">${renderBonsai(h.id, info.index, h.palette, { backdrop: false, zoom: true, wild, style: h.style })}${wild.length >= 3 ? `<i class="hb-badge">✂</i>` : ''}</span>
        <span class="hb-text"><b>${esc(h.name)}</b>
          <span class="hb-stage">${esc(t('Stage {n}', { n: info.index }))}: ${esc(t(info.name))}</span>
          <span class="hb-bar"><i style="width:${(info.progress * 100).toFixed(1)}%"></i></span>
          <span class="hb-next">${esc(info.next ? t('{stage} in {time}', { stage: t(info.next.name), time: countdown(info.remaining) }) : t('Fully grown – eternal'))}</span></span>
        <span class="hb-timer timer" data-since="${currentStart(h)}">${timerHTML(ms)}</span>
      </button>
      <button type="button" class="hb-garden" data-k="tg:${esc(h.id)}" data-act="focus" data-id="${esc(h.id)}" title="${esc(t('Show in the garden'))}" aria-label="${esc(t('Show “{name}” in the garden', { name: h.name }))}">${GATE}</button>
    </li>`;
  }).join('');

  // ways to the other rooms, each with a glance at what is inside
  const y = new Date(now).getFullYear(), mo = new Date(now).getMonth();
  const month = cleanDays(trees, { from: new Date(y, mo, 1).getTime(), to: new Date(y, mo + 1, 1).getTime() }, now);
  const pressed = allStreaks(trees, now).filter((s) => !s.running && s.dur >= DAY).length;
  const nAch = Object.keys(st.achievements || {}).length;
  const monthName = new Intl.DateTimeFormat(locale() || 'en', { month: 'long' }).format(now);
  const ways = [
    { act: 'view', id: 'calendar', title: t('Calendar'), sub: trees.length && month.days ? t('{month}: {n} of {total} days without a slip', { month: monthName, n: month.clean, total: month.days }) : t('Every day at a glance') },
    { act: 'view', id: 'achievements', title: t('Achievements'), sub: t('{n} of {m} unlocked', { n: nAch, m: ACHIEVEMENTS.length }) },
    { act: 'view', id: 'insights', title: t('Insights'), sub: t('Patterns, streaks and months') },
    { act: 'herbarium', title: t('Herbarium'), sub: pressed ? tn(pressed, '{n} pressed streak', '{n} pressed streaks') : t('Streaks of a day or more are kept here') },
  ];
  if ((st.goals || []).length || trees.some((h) => h.costPerDay > 0)) {
    const next = nextGoal(st, now);
    ways.push({ act: 'goals', title: t('Savings goals'), sub: next ? t('{goal}: {pct} %', { goal: next.g.name, pct: Math.floor(next.p.share * 100) }) : t('Light the wish lantern') });
  }

  root.innerHTML = `<div class="hub${empty ? ' is-empty' : ''}">
    <div class="hub-hello">
      <div class="hub-hi"><h2>${esc(greeting(now))}</h2><p class="hub-day">${esc(dayLine(now))}</p></div>
      <p class="hub-status">${esc(statusLine(now))}</p>
    </div>
    <div class="hub-top${empty ? ' one' : ''}">
    <div class="hub-engawa">
      <div class="hub-beam" aria-hidden="true"></div>
      <button type="button" class="hub-window${doorsPlayed || reduced() ? '' : ' closed'}" data-k="win" data-act="enter" aria-label="${esc(t('Enter the garden'))}">
        <span class="hub-garden">${Garden.postcard()}</span>
        <span class="shoji l" aria-hidden="true"></span><span class="shoji r" aria-hidden="true"></span>
      </button>
      <div class="hub-sill">
        <span class="hub-geta" aria-hidden="true">${GETA}</span>
        ${empty ? `<button type="button" class="primary" data-k="plant" data-act="plant">${t('+ Plant a tree')}</button>`
          : `<button type="button" class="primary hub-enter" data-k="enter" data-act="enter">${t('Enter the garden')}</button>`}
      </div>
    </div>
    ${empty ? '' : `<section class="hub-today hub-panel" aria-labelledby="hubToday">
        <h3 id="hubToday">${t('Today')}</h3>
        ${plants.length ? `<ul class="hub-plants">${plantsHTML}</ul>` : `<p class="hub-calm">${t('No good habit yet.')} <button type="button" class="link" data-k="plantgood" data-act="plantgood">${t('Grow one')}</button></p>`}
        <h4>${t('Waiting in the garden')}</h4>
        ${tasksHTML}
      </section>`}
    </div>
    ${empty ? '' : `${trees.length ? `<section class="hub-trees hub-panel" aria-labelledby="hubTrees">
        <h3 id="hubTrees">${t('Your trees')}</h3>
        <ul>${treesHTML}</ul>
      </section>` : ''}
    <nav class="hub-ways" aria-label="${esc(t('More of the garden'))}">${ways.map((w) => `<button type="button" class="ema" data-k="w:${w.title}" data-act="${w.act}" ${w.id ? `data-id="${w.id}"` : ''}>
      <b>${esc(w.title)}</b><span>${esc(w.sub)}</span></button>`).join('')}</nav>`}
  </div>`;
  if (keep) root.querySelector(`[data-k="${CSS.escape(keep)}"]`)?.focus();
}

// called when the start page comes into view: the doors slide open once per visit
export function onShow() {
  if (!root) return;
  const win = root.querySelector('.hub-window');
  if (!win || doorsPlayed) return;
  doorsPlayed = true;
  if (reduced()) { win.classList.remove('closed'); return; }
  win.classList.add('closed');
  void win.offsetWidth;
  setTimeout(() => win.classList.remove('closed'), 420);
}

// every second: the timers; every minute (or when a tree grows a stage): everything else
export function tickHub(now, visible) {
  if (!root || !st) return;
  if (Math.floor(now / MIN) !== minute) {
    if (!visible) minute = Math.floor(now / MIN);
    else if (!pressing && !entering) renderHub(st);
    return;
  }
  if (!visible) return;
  for (const li of root.querySelectorAll('.hb')) {
    const el = li.querySelector('.hb-timer'), since = Number(el.dataset.since);
    if (stageInfo(now - since).index !== Number(li.dataset.stage) && !pressing && !entering) { renderHub(st); return; }
    el.innerHTML = timerHTML(now - since);
  }
}

// ---------- actions ----------
async function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || !root.contains(b)) return;
  const id = b.dataset.id, a = b.dataset.act;
  if (a === 'enter') return enter();
  if (a === 'water') {
    const g = (st.good || []).find((x) => x.id === id);
    if (!g) return;
    const done = goodStats(g, dayKey()).doneToday;
    if (!done && !reduced()) justWatered = g.id;
    return act.water(g, !done);
  }
  if (a === 'view') return act.go(id);
  const fn = { bench: act.bench, focus: act.focus, sos: act.sos, plan: act.plan, care: act.care, order: act.order, goals: act.goals, arrange: act.arrange, herbarium: act.herbarium, plant: () => act.plant('quit'), plantgood: () => act.plant('good') }[a];
  if (fn) fn(id);
}

// into the garden: the doors slide all the way open, then the window grows into the garden
export async function enter() {
  if (entering) return;
  const win = root && root.querySelector('.hub-window');
  if (!win || reduced()) { act.go('garden'); return; }
  entering = true;
  win.classList.remove('closed');
  win.classList.add('opening');
  await sleep(280);
  const frame = document.querySelector('#view-garden .g-frame');
  if (document.startViewTransition && frame) {
    win.style.viewTransitionName = 'garden-window';
    const tr = document.startViewTransition(() => {
      win.style.viewTransitionName = '';
      frame.style.viewTransitionName = 'garden-window';
      act.go('garden');
    });
    try { await tr.finished; } catch { /* skipped */ }
    frame.style.viewTransitionName = '';
  } else {
    root.classList.add('leaving');
    await sleep(260);
    act.go('garden');
    root.classList.remove('leaving');
  }
  win.classList.remove('opening');
  entering = false;
}
