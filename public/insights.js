// Insights: patterns in your slips – triggers (from the chips and from your notes, German or English),
// weekdays and times of day, plus a few plain-language takeaways.

import { t, tn, nf, durShort } from './i18n.js';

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

// ---------- the view ----------
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ON_DAYS = ['on Mondays', 'on Tuesdays', 'on Wednesdays', 'on Thursdays', 'on Fridays', 'on Saturdays', 'on Sundays'];
const dayIdx = (d) => (d.getDay() + 6) % 7; // Monday first
const PARTS = [[5, 12, 'mornings need a plan.'], [12, 17, 'afternoons need a plan.'], [17, 22, 'evenings need a plan.'], [22, 29, 'late nights need a plan.']];
const partOf = (h) => (PARTS.find(([a, b]) => (h >= a && h < b) || (h + 24 >= a && h + 24 < b)) || PARTS[3])[2];

export function renderInsights(el, state, filter, onFilter) {
  const habits = state.habits;
  if (filter !== 'all' && !habits.some((h) => h.id === filter)) filter = 'all';
  const slips = slipsOf(habits, filter);
  const chips = `<div class="ins-filter" role="tablist">${[['all', t('All trees')], ...habits.map((h) => [h.id, h.name])]
    .map(([id, name]) => `<button class="chip ${filter === id ? 'on' : ''}" data-filter="${esc(id)}">${esc(name)}</button>`).join('')}</div>`;
  const head = `<div class="ach-head"><div><h2>${t('Insights')}</h2><p class="muted">${t('Patterns in your slips – so you can see the next one coming.')}</p></div></div>`;

  if (slips.length < 3) {
    el.innerHTML = head + chips + `<div class="ins-empty"><p><b>${slips.length ? tn(slips.length, 'Only {n} slip so far.', 'Only {n} slips so far.') : t('No slips logged yet – wonderful.')}</b></p>
      <p class="muted">${t('Patterns show up after a few logged slips. When it happens, pick what led to it or jot a short note – that is what makes this page useful.')}</p></div>`;
    bind(el, onFilter);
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

  // streak trend (per tree, then all together)
  const streaks = [];
  for (const h of habits) {
    if (filter !== 'all' && h.id !== filter) continue;
    const pts = [h.startedAt, ...(h.relapses || []).map((r) => r.at)].map((d) => new Date(d).getTime());
    for (let i = 0; i + 1 < pts.length; i++) streaks.push({ end: pts[i + 1], dur: pts[i + 1] - pts[i] });
  }
  streaks.sort((a, b) => a.end - b.end);
  const avg = (a) => a.reduce((x, y) => x + y.dur, 0) / Math.max(1, a.length);
  const recent = streaks.slice(-3), before = streaks.slice(-6, -3);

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
  const tip = top && TRIGGER[top.id] ? t(TRIGGER[top.id].tip) : null;

  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`);
  el.innerHTML = head + chips + `
    <div class="ins-tiles">
      <div class="tile"><span>${t('Slips logged')}</span><b>${slips.length}</b></div>
      <div class="tile"><span>${t('With a trigger')}</span><b>${Math.round((noted / slips.length) * 100)}%</b></div>
      <div class="tile"><span>${t('Average streak')}</span><b>${durShort(avg(streaks))}</b></div>
      <div class="tile"><span>${t('Last 30 days')}</span><b>${slips.filter((s) => s.at > Date.now() - 30 * 864e5).length}</b></div>
    </div>
    ${takeaways.length ? `<section class="ins-card ins-take"><h3>${t('What stands out')}</h3><ul>${takeaways.map((x) => `<li>${x}</li>`).join('')}</ul>${tip ? `<p class="ins-tip">${esc(tip)}</p>` : ''}</section>` : ''}
    <div class="ins-grid">
      ${hbars(t('Triggers'), rows, unknown ? t('Tip: pick a trigger or write a note when you log a slip.') : '')}
      ${columns(t('Weekdays'), DAYS.map((d) => t(d)), byDay, { fmtTick: (l) => l.slice(0, 2) })}
    </div>
    ${columns(t('Time of day'), hours, byHour, { fmtTick: (l, i) => (i % 3 === 0 ? String(i) : ''), peakNote: t('Hours in your local time') })}
    ${topWords.length ? `<section class="ins-card"><h3>${t('Often in your notes')}</h3><div class="ins-words">${topWords.map(([w, v]) => `<span class="chip">${esc(w)} <b>${v}</b></span>`).join('')}</div></section>` : ''}`;
  bind(el, onFilter);
}

function bind(el, onFilter) {
  el.querySelectorAll('[data-filter]').forEach((b) => b.onclick = () => onFilter(b.dataset.filter));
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
