// Calendar: every day of the garden at a glance – clean days, slips, checked good habits,
// new stages and achievements. Pure rendering; the caller wires the clicks.
import { STAGES, MAX_STAGE, GROW, ACHIEVEMENTS, dayKey, addDays, parseDay, streaksOf, achText, SHAPES, VISITORS } from './game.js';
import { t, tn, locale } from './i18n.js';
import { TRIGGERS } from './insights.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const PLANT_DOT = { moss: '#6f9150', bamboo: '#b5b84a', lotus: '#e48fa6' };

// everything that happened, grouped by local day – built once per state
export function buildIndex(state) {
  const now = Date.now();
  const by = new Map();
  const day = (k) => { let d = by.get(k); if (!d) by.set(k, d = { slips: [], checks: [], stages: [], grows: [], ach: [], care: false, orders: [], urges: [] }); return d; };
  for (const h of state.habits) {
    for (const r of h.relapses || []) day(dayKey(new Date(r.at))).slips.push({ h, r });
    for (const u of h.urges || []) day(dayKey(new Date(u.at))).urges.push({ h, u });
    // stages reached: the highest one per habit and day is enough
    for (const s of streaksOf(h, now)) {
      for (let i = 1; i <= MAX_STAGE; i++) {
        const at = s.start + STAGES[i].at;
        if (at >= s.end) break;
        const d = day(dayKey(new Date(at)));
        const prev = d.stages.find((x) => x.h === h);
        if (prev) prev.i = Math.max(prev.i, i); else d.stages.push({ h, i });
      }
    }
  }
  for (const g of state.good || []) {
    (g.checks || []).forEach((k, n) => {
      const d = day(k);
      d.checks.push(g);
      const gi = GROW.findIndex((x) => x.at === n + 1);
      if (gi > 0) d.grows.push({ g, i: gi });
    });
  }
  for (const [id, at] of Object.entries(state.achievements || {})) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (a) day(dayKey(new Date(at))).ach.push(a);
  }
  for (const k of (state.stats && state.stats.careDays) || []) day(k).care = true;
  for (const o of (state.stats && state.stats.orders) || []) if (o.at) day(dayKey(new Date(o.at))).orders.push(o);
  return by;
}

const startDay = (h) => dayKey(new Date(h.startedAt));
const createdDay = (g) => (g.createdAt ? dayKey(new Date(g.createdAt)) : (g.checks || [])[0] || dayKey());

// state of one day for the chosen filter ('all' or a tree / plant id)
function dayInfo(state, idx, k, filter, today) {
  const trees = state.habits.filter((h) => filter === 'all' || h.id === filter);
  const plants = (state.good || []).filter((g) => filter === 'all' || g.id === filter);
  const d = idx.get(k) || { slips: [], checks: [], stages: [], grows: [], ach: [], care: false, orders: [], urges: [] };
  const tracked = trees.filter((h) => startDay(h) <= k);
  const slips = d.slips.filter((x) => trees.includes(x.h));
  const checks = d.checks.filter((g) => plants.includes(g));
  const open = plants.filter((g) => createdDay(g) <= k && !checks.includes(g));
  return {
    k, future: k > today, today: k === today,
    tracked, slips, checks, open,
    clean: tracked.length > 0 && !slips.length && k <= today,
    stages: d.stages.filter((x) => trees.includes(x.h)),
    urges: d.urges.filter((x) => trees.includes(x.h)),
    grows: d.grows.filter((x) => plants.includes(x.g)),
    ach: filter === 'all' ? d.ach : [], care: filter === 'all' && d.care, orders: filter === 'all' ? d.orders : [],
    started: trees.length + plants.length === 0 ? false : (tracked.length > 0 || plants.some((g) => createdDay(g) <= k)),
  };
}

const monthName = (y, m) => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(y, m, 1));
const longDay = (k) => new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(parseDay(k));
const weekdays = () => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(new Date(2024, 0, 1 + i)));

// the month grid; compact = small version for the story of one plant
export function monthHTML(state, idx, { y, m, filter = 'all', sel = null, today = dayKey(), compact = false }) {
  const first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  let cells = weekdays().map((w) => `<span class="cw">${esc(w.replace('.', ''))}</span>`).join('');
  for (let i = 0; i < lead; i++) cells += '<span class="cd is-pad"></span>';
  const sum = { clean: 0, slips: 0, checks: 0, ach: 0 };
  for (let n = 1; n <= days; n++) {
    const k = dayKey(new Date(y, m, n));
    const d = dayInfo(state, idx, k, filter, today);
    if (d.clean) sum.clean++;
    sum.slips += d.slips.length; sum.checks += d.checks.length; sum.ach += d.ach.length;
    const cls = ['cd', d.future ? 'is-future' : '', d.today ? 'is-today' : '', k === sel ? 'is-sel' : '',
      d.slips.length ? 'is-slip' : d.clean ? 'is-clean' : '', d.checks.length && !d.tracked.length ? 'is-done' : '', !d.started && !d.future ? 'is-before' : ''].filter(Boolean).join(' ');
    const dots = d.checks.slice(0, 4).map((g) => `<i class="gd" style="background:${PLANT_DOT[g.plant] || PLANT_DOT.moss}"></i>`).join('');
    const label = [longDay(k), d.slips.length ? tn(d.slips.length, '{n} slip', '{n} slips') : d.clean ? t('clean') : '',
      d.checks.length ? tn(d.checks.length, '{n} good habit done', '{n} good habits done') : ''].filter(Boolean).join(', ');
    cells += `<button class="${cls}" data-day="${k}" aria-label="${esc(label)}"${d.future ? ' tabindex="-1"' : ''}>
      <span class="dn">${n}</span>${d.ach.length ? '<span class="star">★</span>' : ''}
      <span class="marks">${d.slips.length ? `<i class="sd">${d.slips.length > 1 ? d.slips.length : ''}</i>` : ''}${dots}</span></button>`;
  }
  const summary = compact ? '' : `<div class="cal-sum">
      <span><b>${sum.clean}</b> ${t('clean days')}</span><span><b>${sum.slips}</b> ${t('Slips')}</span>
      ${(state.good || []).length ? `<span><b>${sum.checks}</b> ${t('Checks')}</span>` : ''}${filter === 'all' ? `<span><b>${sum.ach}</b> ${t('Achievements')}</span>` : ''}</div>`;
  return `<div class="cal-month${compact ? ' compact' : ''}">
    <div class="cal-nav"><button class="nav" data-month="-1" aria-label="${t('Previous month')}">‹</button><h3>${esc(monthName(y, m))}</h3><button class="nav" data-month="1" aria-label="${t('Next month')}">›</button></div>
    ${summary}<div class="cal-grid">${cells}</div>
    ${compact ? '' : `<div class="cal-legend"><span><i class="lg lg-clean"></i>${t('no slip')}</span><span><i class="lg lg-slip"></i>${t('slip')}</span>${(state.good || []).length ? `<span><i class="lg lg-gd"></i>${t('good habit done')}</span>` : ''}<span><b class="star">★</b> ${t('achievement')}</span></div>`}
  </div>`;
}

// details of one day
export function dayHTML(state, idx, k, { filter = 'all', today = dayKey(), timeFmt } = {}) {
  const d = dayInfo(state, idx, k, filter, today);
  const tf = timeFmt || new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' });
  let body = '';
  if (d.future) body = `<p class="muted">${t('This day is still ahead of you.')}</p>`;
  else if (!d.started) body = `<p class="muted">${t('Your garden had not started yet on this day.')}</p>`;
  else {
    const rows = [];
    for (const h of d.tracked) {
      const mine = d.slips.filter((x) => x.h === h);
      if (mine.length) {
        rows.push(`<li class="ev ev-slip"><b>${esc(h.name)}</b><span>${tn(mine.length, '{n} slip', '{n} slips')}</span>${mine.map(({ r }) =>
          `<small>${tf.format(new Date(r.at))}${r.tags && r.tags.length ? ' · ' + r.tags.map((x) => esc(t((TRIGGERS.find((y) => y.id === x) || { label: x }).label))).join(', ') : ''}${r.note ? ' · ' + esc(r.note) : ''}</small>`).join('')}</li>`);
      } else {
        // which day of the streak was it
        const end = parseDay(addDays(k, 1)).getTime() - 1;
        const seg = streaksOf(h, Date.now()).find((s) => s.start <= end && s.end >= Math.min(end, Date.now()) - 1) || null;
        const n = seg ? Math.floor((Math.min(end, Date.now()) - seg.start) / 864e5) + 1 : null;
        rows.push(`<li class="ev ev-clean"><b>${esc(h.name)}</b><span>${n ? t('clean · day {n} of the streak', { n }) : t('clean')}</span></li>`);
      }
    }
    for (const x of d.urges) rows.push(`<li class="ev ev-urge"><b>≋ ${esc(x.h.name)}</b><span>${t('rode out a craving')}</span><small>${tf.format(new Date(x.u.at))}${x.u.min ? ' · ' + t('{n} min', { n: x.u.min }) : ''}</small></li>`);
    for (const g of d.checks) rows.push(`<li class="ev ev-done"><b>${esc(g.name)}</b><span>${t('done ✓')}</span></li>`);
    for (const g of d.open) if (!d.future && k < today) rows.push(`<li class="ev ev-open"><b>${esc(g.name)}</b><span>${t('not done')}</span></li>`);
      else if (k === today) rows.push(`<li class="ev ev-open"><b>${esc(g.name)}</b><span>${t('still open today')}</span></li>`);
    for (const x of d.stages) rows.push(`<li class="ev ev-stage"><b>${esc(x.h.name)}</b><span>${t('reached stage {n} · {stage}', { n: x.i, stage: t(STAGES[x.i].name) })}</span></li>`);
    for (const x of d.grows) rows.push(`<li class="ev ev-stage"><b>${esc(x.g.name)}</b><span>${t('grew to “{stage}”', { stage: t(GROW[x.i].name) })}</span></li>`);
    for (const a of d.ach) rows.push(`<li class="ev ev-ach"><b>★ ${esc(achText(a, t).name)}</b><span>${t('Achievement unlocked')}</span></li>`);
    if (d.care) rows.push(`<li class="ev ev-care"><b>✂ ${t('Care')}</b><span>${t('You tended your trees.')}</span></li>`);
    for (const o of d.orders) {
      const v = VISITORS.find((x) => x.id === o.visitor);
      rows.push(`<li class="ev ev-order"><b>${'★'.repeat(o.stars)}${'☆'.repeat(3 - o.stars)}</b><span>${t('Shaped {shape} for {visitor}', { shape: t(SHAPES[o.shape]?.name || o.shape), visitor: v ? t(v.name) : '' })}</span></li>`);
    }
    body = rows.length ? `<ul class="cal-events">${rows.join('')}</ul>` : `<p class="muted">${t('A quiet day.')}</p>`;
  }
  return `<h3 class="cal-dayhead">${esc(longDay(k))}</h3>${body}`;
}

