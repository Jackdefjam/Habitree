// Small charts for the Insights page, drawn on the paper card. Colours were checked with the dataviz
// validator against the card (#f9f4ea): bars and the comparison line pass as a pair (CVD ΔE 16.0,
// normal 26.1, both over 3:1); the heat ramp is one hue, light to dark, its lightest step 2.02:1.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const BAR = '#5a8f3f', PEAK = '#2f5f22', LINE = '#8e4a8a', PAPER = '#f9f4ea';
export const RAMP = ['#95b977', '#72a153', '#518638', '#366b25', '#1f4b16'];

// ---------- one tooltip for the page: hover with a mouse, tap on touch, focus with the keyboard ----------
function tipEl() {
  let el = document.querySelector('.ins-tooltip');
  if (!el) { el = document.createElement('div'); el.className = 'ins-tooltip'; el.hidden = true; document.body.appendChild(el); }
  return el;
}
export function showTip(text, x, y) {
  const el = tipEl();
  el.textContent = text;
  el.hidden = false;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
}
export const hideTip = () => { tipEl().hidden = true; };

// charts that are measured follow their card's width; the observers go when the page is drawn anew
let observers = [];
export function resetCharts() { observers.forEach((o) => o.disconnect()); observers = []; hideTip(); }

// a round scale for counts: about four steps, whole numbers
function scale(v) {
  const raw = Math.max(1, v) / 4, p = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw));
  return { step, max: Math.max(step, Math.ceil(v / step) * step) };
}
// a bar with a rounded top that sits square on the baseline
const barPath = (x, y, w, h, r = 4) => {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};
const f1 = (v) => Math.round(v * 10) / 10;

/** Monthly bars with a comparison line (last year, or a moving average), a crosshair and a tooltip.
 *  cfg: { labels, long, bars: { name, values }, line: { name, values } | null, fmt, title } */
export function trendChart(el, cfg) {
  let lastW = 0, at = -1;
  const draw = () => {
    const W = Math.max(260, Math.round(el.clientWidth)), H = 200;
    lastW = W;
    const m = { l: 28, r: 8, t: 18, b: 24 }, n = cfg.labels.length, pw = W - m.l - m.r, ph = H - m.t - m.b, band = pw / n;
    const vals = [...cfg.bars.values, ...(cfg.line ? cfg.line.values : [])].filter((v) => v !== null && v !== undefined);
    const { step, max } = scale(Math.max(0, ...vals));
    const x = (i) => m.l + band * (i + 0.5), y = (v) => m.t + ph - (v / max) * ph;
    const bw = Math.max(4, Math.min(24, band * 0.62));
    let s = '';
    for (let v = 0; v <= max; v += step) s += `<line class="tg" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ty" x="${m.l - 7}" y="${y(v) + 3.5}">${v}</text>`;
    const peak = cfg.bars.values.indexOf(Math.max(...cfg.bars.values.map((v) => v || 0)));
    cfg.bars.values.forEach((v, i) => {
      if (v) s += `<path d="${barPath(x(i) - bw / 2, y(v), bw, y(0) - y(v))}" fill="${BAR}"/>`;
      const lv = cfg.line ? cfg.line.values[i] : null, over = lv !== null && lv !== undefined && Math.abs(y(lv) - y(v)) < 14 ? Math.min(y(lv) - 6, y(v)) : y(v);
      if (i === peak && v) s += `<text class="tv" x="${x(i)}" y="${over - 6}">${v}</text>`; // above the line's dot when they meet
    });
    if (cfg.line) {
      const runs = [];
      let run = [];
      cfg.line.values.forEach((v, i) => { if (v === null || v === undefined) { if (run.length) runs.push(run); run = []; } else run.push([x(i), y(v)]); });
      if (run.length) runs.push(run);
      for (const r of runs) s += `<path d="M${r.map((p) => p.map((c) => c.toFixed(1)).join(',')).join('L')}" fill="none" stroke="${LINE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (n <= 12) for (const r of runs) for (const [px, py] of r) s += `<circle cx="${px}" cy="${py}" r="4" fill="${LINE}" stroke="${PAPER}" stroke-width="2"/>`;
    }
    const every = n > 18 ? 3 : n > 12 ? 2 : 1;
    cfg.labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) s += `<text class="tx" x="${x(i)}" y="${H - 7}">${esc(l)}</text>`; });
    s += `<line class="tcross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ph}" visibility="hidden"/><circle class="tdot" r="5" fill="${LINE}" stroke="${PAPER}" stroke-width="2" visibility="hidden"/>`;
    s += `<rect class="thit" x="${m.l}" y="0" width="${pw}" height="${H}" fill="transparent"/>`;
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(cfg.title)}">${s}</svg>`;
    const svg = el.firstChild, cross = svg.querySelector('.tcross'), dot = svg.querySelector('.tdot');
    const show = (i, cx, cy) => {
      at = i;
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      const lv = cfg.line ? cfg.line.values[i] : null;
      if (lv !== null && lv !== undefined) { dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(lv)); dot.setAttribute('visibility', 'visible'); } else dot.setAttribute('visibility', 'hidden');
      const bv = cfg.bars.values[i];
      const lines = [cfg.long[i], `${cfg.bars.name}: ${bv === null || bv === undefined ? '–' : cfg.fmt(bv)}`];
      if (cfg.line) lines.push(`${cfg.line.name}: ${lv === null || lv === undefined ? '–' : cfg.fmt(f1(lv))}`);
      const r = svg.getBoundingClientRect();
      showTip(lines.join('\n'), cx ?? r.left + x(i), cy ?? r.top + m.t + 4);
    };
    const hide = () => { at = -1; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); hideTip(); };
    const idx = (e) => Math.max(0, Math.min(n - 1, Math.floor((e.clientX - svg.getBoundingClientRect().left - m.l) / band)));
    svg.addEventListener('pointermove', (e) => show(idx(e), e.clientX, e.clientY));
    svg.addEventListener('pointerdown', (e) => show(idx(e), e.clientX, e.clientY));
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('focus', () => show(at >= 0 ? at : n - 1));
    svg.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      show(Math.max(0, Math.min(n - 1, (at < 0 ? n - 1 : at) + (e.key === 'ArrowLeft' ? -1 : 1))));
    });
  };
  draw();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => { if (Math.abs(Math.round(el.clientWidth) - lastW) > 4) draw(); });
    ro.observe(el);
    observers.push(ro);
  }
}

/** Columns that only go down: the share of streaks that lasted at least n days. */
export function survivalCols(points, { tip, label, marks, pc = (n) => `${n}%` }) {
  return `<div class="cols surv" style="--n:${points.length}"><span class="surv-top">${pc(100)}</span>${points.map((p, i) => {
    const text = tip(p);
    return `<div class="col" data-tip="${esc(text)}" tabindex="0" aria-label="${esc(text)}">
      <span class="col-v">${marks.has(i) ? pc(Math.round(p.share * 100)) : ''}</span>
      <i style="height:${Math.max(0, p.share * 100).toFixed(1)}%;background:${BAR}"></i>
      <span class="col-l">${esc(label(p))}</span></div>`;
  }).join('')}</div>`;
}

/** Weekday × three-hour block: one hue, darker is more (relative to the busiest cell). Empty cells stay paper. */
export function weekHeat(grid, { days, blocks, tip }) {
  const max = Math.max(0, ...grid.flat());
  const step = (v) => (!v ? -1 : Math.max(0, Math.min(RAMP.length - 1, Math.ceil((v / max) * RAMP.length) - 1)));
  let peak = null;
  grid.forEach((row, d) => row.forEach((v, b) => { if (v && (!peak || v > peak.v)) peak = { d, b, v }; }));
  const head = `<span></span>${blocks.map((b) => `<span class="hm-h">${esc(b)}</span>`).join('')}`;
  const rows = grid.map((row, d) => `<span class="hm-d">${esc(days[d])}</span>${row.map((v, b) => {
    const s = step(v), text = tip(d, b, v);
    const isPeak = peak && peak.d === d && peak.b === b;
    return `<i class="hm-c${s < 0 ? ' hm-0' : ''}" style="${s >= 0 ? `background:${RAMP[s]}` : ''}" data-tip="${esc(text)}" tabindex="0" aria-label="${esc(text)}">${isPeak ? v : ''}</i>`;
  }).join('')}`).join('');
  const ramp = max <= 1 ? [RAMP[RAMP.length - 1]] : RAMP;
  return `<div class="hm">${head}${rows}</div>
    <div class="hm-legend" aria-hidden="true"><span>0</span><i class="hm-c hm-0"></i><span class="hm-gap"></span><span>1</span>${ramp.map((c) => `<i class="hm-c" style="background:${c}"></i>`).join('')}${max > 1 ? `<span>${max}</span>` : ''}</div>`;
}
