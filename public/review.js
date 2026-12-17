// Year in review: a page to leaf through – longest streak, money kept, time reclaimed, the year
// day by day, achievements – and a time-lapse of a tree growing from seed to today, shaping included.
import { STAGES, MAX_STAGE, stageInfo, streaksOf, currentStart, DAY, HOUR, ACHIEVEMENTS, seasonOf, GROW, growInfo, dayKey, addDays, parseDay, weekOf } from './game.js';
import { renderBonsai } from './bonsai.js';
import { renderPlant } from './plants.js';
import { buildIndex } from './calendar.js';
import { t, tn, nf, locale } from './i18n.js';
import { cleanDays } from './stats.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ts = (d) => new Date(d).getTime();
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// which year to look back on: in January still the one that just ended
export const reviewYear = (now = new Date()) => (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());
// the reminder ribbon shows from 1 December until the end of January
export const reviewSeason = (now = new Date()) => now.getMonth() === 11 || now.getMonth() === 0;

export function hasYear(state, year, now = Date.now()) {
  const end = new Date(year + 1, 0, 1).getTime();
  return state.habits.some((h) => ts(h.startedAt) < end) || (state.good || []).some((g) => ts(g.createdAt || now) < end || (g.checks || []).some((k) => k.startsWith(year + '-')));
}
export function yearsOf(state, now = Date.now()) {
  const starts = [...state.habits.map((h) => ts(h.startedAt)), ...(state.good || []).map((g) => ts(g.createdAt || now))];
  if (!starts.length) return [];
  const first = new Date(Math.min(...starts)).getFullYear(), last = new Date(now).getFullYear();
  const out = [];
  for (let y = first; y <= last; y++) if (hasYear(state, y, now)) out.push(y);
  return out;
}

// ---------- numbers ----------
function bestRun(g, checks) {
  if (g.per === 'week') {
    const target = Math.max(1, Math.min(7, g.times || 1)), count = {};
    for (const k of checks) { const w = weekOf(k); count[w] = (count[w] || 0) + 1; }
    const weeks = Object.keys(count).filter((w) => count[w] >= target).sort();
    let run = 0, best = 0, prev = null;
    for (const w of weeks) { run = prev && addDays(prev, 7) === w ? run + 1 : 1; prev = w; best = Math.max(best, run); }
    return { n: best, unit: 'week' };
  }
  let run = 0, best = 0, prev = null;
  for (const k of checks) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; prev = k; best = Math.max(best, run); }
  return { n: best, unit: 'day' };
}

export function yearStats(state, year, now = Date.now()) {
  const Y0 = new Date(year, 0, 1).getTime(), Y1 = Math.min(new Date(year + 1, 0, 1).getTime(), now);
  const clip = (a, b) => Math.max(0, Math.min(b, Y1) - Math.max(a, Y0));
  const inYear = (x) => x >= Y0 && x < Y1;
  const S = {
    year, Y0, Y1, whole: Y1 >= new Date(year + 1, 0, 1).getTime(),
    trees: 0, newTrees: 0, plants: 0, newPlants: 0,
    best: null, money: 0, minutes: 0, cleanMs: 0, slips: 0, comebacks: 0, stagesUp: 0, top: null,
    monthSlips: Array(12).fill(0), monthTracked: Array(12).fill(false), quiet: null,
    checks: 0, plantBest: null, plantTop: null, ach: [], careDays: 0, orders: 0, stars: 0, urges: 0, what: [],
  };
  const W = new Map(); // what the slips were, in the user's own words
  for (const h of state.habits) {
    const start = ts(h.startedAt);
    if (start >= Y1) continue;
    S.trees++;
    if (start >= Y0) S.newTrees++;
    let mine = 0;
    streaksOf(h, now).forEach((s, i) => {
      const d = clip(s.start, s.end);
      mine += d;
      if (d > 0 && (!S.best || d > S.best.dur)) S.best = { h, dur: d, from: Math.max(s.start, Y0), to: Math.min(s.end, Y1), running: s.end >= now };
      if (i > 0 && inYear(s.start)) {
        S.slips++;
        S.monthSlips[new Date(s.start).getMonth()]++;
        if (s.dur >= 7 * DAY) S.comebacks++;
      }
      for (let k = 1; k <= MAX_STAGE; k++) {
        const at = s.start + STAGES[k].at;
        if (at >= s.end || at >= Y1) break;
        if (at >= Y0) {
          S.stagesUp++;
          if (!S.top || k > S.top.stage) S.top = { h, stage: k };
        }
      }
    });
    for (let m = new Date(Math.max(start, Y0)).getMonth(); m <= new Date(Y1 - 1).getMonth(); m++) S.monthTracked[m] = true;
    S.urges += (h.urges || []).filter((u) => inYear(ts(u.at))).length;
    for (const r of h.relapses || []) if (inYear(ts(r.at))) for (const w of r.what || []) {
      const k = w.toLocaleLowerCase(), v = W.get(k) || { w, n: 0 };
      v.n++;
      W.set(k, v);
    }
    S.money += ((h.costPerDay || 0) * mine) / DAY;
    S.minutes += ((h.minutesPerDay || 0) * mine) / DAY;
    S.cleanMs += mine;
  }
  S.what = [...W.values()].sort((a, b) => b.n - a.n || a.w.localeCompare(b.w)).slice(0, 3);
  S.clean = cleanDays(state.habits.filter((h) => ts(h.startedAt) < Y1), { from: Y0, to: Y1 }, now);
  // the quietest month: fewest slips among the months that were tracked (complete ones if there are any)
  const done = (m) => new Date(year, m + 1, 1).getTime() <= Y1;
  let months = S.monthTracked.map((on, m) => (on ? m : -1)).filter((m) => m >= 0);
  if (months.some(done)) months = months.filter(done);
  if (months.length > 1 && S.slips) {
    const min = Math.min(...months.map((m) => S.monthSlips[m]));
    const m = months.filter((x) => S.monthSlips[x] === min).pop();
    S.quiet = { m, n: min };
  }
  for (const g of state.good || []) {
    const created = ts(g.createdAt || now);
    const mine = (g.checks || []).filter((k) => k.startsWith(year + '-'));
    if (created >= Y1 && !mine.length) continue;
    S.plants++;
    if (created >= Y0) S.newPlants++;
    S.checks += mine.length;
    const run = bestRun(g, mine);
    if (run.n && (!S.plantBest || run.n > S.plantBest.n)) S.plantBest = { g, ...run };
    if (mine.length && (!S.plantTop || mine.length > S.plantTop.n)) S.plantTop = { g, n: mine.length };
  }
  S.ach = Object.entries(state.achievements || {}).filter(([, at]) => inYear(ts(at)))
    .sort((a, b) => ts(a[1]) - ts(b[1])).map(([id]) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean);
  const st = state.stats || {};
  S.careDays = (st.careDays || []).filter((k) => k.startsWith(year + '-')).length;
  const orders = (st.orders || []).filter((o) => o.at && inYear(ts(o.at)));
  S.orders = orders.length;
  S.stars = orders.reduce((a, o) => a + (o.stars || 0), 0);
  return S;
}

// ---------- the year, day by day ----------
function heatmap(state, year, today) {
  const idx = buildIndex(state);
  const starts = state.habits.map((h) => dayKey(new Date(h.startedAt))).sort();
  const firstTracked = starts[0] || null;
  const mf = new Intl.DateTimeFormat(locale(), { month: 'short' });
  const C = 13;
  // two half-year strips read well on a phone and on a desk
  const half = (m0) => {
    const first = new Date(year, m0, 1), lead = (first.getDay() + 6) % 7;
    const days = Math.round((new Date(year, m0 + 6, 1) - first) / DAY);
    let cells = '', labels = '';
    for (let i = 0; i < days; i++) {
      const dt = new Date(year, m0, 1 + i), k = dayKey(dt);
      const col = Math.floor((i + lead) / 7), row = (i + lead) % 7, x = col * C, y = 16 + row * C;
      if (dt.getDate() === 1) labels += `<text x="${x}" y="10">${esc(mf.format(dt).replace('.', ''))}</text>`;
      const d = idx.get(k), checks = k <= today && d ? d.checks.length : 0;
      let fill = '#ebe3d3';
      if (k > today) fill = '#f3eee4';
      else if (d && d.slips.length) fill = '#dd9a87';
      else if (firstTracked && k >= firstTracked) fill = '#a9bd8c';
      else if (checks) fill = '#cfe0e5';
      const dot = checks ? `<circle cx="${x + 5.5}" cy="${y + 5.5}" r="${checks > 1 ? 3 : 2.3}" fill="${fill === '#cfe0e5' ? '#7ea6b4' : '#f8fbf6'}"/>` : '';
      cells += `<rect x="${x}" y="${y}" width="11" height="11" rx="2.6" fill="${fill}"><title>${esc(k)}</title></rect>${dot}`;
    }
    return `<svg class="rv-heat" viewBox="-1 0 ${27 * C + 2} ${16 + 7 * C}" role="img" aria-label="${esc(t('Your year, day by day'))}"><g class="rv-heat-m">${labels}</g>${cells}</svg>`;
  };
  return half(0) + half(6);
}

// ---------- time-lapse ----------
function styleTimeline(h) {
  const list = (h.styleHistory || []).map((x) => ({ from: ts(x.at), style: x.style }));
  if (h.styleAt) list.push({ from: ts(h.styleAt), style: h.style || null });
  return list.sort((a, b) => a.from - b.from);
}
export function treeFrames(h, now = Date.now()) {
  const start = currentStart(h), styles = styleTimeline(h);
  const styleAt = (tm) => { let s = null; for (const x of styles) if (x.from <= tm) s = x.style; return s; };
  const frames = [];
  for (let i = 0; i <= MAX_STAGE; i++) {
    const at = start + STAGES[i].at;
    if (at > now) break;
    frames.push({ at, stage: i, style: styleAt(at) });
  }
  for (const x of styles) if (x.from > start && x.from <= now) frames.push({ at: x.from, stage: stageInfo(x.from - start).index, style: x.style, cut: true });
  frames.sort((a, b) => a.at - b.at);
  frames.push({ at: now, stage: stageInfo(now - start).index, style: styleAt(now), last: true });
  return frames;
}
export function plantFrames(g, now = Date.now()) {
  const checks = g.checks || [];
  const created = g.createdAt ? ts(g.createdAt) : checks[0] ? parseDay(checks[0]).getTime() : now;
  const frames = [{ at: Math.min(created, now), stage: 0 }];
  checks.forEach((k, n) => {
    const gi = GROW.findIndex((x) => x.at === n + 1);
    if (gi > 0) frames.push({ at: parseDay(k).getTime() + 12 * HOUR, stage: gi });
  });
  frames.push({ at: now, stage: growInfo(checks.length).index, last: true });
  return frames;
}
const frameSvg = (item, fr) => (item.checks
  ? renderPlant(item.id, item.plant, fr.stage, { season: seasonOf(new Date(fr.at)) })
  : renderBonsai(item.id, fr.stage, item.palette, { style: fr.style, season: seasonOf(new Date(fr.at)) }));
const frameLabel = (item, fr) => t(item.checks ? GROW[fr.stage].name : STAGES[fr.stage].name);

// the page's shared filters and clip paths, so a frame can be drawn on its own (for the video)
function standalone(svg, size) {
  const defs = document.querySelector('body > svg defs');
  return svg.replace(/^<svg([^>]*)>/, (m, a) => `<svg${a} width="${size}" height="${size}">${defs ? defs.outerHTML : ''}`);
}
function toImage(svg, size) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([standalone(svg, size)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;

async function recordVideo(item, frames, year, onProgress) {
  const size = 720, per = frameTime(frames.length), fade = Math.min(220, per * 0.5);
  const imgs = [];
  for (let i = 0; i < frames.length; i++) { imgs.push(await toImage(frameSvg(item, frames[i]), size)); onProgress(i / frames.length * 0.3); }
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size + 120;
  const c2 = canvas.getContext('2d');
  const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(canvas.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 5e6 } : {});
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const df = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
  const draw = (i, a) => {
    c2.fillStyle = '#f9f4ea'; c2.fillRect(0, 0, canvas.width, canvas.height);
    c2.globalAlpha = 1; c2.drawImage(imgs[Math.max(0, i - 1)], 0, 0, size, size);
    if (i > 0 && a < 1) { c2.globalAlpha = a; c2.drawImage(imgs[i], 0, 0, size, size); c2.globalAlpha = 1; }
    if (i === 0 || a >= 1) c2.drawImage(imgs[i], 0, 0, size, size);
    const fr = frames[i];
    c2.fillStyle = '#2e2a25'; c2.textAlign = 'center';
    c2.font = '400 34px "Iowan Old Style", Palatino, Georgia, serif';
    c2.fillText(`${fr.stage} · ${frameLabel(item, fr)}`, size / 2, size + 50);
    c2.fillStyle = '#8a8072'; c2.font = '500 22px ui-sans-serif, system-ui, sans-serif';
    c2.fillText(`${df.format(new Date(fr.at))}  ·  habitree`, size / 2, size + 88);
  };
  return new Promise((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: (mime || 'video/webm').split(';')[0] }));
    rec.start(250);
    const total = frames.length * per + 1600, t0 = performance.now();
    const step = () => {
      const el = performance.now() - t0, i = Math.min(frames.length - 1, Math.floor(el / per));
      draw(i, Math.min(1, (el - i * per) / fade));
      onProgress(0.3 + 0.7 * Math.min(1, el / total));
      if (el < total) requestAnimationFrame(step); else setTimeout(() => rec.stop(), 120);
    };
    requestAnimationFrame(step);
  });
}
const frameTime = (n) => Math.max(240, Math.min(650, 13000 / Math.max(1, n)));

// ---------- the dialog ----------
let dlg = null, cur = 0, slides = [], player = null, ctx = null;

export function openReview(state, opts = {}) {
  const now = Date.now(), years = yearsOf(state, now);
  const year = opts.year && years.includes(opts.year) ? opts.year : years.includes(reviewYear()) ? reviewYear() : years[years.length - 1];
  if (!year) return false;
  ctx = { state, opts, years, year, now };
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'reviewDlg';
    dlg.className = 'review';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => stopPlayer());
    dlg.addEventListener('keydown', (e) => {
      if (e.target.closest('input, select')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    });
    let sx = null, sy = null;
    dlg.addEventListener('pointerdown', (e) => { if (!e.target.closest('input, button, select, .rv-heat')) { sx = e.clientX; sy = e.clientY; } });
    dlg.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(cur + (dx < 0 ? 1 : -1));
    });
  }
  build();
  if (!dlg.open) dlg.showModal();
  go(0, true);
  return true;
}

function build() {
  stopPlayer();
  player = null;
  const { state, opts, years, year, now } = ctx;
  const S = yearStats(state, year, now);
  const money = opts.money || ((v) => nf(Math.round(v)));
  const human = opts.human || ((ms) => tn(Math.floor(ms / DAY), '{n} day', '{n} days'));
  const today = dayKey(new Date(now));
  const df = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' });
  const mf = new Intl.DateTimeFormat(locale(), { month: 'long' });
  const out = [];
  const slide = (cls, html) => out.push(`<section class="rv-slide ${cls}" hidden>${html}</section>`);
  const big = (n, unit = '') => `<div class="rv-big">${n}${unit ? ` <small>${unit}</small>` : ''}</div>`;
  const kicker = (s) => `<p class="rv-kicker">${s}</p>`;
  const items = [...state.habits, ...(state.good || [])];
  // the hero of the cover: the tree that has grown furthest right now
  const hero = [...state.habits].sort((a, b) => (now - currentStart(b)) - (now - currentStart(a)))[0];
  const heroArt = hero ? renderBonsai(hero.id, stageInfo(now - currentStart(hero)).index, hero.palette, { style: hero.style })
    : state.good && state.good[0] ? renderPlant(state.good[0].id, state.good[0].plant, growInfo(state.good[0].checks.length).index) : '';

  slide('rv-cover', `${years.length > 1 ? `<div class="rv-years">${years.map((y) => `<button class="chip ${y === year ? 'on' : ''}" data-year="${y}">${y}</button>`).join('')}</div>` : ''}
    ${kicker(t('Year in review'))}<h2 class="rv-title">${t('Your {year} in the garden', { year })}</h2>
    <div class="rv-art">${heroArt}</div>
    <p class="rv-text">${[S.trees ? tn(S.trees, '{n} tree', '{n} trees') : '', S.plants ? tn(S.plants, '{n} plant', '{n} plants') : '', S.ach.length ? tn(S.ach.length, '{n} achievement', '{n} achievements') : ''].filter(Boolean).join(' · ')}</p>
    <p class="rv-hint">${t('Swipe or use the arrows to leaf through.')}</p>`);

  if (S.best) {
    const days = Math.floor(S.best.dur / DAY);
    const allYear = S.best.from === S.Y0 && S.best.to >= S.Y1 - 60000;
    slide('rv-streak', `${kicker(t('Your longest streak'))}
      ${days >= 1 ? big(nf(days), tn(days, 'day', 'days')) : big(esc(human(S.best.dur)))}
      <p class="rv-text">${allYear ? t('Without “{habit}” – the whole year through.', { habit: esc(S.best.h.name) })
        : t('Without “{habit}”, from {from} to {to}.', { habit: esc(S.best.h.name), from: df.format(new Date(S.best.from)), to: S.best.running ? t('today') : df.format(new Date(S.best.to)) })}</p>
      <div class="rv-art small">${renderBonsai(S.best.h.id, stageInfo(S.best.dur).index, S.best.h.palette, { style: S.best.h.style })}</div>
      ${S.top ? `<p class="rv-sub">${t('Highest stage this year: {n} · {stage}, by “{habit}”.', { n: S.top.stage, stage: t(STAGES[S.top.stage].name), habit: esc(S.top.h.name) })}</p>` : ''}`);
  }

  if (S.trees) {
    const hours = S.minutes / 60;
    const kept = [];
    if (S.money >= 1) kept.push(`<div class="rv-pair"><b>${esc(money(S.money))}</b><span>${t('kept')}</span></div>`);
    if (S.minutes >= 1) kept.push(`<div class="rv-pair"><b>${hours >= 48 ? tn(Math.round(hours / 24), '{n} day', '{n} days') : hours >= 1 ? t('{n} h', { n: nf(Math.round(hours)) }) : t('{n} min', { n: Math.round(S.minutes) })}</b><span>${t('reclaimed')}</span></div>`);
    const forest = state.habits.filter((h) => ts(h.startedAt) < S.Y1).slice(0, 7)
      .map((h) => `<span>${renderBonsai(h.id, stageInfo(now - currentStart(h)).index, h.palette, { backdrop: false, zoom: true, style: h.style })}</span>`).join('');
    slide('rv-kept', `${kicker(t('What letting go gave you'))}
      <div class="rv-forest">${forest}</div>
      ${kept.length ? `<div class="rv-pairs">${kept.join('')}</div>` : big(nf(Math.floor(S.cleanMs / DAY)), tn(Math.floor(S.cleanMs / DAY), 'day', 'days'))}
      <p class="rv-text">${kept.length ? t('Added up over all your trees: {time} without the old habits.', { time: esc(human(S.cleanMs)) })
        : t('Added up over all your trees – that much time without the old habits.')}</p>
      ${!kept.length ? `<p class="rv-sub">${t('Tip: add a cost or minutes per day to a tree and next year you will see money and time here.')}</p>` : ''}`);

    const bars = S.monthTracked.map((on, m) => {
      const n = S.monthSlips[m], max = Math.max(1, ...S.monthSlips);
      return `<div class="rv-m ${on ? '' : 'off'} ${S.quiet && S.quiet.m === m ? 'quiet' : ''}" title="${esc(mf.format(new Date(year, m, 1)))}: ${n}"><i style="height:${on ? Math.max(4, (n / max) * 100) : 0}%"></i><span>${esc(mf.format(new Date(year, m, 1)).slice(0, 1))}</span></div>`;
    }).join('');
    slide('rv-slips', `${kicker(t('Slips and comebacks'))}
      ${S.slips ? big(nf(S.slips), tn(S.slips, 'slip', 'slips')) : big('0', t('slips'))}
      <p class="rv-text">${!S.slips ? t('Not a single slip this year. Remarkable.')
        : S.comebacks ? tn(S.comebacks, 'And you got back up – {n} time it turned into a new streak of a week or more.', 'And you got back up – {n} times it turned into a new streak of a week or more.')
        : t('Every slip is part of the path. Each one was followed by a fresh start.')}</p>
      ${S.slips ? `<div class="rv-months">${bars}</div>` : ''}
      ${S.slips && S.clean.days ? `<p class="rv-sub">${t('{n} of {total} days without a slip – {pct}.', { n: S.clean.clean, total: S.clean.days, pct: nf(Math.round((S.clean.clean / S.clean.days) * 100)) + (locale() ? '\u00a0%' : '%') })}</p>` : ''}
      ${S.what.length ? `<p class="rv-sub">${t('Most often: {list}.', { list: S.what.map((x) => `${esc(x.w)} (${x.n}×)`).join(', ') })}</p>` : ''}
      ${S.urges ? `<p class="rv-sub">${tn(S.urges, 'With the SOS button you rode out {n} craving.', 'With the SOS button you rode out {n} cravings.')}</p>` : ''}
      ${S.quiet ? `<p class="rv-sub">${S.quiet.n ? t('Quietest month: {month} with only {n}.', { month: esc(mf.format(new Date(year, S.quiet.m, 1))), n: S.quiet.n }) : t('Quietest month: {month} – not a single slip.', { month: esc(mf.format(new Date(year, S.quiet.m, 1))) })}</p>` : ''}`);
  }

  slide('rv-heatyear', `${kicker(t('Your year, day by day'))}
    <div class="rv-heat-wrap">${heatmap(state, year, today)}</div>
    <div class="rv-heat-legend"><span><i style="background:#a9bd8c"></i>${t('no slip')}</span><span><i style="background:#dd9a87"></i>${t('slip')}</span>${(state.good || []).length ? `<span><i class="dot"></i>${t('good habit done')}</span>` : ''}</div>
    ${S.stagesUp ? `<p class="rv-sub">${tn(S.stagesUp, 'Your trees reached {n} new stage this year.', 'Your trees reached {n} new stages this year.')}</p>` : ''}`);

  if (S.checks) {
    const pb = S.plantBest;
    slide('rv-good', `${kicker(t('What you grew'))}
      ${big(nf(S.checks), tn(S.checks, 'check', 'checks'))}
      <p class="rv-text">${t('Every check watered a plant.')}${pb ? ' ' + (pb.unit === 'week' ? tn(pb.n, 'Best run: “{habit}”, {n} week in a row.', 'Best run: “{habit}”, {n} weeks in a row.', { habit: esc(pb.g.name) }) : tn(pb.n, 'Best run: “{habit}”, {n} day in a row.', 'Best run: “{habit}”, {n} days in a row.', { habit: esc(pb.g.name) })) : ''}</p>
      ${S.plantTop ? `<div class="rv-art small">${renderPlant(S.plantTop.g.id, S.plantTop.g.plant, growInfo(S.plantTop.g.checks.length).index)}</div>` : ''}`);
  }

  if (S.ach.length) {
    const art = opts.rewardArt || (() => '');
    slide('rv-ach', `${kicker(t('Achievements'))}
      ${big(nf(S.ach.length), tn(S.ach.length, 'achievement', 'achievements'))}
      <div class="rv-medals">${S.ach.slice(-12).map((a) => `<div class="rv-medal" title="${esc(t(a.name))}"><div class="medal c-${a.cat.toLowerCase()}">${art(a)}</div><span>${esc(t(a.name))}</span></div>`).join('')}</div>
      ${S.ach.length > 12 ? `<p class="rv-sub">${t('… and {n} more.', { n: S.ach.length - 12 })}</p>` : ''}`);
  }

  if (S.careDays || S.orders) {
    slide('rv-care', `${kicker(t('Garden and care'))}
      <div class="rv-pairs">
        ${S.careDays ? `<div class="rv-pair"><b>${nf(S.careDays)}</b><span>${tn(S.careDays, 'day of care', 'days of care')}</span></div>` : ''}
        ${S.orders ? `<div class="rv-pair"><b>${nf(S.orders)}</b><span>${tn(S.orders, 'visitor order', 'visitor orders')}</span></div>` : ''}
        ${S.orders ? `<div class="rv-pair"><b>${nf(S.stars)} ★</b><span>${t('stars earned')}</span></div>` : ''}
      </div>
      <p class="rv-text">${t('Trimming, shaping, a cup of patience – the garden noticed.')}</p>`);
  }

  if (items.length) {
    const pick = hero || items[0];
    slide('rv-lapse', `${kicker(t('Time-lapse'))}<h2 class="rv-title">${t('From seed to today')}</h2>
      ${items.length > 1 ? `<div class="rv-pick">${items.map((x) => `<button class="chip ${x === pick ? 'on' : ''}" data-lapse="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      <div class="tl"><div class="tl-stage"><div class="tl-layer on"></div><div class="tl-layer"></div><p class="tl-cut" hidden>✂ ${t('shaped')}</p></div>
        <div class="tl-caption"><b class="tl-stagename"></b><span class="tl-date"></span></div>
        <div class="tl-controls"><button class="pill tl-play" aria-label="${t('Play')}">▶</button><input type="range" class="tl-scrub" min="0" max="0" value="0" aria-label="${t('Time-lapse position')}">
          ${canRecord() ? `<button class="pill tl-rec" title="${t('Save as video')}">${t('Video')}</button>` : ''}</div>
        <p class="tl-note muted" hidden></p></div>`);
    ctx.lapse = pick.id;
  }

  slide('rv-end', `${kicker(t('Onwards'))}<h2 class="rv-title">${t('Here’s to {year}', { year: year + 1 })}</h2>
    <p class="rv-text">${t('Your garden keeps growing – one day, one check, one breath at a time.')}</p>
    <div class="rv-end-art">${heroArt}</div>
    <div class="rv-end-actions"><button class="pill" data-again>${t('Leaf through again')}</button><button class="primary" data-done>${t('Close')}</button></div>`);

  dlg.innerHTML = `<div class="rv" tabindex="-1" autofocus>
    <div class="rv-bar">${out.map(() => '<i><b></b></i>').join('')}</div>
    <button class="close rv-close" aria-label="${t('Close')}">×</button>
    <div class="rv-track">${out.join('')}</div>
    <button class="rv-nav prev" aria-label="${t('Back')}">‹</button><button class="rv-nav next" aria-label="${t('Next')}">›</button>
  </div>`;
  slides = $$('.rv-slide', dlg);
  $('.rv-close', dlg).onclick = () => dlg.close();
  $('.rv-nav.prev', dlg).onclick = () => go(cur - 1);
  $('.rv-nav.next', dlg).onclick = () => go(cur + 1);
  $$('.rv-bar i', dlg).forEach((b, i) => b.onclick = () => go(i));
  $$('[data-year]', dlg).forEach((b) => b.onclick = () => { ctx.year = Number(b.dataset.year); build(); go(0, true); });
  const again = $('[data-again]', dlg); if (again) again.onclick = () => go(0);
  const fin = $('[data-done]', dlg); if (fin) fin.onclick = () => dlg.close();
  $$('[data-lapse]', dlg).forEach((b) => b.onclick = () => {
    ctx.lapse = b.dataset.lapse;
    $$('[data-lapse]', dlg).forEach((x) => x.classList.toggle('on', x === b));
    startPlayer(true);
  });
}

function go(i, instant = false) {
  if (!slides.length) return;
  i = Math.max(0, Math.min(slides.length - 1, i));
  const dir = i >= cur ? 1 : -1;
  cur = i;
  slides.forEach((s, k) => {
    s.hidden = k !== i;
    if (k === i && !instant) { s.classList.remove('in-l', 'in-r'); void s.offsetWidth; s.classList.add(dir > 0 ? 'in-r' : 'in-l'); }
  });
  $$('.rv-bar i', dlg).forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.toggle('on', k === i); });
  $('.rv-nav.prev', dlg).disabled = i === 0;
  $('.rv-nav.next', dlg).disabled = i === slides.length - 1;
  if (slides[i].classList.contains('rv-lapse')) startPlayer(false); else stopPlayer();
}

// ---------- the time-lapse player ----------
function stopPlayer() { if (player) { clearTimeout(player.timer); player.playing = false; } }
function startPlayer(restart) {
  const root = $('.rv-lapse', dlg);
  if (!root) return;
  const item = [...ctx.state.habits, ...(ctx.state.good || [])].find((x) => x.id === ctx.lapse);
  if (!item) return;
  if (!player || player.id !== item.id || restart) {
    stopPlayer();
    const frames = item.checks ? plantFrames(item, ctx.now) : treeFrames(item, ctx.now);
    player = { id: item.id, item, frames, i: 0, cache: new Map(), playing: false, timer: null, layer: 0 };
    const scrub = $('.tl-scrub', root);
    scrub.max = frames.length - 1;
    scrub.oninput = () => { stopPlayer(); show(Number(scrub.value), true); setPlayIcon(); };
    $('.tl-play', root).onclick = () => { if (player.playing) stopPlayer(); else { if (player.i >= player.frames.length - 1) player.i = 0; play(); } setPlayIcon(); };
    const rec = $('.tl-rec', root);
    if (rec) rec.onclick = () => saveVideo(rec);
    show(0, true);
  }
  if (!player.playing && player.i < player.frames.length - 1) play();
  setPlayIcon();
}
function setPlayIcon() {
  const b = dlg && $('.tl-play', dlg);
  if (b) { b.textContent = player && player.playing ? '❚❚' : player && player.i >= player.frames.length - 1 ? '↺' : '▶'; b.setAttribute('aria-label', player && player.playing ? t('Pause') : t('Play')); }
}
function play() {
  player.playing = true;
  const per = frameTime(player.frames.length);
  const step = () => {
    if (!player.playing) return;
    if (player.i >= player.frames.length - 1) { player.playing = false; setPlayIcon(); return; }
    show(player.i + 1);
    player.timer = setTimeout(step, player.frames[player.i].cut ? per * 2.2 : player.i === player.frames.length - 1 ? 0 : per);
  };
  player.timer = setTimeout(step, player.i === 0 ? 700 : per);
}
function show(i, instant = false) {
  const root = $('.rv-lapse', dlg);
  if (!root || !player) return;
  player.i = i;
  const fr = player.frames[i], it = player.item;
  let svg = player.cache.get(i);
  if (!svg) { svg = frameSvg(it, fr); player.cache.set(i, svg); }
  const layers = $$('.tl-layer', root);
  if (instant) {
    layers[player.layer].innerHTML = svg;
    layers[player.layer].classList.add('on');
    layers[1 - player.layer].classList.remove('on', 'prev');
  } else {
    const old = layers[player.layer], nxt = layers[1 - player.layer];
    nxt.classList.remove('on', 'prev');
    nxt.innerHTML = svg;
    void nxt.offsetWidth;
    old.classList.remove('on'); old.classList.add('prev');
    nxt.classList.add('on');
    player.layer = 1 - player.layer;
  }
  const df = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
  $('.tl-stagename', root).textContent = t('Stage {n} · {stage}', { n: fr.stage, stage: frameLabel(it, fr) });
  $('.tl-date', root).textContent = fr.last ? t('today') : df.format(new Date(fr.at));
  const cut = $('.tl-cut', root);
  cut.hidden = !fr.cut;
  if (fr.cut) { cut.classList.remove('pop'); void cut.offsetWidth; cut.classList.add('pop'); }
  $('.tl-scrub', root).value = i;
}

async function saveVideo(btn) {
  if (!player) return;
  const root = $('.rv-lapse', dlg), note = $('.tl-note', root);
  stopPlayer(); setPlayIcon();
  btn.disabled = true;
  note.hidden = false;
  try {
    const blob = await recordVideo(player.item, player.frames, ctx.year, (p) => { note.textContent = t('Recording the video… {n} %', { n: Math.round(p * 100) }); });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `habitree-${ctx.year}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    note.textContent = t('Saved. The video shows the tree, the stages and the dates – no names.');
  } catch (err) {
    note.textContent = t('This browser could not record the video.');
  } finally { btn.disabled = false; }
}
