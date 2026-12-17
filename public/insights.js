// Insights: patterns in your slips – triggers (from the chips and from your notes, German or English),
// weekdays and times of day, plus a few plain-language takeaways.

import { t, tn, nf, durShort, getLang, locale } from './i18n.js';

const BAR = '#5a8f3f', PEAK = '#2f5f22'; // validated against the paper surface (dataviz skill)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const TRIGGERS = [
  { id: 'stress', label: 'Stress', tip: 'When stress builds up, give it five minutes first: a short walk, a glass of water, a few slow breaths.',
    words: ['stress', 'gestresst', 'druck', 'pressure', 'deadline', 'hektik', 'überfordert', 'overwhelm', 'anxious', 'anxiety', 'angst', 'nervös', 'nervous', 'panik', 'panic', 'zeitdruck'] },
  { id: 'boredom', label: 'Boredom', tip: 'Plan something small for the empty moments – a book, a call, a walk, a puzzle.',
    words: ['bored', 'boring', 'boredom', 'langeweile', 'gelangweilt', 'langweilig', 'nothing to do', 'nichts zu tun'] },
  { id: 'tired', label: 'Tired', tip: 'Tiredness wears down willpower. An earlier night makes the next evening easier.',
    words: ['tired', 'exhausted', 'müde', 'erschöpft', 'kaputt', 'fatigue', 'schlaflos', 'insomnia', 'sleepless', 'übermüdet'] },
  { id: 'social', label: 'Social', tip: 'Tell one friend about your goal – it is much easier when someone knows.',
    words: ['party', 'friends', 'friend', 'freunde', 'freund', 'freundin', 'feier', 'kneipe', 'pub', 'club', 'bar', 'gruppe', 'kollegen', 'colleagues', 'besuch', 'visit', 'date', 'gäste', 'guests'] },
  { id: 'mood', label: 'Low mood', tip: 'Low moods pass. Reach out to someone, or write down how you feel before you act.',
    words: ['sad', 'traurig', 'down', 'lonely', 'einsam', 'alone', 'allein', 'depressed', 'deprimiert', 'frust', 'frustrated', 'frustriert', 'cry', 'weinen', 'streit', 'argument', 'fight', 'ärger', 'angry', 'wütend', 'wut', 'enttäuscht', 'disappointed'] },
  { id: 'reward', label: 'Reward', tip: 'Find another way to celebrate – one that does not cost you a streak.',
    words: ['reward', 'belohnung', 'belohnt', 'celebrate', 'celebration', 'feiern', 'geburtstag', 'birthday', 'treat', 'gönnen', 'gegönnt', 'erfolg', 'success', 'weekend', 'wochenende', 'urlaub', 'holiday', 'vacation', 'cake', 'kuchen'] },
  { id: 'craving', label: 'Craving', tip: 'Cravings rise and fall within about 15–20 minutes. Ride the wave instead of fighting it.',
    words: ['craving', 'cravings', 'verlangen', 'lust', 'urge', 'drang', 'gier', 'heißhunger', 'hunger', 'hungry', 'appetit', 'jieper', 'schmacht'] },
  { id: 'routine', label: 'Routine', tip: 'Change the cue: another route, another place, another order breaks the autopilot.',
    words: ['habit', 'gewohnheit', 'routine', 'automatisch', 'automatic', 'autopilot', 'after work', 'nach der arbeit', 'evening', 'abends', 'fernsehen', 'couch', 'sofa', 'handy', 'phone', 'scroll', 'scrolling', 'kaffee', 'coffee', 'tv'] },
  { id: 'work', label: 'Work', tip: 'Put a small buffer between work and the evening – a walk, music, a shower.',
    words: ['work', 'arbeit', 'job', 'office', 'büro', 'meeting', 'chef', 'boss', 'schule', 'school', 'unterricht', 'klausur', 'exam', 'prüfung', 'korrektur', 'konferenz'] },
];
const TRIGGER = Object.fromEntries(TRIGGERS.map((x) => [x.id, x]));

const STOP = new Set(('the a an and or but to of in on at for with from by is was were be been it this that there i me my we you he she they them our your ' +
  'had have has do did done not no so too very just again then than when what which who after before because about into over out up down ' +
  'der die das den dem des ein eine einen einem einer und oder aber zu von im in am an auf mit aus bei ist war waren sein es dies diese dieser ' +
  'ich mich mir wir du er sie ihr uns euch nicht kein keine so zu sehr nur noch schon dann als wenn was wer weil nach vor über um ' +
  'hatte habe hat haben wurde wurden wieder mal einfach gerade heute gestern').split(' '));

const tokens = (text) => String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// categories for one slip: chips the user picked + words found in the note
export function categorize(r) {
  const cats = new Set((r.tags || []).filter((t) => TRIGGER[t]));
  const text = String(r.note || '').toLowerCase();
  if (text) {
    const tk = tokens(text);
    for (const t of TRIGGERS) {
      if (t.words.some((w) => (w.includes(' ') ? text.includes(w) : w.length <= 4 ? tk.includes(w) : tk.some((x) => x.startsWith(w))))) cats.add(t.id);
    }
  }
  return [...cats];
}

function slipsOf(habits, filter) {
  const out = [];
  for (const h of habits) {
    if (filter !== 'all' && h.id !== filter) continue;
    for (const r of h.relapses || []) out.push({ h, r, at: new Date(r.at), cats: categorize(r) });
  }
  return out.sort((a, b) => a.at - b.at);
}

// ---------- tiny accessible charts (HTML bars, hover/tap tooltip, table view) ----------
const slipsN = (v) => tn(v, '{n} slip', '{n} slips');

function columns(title, labels, values, { fmtTick = (l) => l, peakNote = '' } = {}) {
  const max = Math.max(1, ...values), total = values.reduce((a, b) => a + b, 0) || 1;
  const peak = values.indexOf(Math.max(...values));
  const bars = labels.map((l, i) => {
    const v = values[i];
    const tip = `${l}: ${slipsN(v)} (${Math.round((v / total) * 100)}%)`;
    return `<div class="col" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}">
      <span class="col-v">${i === peak && v ? v : ''}</span>
      <i style="height:${((v / max) * 100).toFixed(1)}%;background:${i === peak && v ? PEAK : BAR}"></i>
      <span class="col-l">${esc(fmtTick(l, i))}</span></div>`;
  }).join('');
  return `<section class="ins-card"><h3>${esc(title)}</h3>${peakNote ? `<p class="ins-sub">${esc(peakNote)}</p>` : ''}
    <div class="cols" style="--n:${labels.length}">${bars}</div>
    ${table(labels, values)}</section>`;
}

function hbars(title, rows, sub = '') {
  const max = Math.max(1, ...rows.map((r) => r.v)), total = rows.reduce((a, r) => a + r.v, 0) || 1;
  const body = rows.map((r, i) => {
    const tip = t('{label}: {n} of {of} slips ({pct}%)', { label: r.label, n: r.v, of: r.of, pct: Math.round((r.v / r.of) * 100) });
    return `<div class="hrow" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}">
      <span class="hl">${esc(r.label)}</span>
      <span class="htrack"><i style="width:${((r.v / max) * 100).toFixed(1)}%;background:${r.id === 'none' ? '#c4b9a6' : i === 0 ? PEAK : BAR}"></i><b>${r.v}</b></span></div>`;
  }).join('');
  void total;
  return `<section class="ins-card"><h3>${esc(title)}</h3>${sub ? `<p class="ins-sub">${esc(sub)}</p>` : ''}<div class="hbars">${body}</div>
    ${table(rows.map((r) => r.label), rows.map((r) => r.v))}</section>`;
}

function table(labels, values) {
  return `<details class="ins-table"><summary>${t('Show as table')}</summary><table><thead><tr><th></th><th>${t('Slips')}</th></tr></thead><tbody>
    ${labels.map((l, i) => `<tr><td>${esc(l)}</td><td>${values[i]}</td></tr>`).join('')}</tbody></table></details>`;
}

// ---------- what it was: the user's own words per slip (McDonald's, chips, beer …) ----------
// four earthy colours that sit well on the paper, validated as stack neighbours against the card (dataviz skill):
// worst adjacent CVD ΔE 14.9, normal vision 25.9; the ochre is under 3:1, so there is always a legend, a tooltip and a table
const WHAT_COLORS = ['#3f6fb0', '#d08a1e', '#8e4a8a', '#4f8a3a'], OTHER = '#bdb3a2';
const hasWhat = (s) => !!(s.r.what && s.r.what.length);

function whatCount(list) {
  const m = new Map();
  for (const s of list) for (const w of s.r.what || []) {
    const k = w.toLocaleLowerCase();
    const v = m.get(k) || { key: k, label: w, n: 0, slips: [] };
    v.n++;
    v.slips.push(s);
    m.set(k, v);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

// the usual weekday and part of the day for a handful of slips – only when one clearly stands out
function typical(slips) {
  const days = Array(7).fill(0), parts = Array(4).fill(0);
  for (const s of slips) { days[dayIdx(s.at)]++; parts[partIdx(s.at.getHours())]++; }
  const pick = (arr, share) => {
    const m = Math.max(...arr);
    return slips.length >= 3 && m >= 2 && m / slips.length >= share && arr.filter((v) => v === m).length === 1 ? arr.indexOf(m) : -1;
  };
  return { day: pick(days, 0.3), part: pick(parts, 0.4) };
}

function whatBars(items, total, colorOf) {
  const top = items.length > 9 ? items.slice(0, 8) : items, rest = items.slice(top.length); // fold only when there are two or more left
  const rows = top.map((x) => ({ label: x.label, v: x.n, color: colorOf(x.key) }));
  if (rest.length) rows.push({ label: tn(rest.length, '{n} other thing', '{n} other things'), v: rest.reduce((a, x) => a + x.n, 0), color: OTHER, list: rest.map((x) => `${x.label} ${x.n}×`).join(', ') });
  const max = Math.max(1, ...rows.map((r) => r.v));
  const body = rows.map((r) => {
    const pct = Math.round((r.v / total) * 100);
    const tip = r.list ? `${r.label}: ${r.list}` : t('{label}: {n} of {of} slips ({pct}%)', { label: r.label, n: r.v, of: total, pct });
    return `<div class="hrow" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}">
      <span class="hl">${esc(r.label)}</span>
      <span class="htrack"><i style="width:${((r.v / max) * 100).toFixed(1)}%;background:${r.color}"></i><b>${r.v}×</b><small>${pct}%</small></span></div>`;
  }).join('');
  return `<div class="hbars what-bars">${body}</div>`;
}

// month by month, stacked: the four things that come up most (ever, for this filter) keep their colour; the rest is "other"
function monthStack(wSlips, year, top) {
  const now = new Date();
  const months = year === 'all'
    ? Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1))
    : Array.from({ length: 12 }, (_, i) => new Date(year, i, 1));
  const at = (d) => months.findIndex((m) => m.getFullYear() === d.getFullYear() && m.getMonth() === d.getMonth());
  const keys = [...top.map((x) => x.key), 'other'];
  const grid = months.map(() => Object.fromEntries(keys.map((k) => [k, 0])));
  const others = months.map(() => new Map());
  for (const s of wSlips) {
    const i = at(s.at);
    if (i < 0) continue;
    for (const w of s.r.what) {
      const k = w.toLocaleLowerCase();
      if (grid[i][k] !== undefined && k !== 'other') grid[i][k]++;
      else { grid[i].other++; others[i].set(w, (others[i].get(w) || 0) + 1); }
    }
  }
  const series = keys.map((k, i) => (k === 'other' ? { key: k, label: t('Other'), color: OTHER } : { key: k, label: top[i].label, color: WHAT_COLORS[i] }))
    .filter((x) => grid.some((g) => g[x.key] > 0));
  if (!series.length) return '';
  const totals = grid.map((g) => series.reduce((a, x) => a + g[x.key], 0));
  const max = Math.max(1, ...totals), peak = totals.indexOf(Math.max(...totals));
  const long = new Intl.DateTimeFormat(locale() || 'en', { month: 'long', year: 'numeric' });
  const short = new Intl.DateTimeFormat(locale() || 'en', { month: 'short' });
  const cols = months.map((m, i) => {
    const parts = series.filter((x) => grid[i][x.key]).map((x) => x.key === 'other'
      ? `${x.label}: ${[...others[i]].map(([w, n]) => `${w} ${n}×`).join(', ')}` : `${x.label}: ${grid[i][x.key]}×`);
    const tip = `${long.format(m)}\n${parts.length ? parts.join('\n') : t('Nothing noted')}`;
    return `<div class="stk-col" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip.replace(/\n/g, ' · '))}">
      <span class="col-v">${i === peak && totals[i] ? totals[i] : ''}</span>
      <div class="stk-bar" style="height:${((totals[i] / max) * 100).toFixed(1)}%">${series.filter((x) => grid[i][x.key])
        .map((x) => `<i style="flex-grow:${grid[i][x.key]};background:${x.color}"></i>`).join('')}</div>
      <span class="col-l">${esc(short.format(m).replace('.', '').slice(0, 3))}</span></div>`;
  }).join('');
  const legend = series.length > 1 ? `<div class="legend">${series.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.label)}</span>`).join('')}</div>` : '';
  const tableRows = months.map((m, i) => `<tr><td>${esc(long.format(m))}</td>${series.map((x) => `<td>${grid[i][x.key]}</td>`).join('')}<td>${totals[i]}</td></tr>`).join('');
  return `<section class="ins-card"><h3>${t('Month by month')}</h3>
    <p class="ins-sub">${year === 'all' ? t('The last 12 months') : String(year)}${series.length === 1 ? ` · ${esc(series[0].label)}` : ''}</p>
    ${legend}<div class="stk" style="--n:12">${cols}</div>
    <details class="ins-table"><summary>${t('Show as table')}</summary><table><thead><tr><th></th>${series.map((x) => `<th>${esc(x.label)}</th>`).join('')}<th>${t('Total')}</th></tr></thead><tbody>${tableRows}</tbody></table></details></section>`;
}

// every slip as a row – the user's own data, built in the browser (nothing leaves it)
function downloadCSV(slips, year) {
  const sep = getLang() === 'de' ? ';' : ',';
  const cell = (v) => {
    let x = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; // keeps spreadsheets from reading a note as a formula
    return /[",;\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const wd = new Intl.DateTimeFormat(locale() || 'en', { weekday: 'long' });
  const rows = [[t('Date'), t('Time'), t('Weekday'), t('Tree'), t('What'), t('Triggers'), t('Note')],
    ...slips.map(({ h, r, at }) => [`${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`, `${pad(at.getHours())}:${pad(at.getMinutes())}`, wd.format(at),
      h.name, (r.what || []).join(', '), (r.tags || []).map((x) => t((TRIGGER[x] || { label: x }).label)).join(', '), r.note || ''])];
  const csv = '\ufeff' + rows.map((row) => row.map(cell).join(sep)).join('\r\n') + '\r\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `habitree-slips-${year === 'all' ? 'all' : year}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- the view ----------
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ON_DAYS = ['on Mondays', 'on Tuesdays', 'on Wednesdays', 'on Thursdays', 'on Fridays', 'on Saturdays', 'on Sundays'];
const dayIdx = (d) => (d.getDay() + 6) % 7; // Monday first
const PARTS = [[5, 12, 'mornings need a plan.'], [12, 17, 'afternoons need a plan.'], [17, 22, 'evenings need a plan.'], [22, 29, 'late nights need a plan.']];
const partIdx = (h) => Math.max(0, PARTS.findIndex(([a, b]) => (h >= a && h < b) || (h + 24 >= a && h + 24 < b)));
const partOf = (h) => PARTS[partIdx(h)][2];
const IN_PARTS = ['in the morning', 'in the afternoon', 'in the evening', 'late at night'];

export function renderInsights(el, state, filter, onFilter, year = 'all', onYear = () => {}) {
  const habits = state.habits;
  if (filter !== 'all' && !habits.some((h) => h.id === filter)) filter = 'all';
  const ever = slipsOf(habits, filter);
  const now = new Date(), thisYear = now.getFullYear();
  const years = [...new Set([thisYear, ...ever.map((s) => s.at.getFullYear())])].sort((a, b) => b - a);
  if (year !== 'all') year = Number(year);
  if (year !== 'all' && !years.includes(year)) year = 'all';
  const inYear = (s) => year === 'all' || s.at.getFullYear() === year;
  const slips = ever.filter(inYear);
  const chips = `<div class="ins-filter" role="tablist">${[['all', t('All trees')], ...habits.map((h) => [h.id, h.name])]
    .map(([id, name]) => `<button class="chip ${filter === id ? 'on' : ''}" data-filter="${esc(id)}">${esc(name)}</button>`).join('')}</div>`;
  const yearRow = `<div class="ins-years" role="group" aria-label="${esc(t('Year'))}">${[['all', t('All time')], ...years.map((y) => [String(y), String(y)])]
    .map(([id, label]) => `<button class="chip ${String(year) === id ? 'on' : ''}" data-year="${id}" aria-pressed="${String(year) === id}">${esc(label)}</button>`).join('')}
    ${slips.length ? `<button class="chip ins-csv" id="insCsv" title="${esc(t('Every slip of this view as a table for Excel or LibreOffice'))}">⤓ ${t('Export as CSV')}</button>` : ''}</div>`;
  const head = `<div class="ach-head"><div><h2>${t('Insights')}</h2><p class="muted">${t('Patterns in your slips – so you can see the next one coming.')}</p></div></div>`;

  if (slips.length < 3) {
    const msg = year !== 'all'
      ? (slips.length ? tn(slips.length, 'Only {n} slip in {year}.', 'Only {n} slips in {year}.', { year }) : t('Not a single slip in {year} – wonderful.', { year }))
      : (slips.length ? tn(slips.length, 'Only {n} slip so far.', 'Only {n} slips so far.') : t('No slips logged yet – wonderful.'));
    el.innerHTML = head + chips + yearRow + `<div class="ins-empty"><p><b>${msg}</b></p>
      <p class="muted">${t('Patterns show up after a few logged slips. When it happens, pick what led to it or jot a short note – that is what makes this page useful.')}</p></div>`;
    bind(el, onFilter, onYear, slips, year);
    return;
  }

  // triggers
  const counts = {};
  let noted = 0;
  for (const s of slips) {
    if (s.cats.length) noted++;
    for (const c of s.cats) counts[c] = (counts[c] || 0) + 1;
  }
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: t(TRIGGER[id].label), v, of: slips.length, id }));
  const unknown = slips.length - noted;
  if (unknown) rows.push({ label: t('No trigger noted'), v: unknown, of: slips.length, id: 'none' });

  // words that keep coming up in notes but are not in a category
  const words = {};
  for (const s of slips) for (const w of new Set(tokens(s.r.note))) {
    if (w.length < 4 || STOP.has(w) || /^\d+$/.test(w)) continue;
    words[w] = (words[w] || 0) + 1;
  }
  const topWords = Object.entries(words).filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);

  // when
  const byDay = Array(7).fill(0), byHour = Array(24).fill(0);
  for (const s of slips) { byDay[dayIdx(s.at)]++; byHour[s.at.getHours()]++; }
  // riskiest 3-hour window
  let win = 0, winAt = 0;
  for (let h = 0; h < 24; h++) { const v = byHour[h] + byHour[(h + 1) % 24] + byHour[(h + 2) % 24]; if (v > win) { win = v; winAt = h; } }
  const peakDay = byDay.indexOf(Math.max(...byDay));

  // streak trend (per tree, then all together) – the streaks that ended in the chosen year
  const streaks = [];
  for (const h of habits) {
    if (filter !== 'all' && h.id !== filter) continue;
    const pts = [h.startedAt, ...(h.relapses || []).map((r) => r.at)].map((d) => new Date(d).getTime());
    for (let i = 0; i + 1 < pts.length; i++) if (year === 'all' || new Date(pts[i + 1]).getFullYear() === year) streaks.push({ end: pts[i + 1], dur: pts[i + 1] - pts[i] });
  }
  streaks.sort((a, b) => a.end - b.end);
  const avg = (a) => a.reduce((x, y) => x + y.dur, 0) / Math.max(1, a.length);
  const recent = streaks.slice(-3), before = streaks.slice(-6, -3);

  // what it was – only for trees that ask, or that already have answers
  const whatTrees = new Set(habits.filter((h) => h.askWhat || (h.relapses || []).some((r) => r.what && r.what.length)).map((h) => h.id));
  const wScope = slips.filter((s) => whatTrees.has(s.h.id)), wSlips = wScope.filter(hasWhat);
  const items = whatCount(wSlips);
  const top4 = whatCount(ever.filter(hasWhat)).slice(0, 4); // colours follow the thing, not this year's ranking
  const colorOf = (k) => { const i = top4.findIndex((x) => x.key === k); return i >= 0 ? WHAT_COLORS[i] : OTHER; };
  // the year before, over the same stretch of the year when this one is still running
  let prev = null;
  if (year !== 'all') {
    const cut = year === thisYear ? new Date(year - 1, now.getMonth(), now.getDate() + 1).getTime() : Infinity;
    const p = ever.filter((s) => s.at.getFullYear() === year - 1 && s.at.getTime() < cut && whatTrees.has(s.h.id) && hasWhat(s));
    if (p.length) prev = { year: year - 1, partial: cut !== Infinity, items: whatCount(p) };
  }

  // takeaways
  const takeaways = [];
  const top = rows[0] && rows[0].id !== 'none' ? rows[0] : rows[1];
  if (top && top.id !== 'none') takeaways.push(t('<b>{trigger}</b> is your most common trigger – {n} of {total} slips.', { trigger: esc(top.label), n: top.v, total: slips.length }));
  if (byDay[peakDay] >= 2 && byDay[peakDay] / slips.length >= 0.22) takeaways.push(t('Most slips happen <b>{day}</b> ({n} of {total}).', { day: t(ON_DAYS[peakDay]), n: byDay[peakDay], total: slips.length }));
  if (win >= 2) takeaways.push(t('Your riskiest time is between <b>{from} and {to}</b> – {plan}', { from: `${winAt}:00`, to: `${(winAt + 3) % 24}:00`, plan: t(partOf(winAt + 1)) }));
  if (before.length === 3) {
    const r = avg(recent) / Math.max(1, avg(before));
    if (r >= 1.25) takeaways.push(t('Good news: your last three streaks were <b>{x}× longer</b> than the three before.', { x: nf(r) }));
    else if (r <= 0.75) takeaways.push(t('Your recent streaks were shorter than before. That happens – look at the triggers below and pick one to plan for.'));
  }
  const whenOf = (x) => { const k = typical(x.slips); return [k.day >= 0 ? t(ON_DAYS[k.day]) : '', k.part >= 0 ? t(IN_PARTS[k.part]) : ''].filter(Boolean).join(', '); };
  if (items.length && wSlips.length >= 2) {
    const w = items[0], when = whenOf(w);
    takeaways.push(t('Most often it was <b>{what}</b> – {n} of {total} slips with an answer.', { what: esc(w.label), n: w.n, total: wSlips.length }));
    if (when) takeaways.push(t('<b>{what}</b> mostly {when}.', { what: esc(w.label), when }));
  }
  if (prev) {
    const now2 = new Map(items.map((x) => [x.key, x.n]));
    const diffs = [...new Set([...items.map((x) => x.key), ...prev.items.map((x) => x.key)])].map((k) => {
      const p = prev.items.find((x) => x.key === k), c = items.find((x) => x.key === k);
      return { label: (c || p).label, n: now2.get(k) || 0, p: p ? p.n : 0, d: (now2.get(k) || 0) - (p ? p.n : 0) };
    });
    const down = diffs.filter((x) => x.d <= -2).sort((a, b) => a.d - b.d)[0], up = diffs.filter((x) => x.d >= 2).sort((a, b) => b.d - a.d)[0];
    const vs = prev.partial ? t('same time in {year}', { year: prev.year }) : String(prev.year);
    const line = (x) => (x.n ? t('<b>{what}</b>: {n} times instead of {m} ({vs}).', { what: esc(x.label), n: x.n, m: x.p, vs })
      : t('<b>{what}</b>: not once – after {m} times ({vs}).', { what: esc(x.label), m: x.p, vs }));
    if (down) takeaways.push(line(down));
    if (up) takeaways.push(line(up));
  }
  const tip = top && TRIGGER[top.id] ? t(TRIGGER[top.id].tip) : null;

  // the "what" cards
  let whatHTML = '';
  if (whatTrees.size && wScope.length) {
    const missing = wScope.length - wSlips.length;
    if (!wSlips.length) {
      whatHTML = `<section class="ins-card"><h3>${t('What it was')}</h3><p class="ins-sub">${t('Your answers show up here after the next slips.')}</p></section>`;
    } else {
      const wd = new Intl.DateTimeFormat(locale() || 'en', { weekday: 'short' });
      const dayShort = (i) => wd.format(new Date(2024, 0, 1 + i)).replace('.', ''); // 1 Jan 2024 was a Monday
      const date = new Intl.DateTimeFormat(locale() || 'en', { day: 'numeric', month: 'numeric', year: '2-digit' });
      const gone = prev ? prev.items.filter((p) => !items.some((x) => x.key === p.key)) : [];
      const prevN = (k) => (prev ? (prev.items.find((x) => x.key === k) || { n: 0 }).n : 0);
      const vsCell = (k, n) => {
        const p = prevN(k), d = n - p;
        if (!p) return t('new');
        return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} <small>(${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.round((Math.abs(d) / p) * 100)}%)</small>`;
      };
      const tRows = items.slice(0, 15).map((x) => {
        const k = typical(x.slips), last = x.slips[x.slips.length - 1].at;
        const mostly = [k.day >= 0 ? dayShort(k.day) : '', k.part >= 0 ? t(['mornings', 'afternoons', 'evenings', 'nights'][k.part]) : ''].filter(Boolean).join(' · ') || '–';
        return `<tr><td><i class="sw" style="background:${colorOf(x.key)}"></i>${esc(x.label)}</td><td>${x.n}</td><td>${Math.round((x.n / wSlips.length) * 100)}%</td><td>${esc(mostly)}</td><td class="w-last">${esc(date.format(last))}</td>${prev ? `<td>${vsCell(x.key, x.n)}</td>` : ''}</tr>`;
      }).join('') + gone.map((p) => `<tr class="gone"><td><i class="sw" style="background:${colorOf(p.key)}"></i>${esc(p.label)}</td><td>0</td><td>0%</td><td>–</td><td class="w-last">${esc(date.format(p.slips[p.slips.length - 1].at))}</td><td>−${p.n} <small>(−100%)</small></td></tr>`).join('');
      whatHTML = `<div class="ins-grid">
        <section class="ins-card"><h3>${t('What it was')}</h3>
          <p class="ins-sub">${missing ? t('{n} of {total} slips with an answer', { n: wSlips.length, total: wScope.length }) : tn(wSlips.length, '{n} slip with an answer', '{n} slips with an answer')}${wSlips.some((s) => s.r.what.length > 1) ? ` · ${t('a slip can name several things')}` : ''}</p>
          ${whatBars(items, wSlips.length, colorOf)}
          ${table(items.map((x) => x.label), items.map((x) => x.n))}</section>
        ${monthStack(wSlips, year, top4)}
      </div>
      <section class="ins-card"><h3>${t('When it happens')}</h3>
        <p class="ins-sub">${t('“Mostly” shows once something has come up a few times.')}${prev ? ` ${prev.partial ? t('Compared with the same time in {year}.', { year: prev.year }) : t('Compared with {year}.', { year: prev.year })}` : ''}</p>
        <div class="ins-scroll"><table class="what-table"><thead><tr><th>${t('What')}</th><th>×</th><th>${t('Share')}</th><th>${t('Mostly')}</th><th class="w-last">${t('Last time')}</th>${prev ? `<th>${t('vs. {year}', { year: prev.year })}</th>` : ''}</tr></thead>
        <tbody>${tRows}</tbody></table></div></section>`;
    }
  }

  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`);
  const pastYear = year !== 'all' && year !== thisYear;
  el.innerHTML = head + chips + yearRow + `
    <div class="ins-tiles">
      <div class="tile"><span>${t('Slips logged')}</span><b>${slips.length}</b></div>
      <div class="tile"><span>${t('With a trigger')}</span><b>${Math.round((noted / slips.length) * 100)}%</b></div>
      <div class="tile"><span>${t('Average streak')}</span><b>${durShort(avg(streaks))}</b></div>
      ${pastYear ? `<div class="tile"><span>${t('Per month')}</span><b>${nf(slips.length / 12)}</b></div>`
        : `<div class="tile"><span>${t('Last 30 days')}</span><b>${slips.filter((s) => s.at > Date.now() - 30 * 864e5).length}</b></div>`}
    </div>
    ${takeaways.length ? `<section class="ins-card ins-take"><h3>${t('What stands out')}</h3><ul>${takeaways.map((x) => `<li>${x}</li>`).join('')}</ul>${tip ? `<p class="ins-tip">${esc(tip)}</p>` : ''}</section>` : ''}
    ${whatHTML}
    <div class="ins-grid">
      ${hbars(t('Triggers'), rows, unknown ? t('Tip: pick a trigger or write a note when you log a slip.') : '')}
      ${columns(t('Weekdays'), DAYS.map((d) => t(d)), byDay, { fmtTick: (l) => l.slice(0, 2) })}
    </div>
    ${columns(t('Time of day'), hours, byHour, { fmtTick: (l, i) => (i % 3 === 0 ? String(i) : ''), peakNote: t('Hours in your local time') })}
    ${topWords.length ? `<section class="ins-card"><h3>${t('Often in your notes')}</h3><div class="ins-words">${topWords.map(([w, v]) => `<span class="chip">${esc(w)} <b>${v}</b></span>`).join('')}</div></section>` : ''}`;
  bind(el, onFilter, onYear, slips, year);
}

function bind(el, onFilter, onYear, slips, year) {
  el.querySelectorAll('[data-filter]').forEach((b) => b.onclick = () => onFilter(b.dataset.filter));
  el.querySelectorAll('[data-year]').forEach((b) => b.onclick = () => onYear(b.dataset.year === 'all' ? 'all' : Number(b.dataset.year)));
  el.querySelector('#insCsv')?.addEventListener('click', () => downloadCSV(slips, year));
  // one shared tooltip for bars (hover on desktop, tap on touch)
  let tip = document.querySelector('.ins-tooltip');
  if (!tip) { tip = document.createElement('div'); tip.className = 'ins-tooltip'; tip.hidden = true; document.body.appendChild(tip); }
  const show = (t, x, y) => { tip.textContent = t.dataset.tip; tip.hidden = false; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
  el.querySelectorAll('[data-tip]').forEach((t) => {
    t.addEventListener('pointerenter', (e) => show(t, e.clientX, e.clientY));
    t.addEventListener('pointermove', (e) => show(t, e.clientX, e.clientY));
    t.addEventListener('pointerleave', () => { tip.hidden = true; });
    t.addEventListener('focus', () => { const r = t.getBoundingClientRect(); show(t, r.left + r.width / 2, r.top); });
    t.addEventListener('blur', () => { tip.hidden = true; });
  });
}
