// The numbers behind the Insights page – plain functions without the DOM, so Node can test them.
// A "period" is { from, to, year }: one calendar year (a running year ends today) or everything
// since tracking began. Times are milliseconds; days are local calendar days.

import { streaksOf, currentStart, DAY, dayKey } from './game.js';

const ts = (d) => new Date(d).getTime();
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const nextDay = (t) => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() + 1); return d.getTime(); };

// the stretch of time a view covers
export function periodOf(habits, year, now = Date.now()) {
  if (year === 'all') {
    const from = habits.length ? Math.min(now, ...habits.map((h) => ts(h.startedAt))) : now;
    return { from, to: nextDay(now), year: 'all', running: true };
  }
  const from = new Date(year, 0, 1).getTime(), end = new Date(year + 1, 0, 1).getTime();
  return { from, to: Math.min(end, nextDay(now)), year, running: end > now };
}

// the same stretch one year earlier: a running year is compared with the same days of the year before
export function prevPeriod(p) {
  if (p.year === 'all') return null;
  const from = new Date(p.year - 1, 0, 1).getTime();
  if (!p.running) return { from, to: new Date(p.year, 0, 1).getTime(), year: p.year - 1, running: false };
  const last = new Date(p.to - 1); // the last day of this period, one year back
  return { from, to: new Date(p.year - 1, last.getMonth(), last.getDate() + 1).getTime(), year: p.year - 1, running: false, partial: true };
}

export const inP = (t, p) => t >= p.from && t < p.to;
const overlap = (a, b, p, now) => Math.max(0, Math.min(b, p.to, now) - Math.max(a, p.from));

// was any of these trees tracked during the period at all?
export const trackedIn = (habits, p) => habits.some((h) => ts(h.startedAt) < p.to);

// every streak: start, end (the slip that ended it, or now), the slip that ended it, and whether it is still running
export function allStreaks(habits, now = Date.now()) {
  const out = [];
  for (const h of habits) {
    const rel = h.relapses || [];
    const list = streaksOf(h, now);
    list.forEach((s, i) => out.push({ h, start: s.start, end: s.end, dur: s.dur, running: i === list.length - 1, by: rel[i] || null }));
  }
  return out;
}

export function slipsIn(habits, p) {
  const out = [];
  for (const h of habits) for (const r of h.relapses || []) if (inP(ts(r.at), p)) out.push({ h, r, at: new Date(r.at) });
  return out.sort((a, b) => a.at - b.at);
}

// days without a slip: a day counts once one of the trees was tracked on it, and is clean when none of them slipped.
// Today counts as well (clean so far).
export function cleanDays(habits, p, now = Date.now()) {
  if (!habits.length) return { clean: 0, days: 0 };
  const first = Math.max(startOfDay(p.from), startOfDay(Math.min(...habits.map((h) => ts(h.startedAt)))));
  const end = Math.min(p.to, nextDay(now));
  const slipDays = new Set();
  for (const h of habits) for (const r of h.relapses || []) slipDays.add(dayKey(new Date(r.at)));
  let clean = 0, days = 0;
  for (const d = new Date(first); d.getTime() < end; d.setDate(d.getDate() + 1)) {
    days++;
    if (!slipDays.has(dayKey(d))) clean++;
  }
  return { clean, days };
}

// the main numbers of a period
export function summary(habits, p, now = Date.now()) {
  const streaks = allStreaks(habits, now);
  const ended = streaks.filter((s) => !s.running && inP(s.end, p));
  const longest = Math.max(0, ...streaks.map((s) => overlap(s.start, s.end, p, now)));
  const money = habits.reduce((a, h) => a + (h.costPerDay || 0) * streaksOf(h, now).reduce((x, s) => x + overlap(s.start, s.end, p, now), 0) / DAY, 0);
  const urges = habits.reduce((a, h) => a + (h.urges || []).filter((u) => inP(ts(u.at), p)).length, 0);
  const slips = slipsIn(habits, p).length;
  return {
    slips, urges, money, longest,
    avg: ended.length ? ended.reduce((a, s) => a + s.dur, 0) / ended.length : null,
    streaksEnded: ended.length,
    ...cleanDays(habits, p, now),
  };
}

// slips per calendar month: an array of { y, m, n }; months before tracking began are null
export function monthly(habits, fromY, fromM, count, now = Date.now()) {
  const start = Math.min(...habits.map((h) => ts(h.startedAt)));
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = new Date(fromY, fromM + i, 1), b = new Date(fromY, fromM + i + 1, 1);
    const tracked = b.getTime() > start && a.getTime() <= now;
    out.push({ y: a.getFullYear(), m: a.getMonth(), n: tracked ? slipsIn(habits, { from: a.getTime(), to: b.getTime() }).length : null });
  }
  return out;
}

// a trailing average over the last k values that are there
export const rolling = (vals, k = 3) => vals.map((v, i) => {
  if (v === null) return null;
  const w = vals.slice(Math.max(0, i - k + 1), i + 1).filter((x) => x !== null);
  return w.reduce((a, x) => a + x, 0) / w.length;
});

// P(X ≥ k) for a Poisson count with mean mu
function poissonTail(mu, k) {
  let term = Math.exp(-mu), sum = term;
  for (let i = 1; i < k; i++) { term *= mu / i; sum += term; }
  return Math.max(0, 1 - sum);
}

// How long streaks last: the share that reached each milestone. Kaplan–Meier, so a streak that is
// still running counts for as long as it has run. Milestones beyond the longest streak are left out.
export const MILESTONES = [1, 3, 7, 14, 30, 90, 180, 365];
export function survival(streaks) {
  const obs = streaks.map((s) => ({ t: s.dur / DAY, event: !s.running })).sort((a, b) => a.t - b.t);
  const maxT = obs.length ? obs[obs.length - 1].t : 0;
  // the curve: after each time a streak ended, the share still going
  const steps = [];
  let S = 1, n = obs.length;
  for (let i = 0; i < obs.length;) {
    const t0 = obs[i].t;
    let d = 0, c = 0;
    while (i < obs.length && obs[i].t === t0) { if (obs[i].event) d++; else c++; i++; }
    if (d && n > 0) { S *= 1 - d / n; steps.push({ t: t0, S }); }
    n -= d + c;
  }
  const share = (m) => { let v = 1; for (const st of steps) { if (st.t >= m) break; v = st.S; } return v; }; // lasted at least m days
  const points = MILESTONES.filter((m) => m <= maxT).map((days) => ({ days, share: share(days) }));
  const half = steps.find((st) => st.S <= 0.5);
  // where the risk per day is clearly highest: endings per streak-day in each stretch, against the average
  const ended = obs.filter((o) => o.event).length, exposure = obs.reduce((a, o) => a + o.t, 0);
  let risk = null;
  if (ended && exposure > 0) {
    const avg = ended / exposure, edges = [0, ...MILESTONES];
    for (let i = 0; i + 1 < edges.length; i++) {
      const a = edges[i], b = edges[i + 1];
      const d = obs.filter((o) => o.event && o.t >= a && o.t < b).length;
      const e = obs.reduce((x, o) => x + Math.max(0, Math.min(o.t, b) - a), 0);
      if (d >= 3 && e > 0) {
        const ratio = d / e / avg;
        // only when chance alone would rarely give that many endings there (Poisson, 5 %)
        if (ratio >= 1.5 && poissonTail(d / ratio, d) < 0.05 && (!risk || ratio > risk.ratio)) risk = { from: a, to: b, ratio, ended: d };
      }
    }
  }
  // once past a week (or three days, or one): how many went on to a month (or two weeks, or a week)
  let after = null;
  for (const [a, b] of [[7, 30], [3, 14], [1, 7]]) {
    const pa = points.find((x) => x.days === a), pb = points.find((x) => x.days === b);
    if (pa && pb && pa.share > 0) { after = { from: a, to: b, share: pb.share / pa.share }; break; }
  }
  return { n: obs.length, ended, points, median: half ? half.t * DAY : null, risk, after };
}

// weekday (Monday first) × three-hour block
export function weekGrid(slips) {
  const grid = Array.from({ length: 7 }, () => Array(8).fill(0));
  for (const s of slips) grid[(s.at.getDay() + 6) % 7][Math.floor(s.at.getHours() / 3)]++;
  return grid;
}

// one row per tree for the comparison table
export function treeRows(habits, p, prev, now = Date.now()) {
  return habits.map((h) => {
    const one = [h], s = summary(one, p, now);
    const q = prev && trackedIn(one, prev) ? summary(one, prev, now) : null;
    return { h, current: now - currentStart(h), ...s, prev: q };
  });
}
