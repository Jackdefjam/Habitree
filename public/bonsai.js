// Papercraft bonsai. Same seed => same tree character; the stage (0–32) decides how far it has grown.
// Returns an SVG string, viewBox 200 x 200, soil line at y = 164.

import { PALETTES, MAX_STAGE, potTierFor, cleanStyle } from './game.js';
import { f, rng, smooth, scallop, P, fold, hard, G, gshadow, star, crane, SH } from './paper.js';

const BARK = { light: '#957459', dark: '#6e533f', line: '#5a4232' };
const STEM = { light: '#a6b976', dark: '#7d9452' };
const SOIL = '#5a4331';
const BASE = 164;

// What each stage adds. Every stage changes something visible.
export function traits(s) {
  const tree = s >= 9;
  const nbTable = [0, 1, 2, 3, 3, 4, 5, 5, 5, 6, 6, 7];
  return {
    tree,
    g: tree ? Math.min(1, 0.12 + (0.88 * (s - 9)) / 20) : 0,
    nb: tree ? nbTable[Math.min(s - 9, nbTable.length - 1)] : 0,
    layers: s >= 17 ? 3 : s >= 13 ? 2 : 1,
    sub: s >= 22 ? 7 : s >= 21 ? 5 : s >= 20 ? 3 : s >= 19 ? 2 : 0,
    nebari: s >= 16 ? Math.min(1, (s - 15) / 8) : 0,
    moss: s >= 24 ? 4 : s >= 20 ? 3 : s >= 16 ? 2 : s >= 12 ? 1 : 0,
    stone: s >= 15,
    flowers: s >= 27 ? 14 : s >= 26 ? 9 : s >= 25 ? 4 : 0,
    bark: s >= 23,
    jin: s >= 28,
    crane: s >= 30,
    sparkle: s >= 32,
    pot: potTierFor(s),
  };
}
// stage at which branch i first appears
const branchStage = (i) => { for (let s = 9; s <= 20; s++) if (traits(s).nb > i) return s; return 99; };

// ---------- pots ----------
const POTS = [
  { // kraft nursery cup
    soil: 18, shadow: 23,
    draw: () =>
      fold('M80,165 L120,165 L116,188 L84,188Z', '#cda476', '#ad8456') +
      `<path d="M92,167 L93.5,187 M108,167 L106.5,187" stroke="#9e774d" stroke-width=".6" opacity=".6"/>` +
      fold('M77.5,161.5 L122.5,161.5 L121.5,166.5 L78.5,166.5Z', '#dcb88a', '#c19b6a'),
  },
  { // terracotta
    soil: 24, shadow: 30,
    draw: () =>
      fold('M74,167 L126,167 L119,189 L81,189Z', '#cd774f', '#ab5b3c') +
      `<path d="M76,171.5 L124,171.5" stroke="#b5623f" stroke-width=".8"/>` +
      fold('M71,161.5 L129,161.5 L128,167.5 L72,167.5Z', '#df9068', '#c4744f'),
  },
  { // slate rectangle with feet
    soil: 39, shadow: 46,
    draw: () =>
      fold('M66,181 L77,181 L76,186 L67,186Z M123,181 L134,181 L133,186 L124,186Z', '#4a4845', '#393735') +
      fold('M58,166 L142,166 L138,182 L62,182Z', '#64625c', '#4e4c48') +
      fold('M56,161.5 L144,161.5 L143.5,166.5 L56.5,166.5Z', '#7a7871', '#62605b'),
  },
  { // indigo glaze, oval
    soil: 41, shadow: 48,
    draw: () =>
      fold('M70,182 L80,182 L79,187 L71,187Z M120,182 L130,182 L129,187 L121,187Z', '#2f4568', '#233755') +
      fold('M57,166 L143,166 Q141,184 124,185 L76,185 Q59,184 57,166Z', '#47669c', '#334f7e') +
      `<path d="M62,172 Q100,176.5 138,172" stroke="#8ea8cc" stroke-width="1" fill="none" opacity=".7"/>` +
      fold('M54,161.5 L146,161.5 L145.5,166.5 L54.5,166.5Z', '#5a7cab', '#44658f'),
  },
  { // celadon with cut-paper band
    soil: 43, shadow: 50,
    draw: () => {
      let dia = '';
      for (let x = 66; x <= 134; x += 8.5) dia += `M${x},171.8 L${x + 3},175 L${x},178.2 L${x - 3},175Z `;
      return fold('M66,183 L78,183 L77,188 L67,188Z M122,183 L134,183 L133,188 L123,188Z', '#6f8f7a', '#5a7a66') +
        fold('M55,166 L145,166 L141,184 L59,184Z', '#a9c7b1', '#8baf97') +
        `<path d="${dia}" fill="#d3e4d6"/>` +
        fold('M52,161.5 L148,161.5 L147.5,166.5 L52.5,166.5Z', '#bfd8c5', '#a2c1ac');
    },
  },
  { // black lacquer with gold
    soil: 45, shadow: 52,
    draw: () =>
      fold('M64,184 L77,184 L76,189 L65,189Z M123,184 L136,184 L135,189 L124,189Z', '#e2b951', '#c09631') +
      fold('M53,167 L147,167 L142,185 L58,185Z', '#3b352f', '#29251f') +
      `<path d="M57,181.5 L143,181.5" stroke="#cfa53e" stroke-width="1.1"/>` +
      `<circle cx="100" cy="175.5" r="5.6" fill="#e0b84f"/><circle cx="100" cy="175.5" r="3.4" fill="none" stroke="#a37d26" stroke-width=".8"/>` +
      `<path d="${star(100, 175.5, 2.3, 5, 0.45)}" fill="#a37d26"/>` +
      fold('M50,161.5 L150,161.5 L149.5,167.5 L50.5,167.5Z', '#ecc65c', '#cba03a'),
  },
];

// ---------- seasons ----------
// The app sets the current season once (auto by date, or fixed in the settings).
let SEASON = null;
let SNOW = false, SEASON_NOW = null; // set while one tree is being drawn
export function setSeason(season) { SEASON = season || null; }
export function getSeason() { return SEASON; }

const SNOW_C = '#fdfdf9', SNOW_SH = '#9fb0bd';
// autumn colours per leaf palette (pine and the special palettes stay as they are)
const AUTUMN = {
  moss:     { dark: '#9a5a2a', mid: '#c98a3c', light: '#e8b85c' },
  maple:    { dark: '#7c1f17', mid: '#b33a26', light: '#e2673f' },
  blossom:  { dark: '#a8442e', mid: '#d06a3f', light: '#ee9c64' },
  ginkgo:   { dark: '#c4930f', mid: '#ecc21f', light: '#f8e27a' },
  wisteria: { dark: '#8a4a3a', mid: '#b86d45', light: '#e0a368' },
};
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
}
function seasonal(pal, key, season) {
  if (season === 'autumn' && AUTUMN[key]) return { ...pal, ...AUTUMN[key] };
  if (season === 'winter') return { ...pal, dark: mix(pal.dark, '#7d8a86', 0.22), mid: mix(pal.mid, '#93a09c', 0.22), light: mix(pal.light, '#c2ccc8', 0.22) };
  return pal;
}

function pot(tier) {
  const p = POTS[tier];
  let snow = '';
  if (SNOW) {
    const d = scallop(100, 163.4, p.soil * 2 + 8, 3.6, Math.round(p.soil / 4), [0.3, 0.8, 0.5, 0.2]);
    snow = hard(d, 0.25, 0, 0.9) + P(d, SNOW_C);
  }
  return gshadow(100, 190.5, p.shadow, 3.4, 0.14) + G(p.draw()) +
    `<ellipse cx="100" cy="163.8" rx="${p.soil}" ry="2.3" fill="${SNOW ? '#eef0ec' : SOIL}"/>` + (snow ? G(snow) : '');
}

// ---------- backdrop for cards ----------
// drawn relative to the (zoomed) view box so it always fills the frame
export function backdrop(pal, x0, y0, w) {
  const X = (u) => f(x0 + u * w), Y = (v) => f(y0 + v * w);
  return `<g class="bd">
    <circle cx="100" cy="${Y(0.43)}" r="${f(w * 0.31)}" fill="${pal.light}" opacity=".34" filter="url(#pc)"/>
    <circle cx="100" cy="${Y(0.43)}" r="${f(w * 0.225)}" fill="#fff9ee" opacity=".55"/>
    <path d="M${X(-0.1)},${Y(0.79)} C${X(0.1)},${Y(0.7)} ${X(0.32)},${Y(0.74)} ${X(0.5)},${Y(0.76)} C${X(0.7)},${Y(0.785)} ${X(0.84)},${Y(0.68)} ${X(1.1)},${Y(0.73)} L${X(1.1)},${Y(1.1)} L${X(-0.1)},${Y(1.1)}Z" fill="#e6dac3" filter="url(#pc)"/>
    <path d="M${X(-0.1)},${Y(0.895)} C${X(0.15)},${Y(0.84)} ${X(0.38)},${Y(0.865)} ${X(0.56)},${Y(0.88)} C${X(0.75)},${Y(0.895)} ${X(0.91)},${Y(0.84)} ${X(1.1)},${Y(0.86)} L${X(1.1)},${Y(1.1)} L${X(-0.1)},${Y(1.1)}Z" fill="#d9cbaf" filter="url(#pc)"/>
  </g>`;
}

// ---------- pieces ----------
function leaf(x, y, deg, len, wid, light, dark) {
  const a = (deg * Math.PI) / 180;
  const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len;
  const nx = -Math.sin(a), ny = Math.cos(a);
  const mx = x + Math.cos(a) * len * 0.45, my = y + Math.sin(a) * len * 0.45;
  const c1 = [mx + nx * wid * 1.9, my + ny * wid * 1.9], c2 = [mx - nx * wid * 1.9, my - ny * wid * 1.9];
  const h1 = `M${f(x)},${f(y)} Q${f(c1[0])},${f(c1[1])} ${f(tx)},${f(ty)}Z`;
  const h2 = `M${f(x)},${f(y)} Q${f(c2[0])},${f(c2[1])} ${f(tx)},${f(ty)}Z`;
  const [up, down] = c1[1] + c1[0] * 0.3 < c2[1] + c2[0] * 0.3 ? [h1, h2] : [h2, h1];
  return P(up, light) + P(down, dark);
}

function seedShape(cx, cy, rot, scale = 1) {
  const d = 'M-6,0 Q-5.5,-4.2 0,-4.2 Q5.5,-4.2 6,0 Q5.2,3.6 0,3.8 Q-5.2,3.6 -6,0Z';
  return `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(rot)}) scale(${scale})">${fold(d, '#c79b6b', '#98713f', 'cpT')}</g>`;
}

const stem = (d, w = 2.4) =>
  `<path d="${d}" fill="none" stroke="${STEM.dark}" stroke-width="${w}" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="${STEM.light}" stroke-width="${f(w * 0.42)}" stroke-linecap="round" transform="translate(-.45 0)"/>`;

function seedling(s, pal, rot) {
  const { light: LL, mid: L, dark: D } = pal;
  switch (s) {
    case 0: return G(seedShape(100, 162.6, rot * 0.5));
    case 1: return G(seedShape(100, 162.4, rot * 0.5) +
      `<path d="M96.5,161.2 l2,1.1 l1.7,-1.4 l2.1,1" stroke="#efe2c4" stroke-width=".8" fill="none"/>` +
      P('M104.6,161.6 L108.2,158.4 L107,162.4Z', STEM.light));
    case 2: return G(`<path d="M97,163.6 Q91,166.6 85.5,165.2" stroke="#f1e7d1" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
      seedShape(100, 162.4, -8) + stem('M104,161.5 Q106.5,157.5 109.5,156.6', 1.8));
    case 3: return G(stem('M100,164 C100,151 108.5,147 110.5,152.5 C111.4,155.5 110.2,158 108.6,159.6', 2.5) + seedShape(108.4, 160.6, 68, 0.72));
    case 4: return G(stem('M100,164 C100,157 101,152 100,146') +
      leaf(100, 146.5, -103, 8.5, 1.5, L, D) + leaf(100, 146.5, -77, 8.5, 1.5, LL, L) +
      P('M95.6,140.4 Q100,133.6 104.4,140.4 Q100,142 95.6,140.4Z', '#a17748'));
    case 5: return G(stem('M100,164 C99,156 101,150 100,142') +
      leaf(100, 142, 198, 11, 2.6, LL, L) + leaf(100, 142, -18, 11, 2.6, LL, L)) + G(seedShape(113, 163.2, 24, 0.6));
    case 6: return G(stem('M100,164 C99,155 101,146 100,136.5') +
      leaf(100.3, 147, 200, 10, 2.4, LL, L) + leaf(100.3, 147, -20, 10, 2.4, LL, L) + leaf(100, 137, -88, 11, 2, L, D));
    case 7: return G(stem('M100,164 C99,154 101,142 100,131.5') +
      leaf(100.3, 151, 202, 9.5, 2.3, LL, L) + leaf(100.3, 151, -22, 9.5, 2.3, LL, L) +
      leaf(100, 134, -128, 12.5, 2.4, L, D) + leaf(100, 134, -52, 12.5, 2.4, L, D) + leaf(100, 132, -90, 5.5, 1.1, LL, L));
    default: return G(stem('M100,164 C99,153 101,138 100,125', 2.8) +
      `<path d="M100,164 C99.6,158 100,154 100.2,150" stroke="${BARK.dark}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      leaf(100.2, 155, 205, 8, 2, LL, L) +
      leaf(100, 143, -152, 12.5, 2.5, L, D) + leaf(100, 143, -28, 12.5, 2.5, L, D) +
      leaf(100, 133, -124, 11, 2.2, L, D) + leaf(100, 133, -56, 11, 2.2, LL, L) + leaf(100, 126, -90, 8, 1.5, LL, L));
  }
}

// A tapered limb folded along its length: light half + dark half
function limb(center, widths, light = BARK.light, dark = BARK.dark) {
  const n = center.length, L = [], R = [], C = [];
  for (let i = 0; i < n; i++) {
    const a = center[Math.max(0, i - 1)], b = center[Math.min(n - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
    const w = widths[i] / 2;
    L.push([center[i][0] - nx * w, center[i][1] - ny * w]);
    R.push([center[i][0] + nx * w, center[i][1] + ny * w]);
    C.push([center[i][0] + nx * w * 0.22, center[i][1] + ny * w * 0.22]);
  }
  const sc = (Q) => Q.reduce((s, p) => s + p[0] + p[1], 0) / Q.length;
  const [A, B] = sc(L) <= sc(R) ? [L, R] : [R, L];
  const poly = (X, Y) => { const Yr = [...Y].reverse(); return `M${f(X[0][0])},${f(X[0][1])} ${smooth(X)}L${f(Yr[0][0])},${f(Yr[0][1])} ${smooth(Yr)}Z`; };
  return P(poly(A, C), light) + P(poly(C, B), dark);
}

function pad(cx, cy, R, layers, pal, jit, gold, part = '') {
  const w = R * 2.4, h = R * 1.05;
  const specs = layers === 1
    ? [[cx, cy, w, h, pal.mid]]
    : [
      [cx, cy, w, h, pal.dark],
      [cx - w * 0.04, cy - h * 0.25, w * 0.8, h * 0.78, pal.mid],
      [cx - w * 0.11, cy - h * 0.48, w * 0.5, h * 0.52, gold ? '#f2d57a' : pal.light],
    ].slice(0, layers);
  let out = '';
  specs.forEach(([x, y, ww, hh, col], i) => {
    const d = scallop(x, y, ww, hh, Math.round(ww / (R * 0.58)), jit.slice(i * 2));
    if (i) out += hard(d, 0.22, 0.4, 1.1);
    out += P(d, col);
  });
  if (SNOW) { // a blanket of snow on the top layer
    const [x, y, ww, hh] = specs[specs.length - 1];
    const d = scallop(x + ww * 0.02, y - hh * 0.42, ww * 0.9, hh * 0.58, Math.max(3, Math.round(ww / (R * 0.5))), jit.slice(3));
    out += `<path d="${d}" fill="${SNOW_SH}" opacity=".35" transform="translate(0 1)"/>` + P(d, SNOW_C);
  }
  return `<g class="pad"${part ? ` data-part="${part}"` : ''} style="--d:${((cx * 7 + cy) % 10) / 10}" filter="url(#pc)">${out}</g>`;
}

function moss(cx, w, light = '#a7bd7d', dark = '#7d9a58') {
  return P(scallop(cx, BASE + 1.4, w, 3.6, Math.max(3, Math.round(w / 4)), [0.3, 0.8, 0.5]), dark) +
    P(scallop(cx - w * 0.08, BASE + 0.3, w * 0.55, 2.4, 3, [0.6, 0.2]), light);
}

// ---------- the tree ----------
function grownTree(s, T, pal, ch) {
  const { g } = T;
  const st = ch.style;
  const cut = new Set(st.cut);
  const H = (26 + 84 * g) * (st.height ?? 1), W = 3.4 + 18 * Math.pow(g, 0.9);
  const trunkAt = (t) => [
    100 + ch.lean * H * 0.4 * t + Math.sin(t * Math.PI * ch.wobFreq + ch.wobPhase) * ch.wobAmp * H * t,
    BASE - H * t,
  ];
  const widthAt = (t) => W * (1 - 0.7 * t) * (t < 0.1 ? 1 + (0.1 - t) * 4 : 1);
  const soilRx = POTS[ch.pot].soil;

  let back = '', limbs = '', pads = '', front = '';

  // surface roots (nebari)
  if (T.nebari) {
    const n = T.nebari, w0 = widthAt(0);
    limbs += P(`M${f(100 - w0 * 0.2)},${BASE} L${f(100 - w0 * 0.5 - 12 * n)},${BASE + 0.8} Q${f(100 - w0 * 0.58)},${BASE - 2} ${f(100 - w0 * 0.32)},${f(BASE - 7 * n)}Z`, BARK.light) +
      P(`M${f(100 + w0 * 0.2)},${BASE} L${f(100 + w0 * 0.5 + 10 * n)},${BASE + 0.8} Q${f(100 + w0 * 0.58)},${BASE - 2} ${f(100 + w0 * 0.32)},${f(BASE - 6 * n)}Z`, BARK.dark);
  }

  // branches – they get thicker with age and fork into side branches with their own pads
  const padList = [], forkPads = [];
  const fr = rng(ch.seed + ':forks');
  const FORK_AT = [15, 19, 24];
  const nForks = s >= 24 ? 3 : s >= 19 ? 2 : s >= 15 ? 1 : 0;
  ch.branches.forEach((b, i) => {
    const fk = [0, 1, 2].map((j) => ({ u: [0.42, 0.62, 0.8][j] + (fr() - 0.5) * 0.08, ang: [38, -18, 62][j] + (fr() - 0.5) * 16, len: 0.34 + fr() * 0.16, jit: Array.from({ length: 8 }, () => fr()) }));
    if (i >= T.nb) return;
    const id = 'b' + i;
    if (cut.has(id)) return; // pruned by the gardener – its side branches go with it
    const bg = Math.min(1, 0.35 + 0.2 * (s - branchStage(i)));
    const elev = Math.max(-0.75, Math.min(1.15, b.elev + ((st.wire[id] || 0) * Math.PI) / 180));
    const A0 = trunkAt(b.t);
    const A = [A0[0] + b.side * widthAt(b.t) * 0.25, A0[1]];
    const L = H * (0.48 - 0.26 * b.t) * b.len * Math.pow(bg, 0.7);
    const E = [Math.max(22, Math.min(178, A[0] + Math.cos(elev) * b.side * L)), A[1] - Math.sin(elev) * L];
    const M1 = [A[0] + (E[0] - A[0]) * 0.35, A[1] + (E[1] - A[1]) * 0.35 - L * b.bend * 0.5];
    const M2 = [A[0] + (E[0] - A[0]) * 0.7, A[1] + (E[1] - A[1]) * 0.7 - L * b.bend * 0.3];
    const w0 = widthAt(b.t) * (0.5 + 0.3 * g);
    limbs += `<g data-part="${id}">${limb([A, M1, M2, E], [w0, w0 * 0.82, w0 * 0.62, Math.max(0.9, w0 * 0.38)])}</g>`;
    const R = (5 + 12 * g) * (0.95 - b.t * 0.3) * Math.pow(bg, 0.8) * (st.pad[id] ?? 1);
    padList.push({ cx: E[0], cy: E[1] - R * 0.12, R, jit: b.jit, slots: b.slots, part: id });
    // side branches (ramification)
    if (bg < 0.75) return;
    const dx = E[0] - A[0], dy = E[1] - A[1], dl = Math.hypot(dx, dy) || 1;
    fk.slice(0, nForks).forEach((k, j) => {
      const fid = id + 'f' + j;
      if (cut.has(fid)) return;
      const fa = Math.min(1, 0.45 + 0.15 * (s - FORK_AT[j]));
      const F = [A[0] + dx * k.u, A[1] + dy * k.u - L * b.bend * 0.4];
      const rot = (deg) => { const a = (deg * Math.PI) / 180; return [(dx * Math.cos(a) - dy * Math.sin(a)) / dl, (dx * Math.sin(a) + dy * Math.cos(a)) / dl]; };
      // turn upwards for positive angles, downwards for negative ones
      let v = rot(k.ang); const v2 = rot(-k.ang);
      if ((k.ang > 0 && v2[1] < v[1]) || (k.ang < 0 && v2[1] > v[1])) v = v2;
      const fl = L * k.len * fa;
      const FE = [Math.max(22, Math.min(178, F[0] + v[0] * fl)), F[1] + v[1] * fl];
      const wf = Math.max(0.8, w0 * (1 - k.u * 0.55) * 0.62);
      limbs += `<g data-part="${fid}">${limb([F, [(F[0] + FE[0]) / 2, (F[1] + FE[1]) / 2 - fl * 0.08], FE], [wf, wf * 0.7, Math.max(0.6, wf * 0.4)])}</g>`;
      const r = (R / (st.pad[id] ?? 1)) * (0.48 + 0.1 * fa) * Math.pow(fa, 0.6) * (st.pad[fid] ?? 1);
      forkPads.push({ cx: FE[0], cy: FE[1] - r * 0.15, R: r, jit: k.jit, part: fid });
    });
  });

  // deadwood (jin)
  if (T.jin) {
    const A = trunkAt(0.8), side = -ch.firstSide;
    limbs += limb([A, [A[0] + side * 7, A[1] - 9], [A[0] + side * 11, A[1] - 19]], [widthAt(0.8) * 0.45, 1.6, 0.4], '#efe8da', '#c9bfae');
  }

  // trunk
  const steps = 10, tc = [], tw = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps; tc.push(trunkAt(t)); tw.push(widthAt(t)); }
  limbs += limb(tc, tw);
  if (T.bark) {
    for (let k = 0; k < 3; k++) {
      const pts = [0, 1, 2].map((j) => { const t = 0.12 + k * 0.2 + j * 0.06; const p = trunkAt(t); return [p[0] - widthAt(t) * 0.24, p[1]]; });
      limbs += `<path d="M${f(pts[0][0])},${f(pts[0][1])} ${smooth(pts)}" stroke="${BARK.line}" stroke-width=".7" fill="none" opacity=".55"/>`;
    }
  }

  // moss & accent stone on the soil
  if (T.moss >= 4) front += moss(100, soilRx * 1.7);
  else {
    if (T.moss >= 1) front += moss(100 - W * 0.7 - 7, 13);
    if (T.moss >= 2) front += moss(100 + W * 0.7 + 6, 10);
    if (T.moss >= 3) front += moss(100 - soilRx * 0.55, 9);
  }
  if (T.stone) {
    const x = 100 + soilRx * 0.62;
    front += fold(`M${x - 5},${BASE + 1} L${x - 4},${BASE - 3} L${x},${BASE - 5.5} L${x + 4},${BASE - 3.5} L${x + 5},${BASE + 1}Z`, '#bdb6aa', '#968f84');
  }

  // apex
  const top = trunkAt(1);
  const apexR = (6 + 16 * Math.pow(g, 0.8)) * (st.pad.apex ?? 1);
  if (!cut.has('apex')) padList.unshift({ cx: top[0], cy: top[1] - apexR * 0.15, R: apexR, jit: ch.apexJit, slots: ch.apexSlots, apex: true, part: 'apex' });
  else { // the crown was taken off: a fresh cut on the trunk
    const w = widthAt(1);
    limbs += `<ellipse cx="${f(top[0])}" cy="${f(top[1])}" rx="${f(w * 0.55)}" ry="${f(w * 0.22)}" fill="#e6d2b0" stroke="${BARK.dark}" stroke-width=".6"/>`;
  }
  for (const p of forkPads) back += pad(p.cx, p.cy, p.R, Math.max(1, T.layers - 1), pal, p.jit, false, p.part);
  const order = padList.filter((p) => !p.apex).concat(padList.filter((p) => p.apex)); // the crown on top
  for (const p of order) pads += pad(p.cx, p.cy, p.R, T.layers, pal, p.jit, T.sparkle, p.part);

  // blossoms
  let flowers = '', count = 0;
  for (const p of padList) for (const [u, v] of p.slots) {
    if (count >= T.flowers) break;
    const x = p.cx + u * p.R * 0.75, y = p.cy - p.R * (0.3 + v * 0.45);
    const d = star(x, y, 2.1 + p.R * 0.03, 5, 0.5);
    flowers += hard(d, 0.18, 0.3, 0.6) + P(d, pal.accent) + `<circle cx="${f(x)}" cy="${f(y)}" r=".8" fill="#e6b84a"/>`;
    count++;
  }
  // a second round of slots so later stages show more blossoms
  for (const p of padList) for (const [u, v] of p.slots) {
    if (count >= T.flowers) break;
    const x = p.cx - u * p.R * 0.6, y = p.cy - p.R * (0.2 + (1 - v) * 0.35);
    const d = star(x, y, 1.8 + p.R * 0.03, 5, 0.5);
    flowers += hard(d, 0.18, 0.3, 0.6) + P(d, pal.accent) + `<circle cx="${f(x)}" cy="${f(y)}" r=".7" fill="#e6b84a"/>`;
    count++;
  }

  // spring: fresh buds all over the crown
  if (SEASON_NOW === 'spring') {
    const br = rng(ch.seed + ':buds');
    for (const p of [...padList, ...forkPads]) {
      for (let i = 0; i < 2 + Math.round(p.R / 9); i++) {
        const x = p.cx + (br() * 2 - 1) * p.R * 0.85, y = p.cy - p.R * (0.25 + br() * 0.6), r = 1.1 + br() * 0.7;
        flowers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 0.5)}" fill="#e994a8"/><circle cx="${f(x - 0.3)}" cy="${f(y - 0.3)}" r="${f(r * 0.6)}" fill="#fbd9e0"/>`;
      }
    }
  }

  let extra = '';
  if (T.crane && padList.length) {
    const p = padList[0];
    extra += `<g filter="url(#pc)" transform="translate(${f(p.cx + p.R * 0.15)} ${f(p.cy - p.R * 1.02 - 14.5)}) scale(.19)">${crane()}</g>`;
  }
  if (T.sparkle) {
    const sp = [[-0.9, -1.1], [1.05, -0.7], [-1.2, 0.1], [0.6, -1.5], [1.3, 0.3]];
    extra += G(sp.map(([u, v]) => P(star(top[0] + u * apexR * 1.6, top[1] + v * apexR, 2.6, 4, 0.3), '#e8c057')).join(''));
  }

  const geo = { pads: [...padList, ...forkPads], W, soilRx };
  return { svg: `<g class="tree">${G(limbs)}${front}${back}${pads}${flowers ? G(flowers) : ''}${extra}</g>`, geo };
}

// ---------- wild growth (for the care mode) ----------
const hitCircle = (x, y, r) => `<circle class="hit" cx="${f(x)}" cy="${f(y)}" r="${r}" fill="transparent"/>`;

function wildPiece(k, geo, seed, s, pal) {
  const r = rng(seed + ':w:' + k);
  const roll = r();
  const pads = geo.pads;
  let kind = !pads.length ? 'weed' : roll < 0.42 ? 'shoot' : roll < 0.62 ? 'deadleaf' : roll < 0.84 ? 'weed' : s >= 12 ? 'sucker' : 'shoot';
  let body = '', hit = '';
  if (kind === 'shoot') {
    const p = pads[Math.floor(r() * pads.length)];
    const side = p.cx < 100 ? -1 : p.cx > 100 ? 1 : (r() < 0.5 ? -1 : 1);
    const S = [p.cx + side * p.R * (0.75 + r() * 0.35), p.cy - p.R * (0.3 + r() * 0.5)];
    const a = ((side > 0 ? -(18 + r() * 48) : -(132 + r() * 48)) * Math.PI) / 180;
    const len = 7 + r() * 7 + p.R * 0.3;
    const E = [S[0] + Math.cos(a) * len, S[1] + Math.sin(a) * len];
    const C = [(S[0] + E[0]) / 2 + (r() - 0.5) * 5, (S[1] + E[1]) / 2 - 2];
    const d = `M${f(S[0])},${f(S[1])} Q${f(C[0])},${f(C[1])} ${f(E[0])},${f(E[1])}`;
    body = `<path d="${d}" stroke="${BARK.dark}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
    for (let i = 1; i <= 3; i++) {
      const t = i / 3.3, x = S[0] + (E[0] - S[0]) * t, y = S[1] + (E[1] - S[1]) * t - 1;
      body += leaf(x, y, (a * 180) / Math.PI + (i % 2 ? -55 : 55), 3.4 + i * 0.4, 0.9, pal.light, pal.mid);
    }
    hit = `<path class="hit" d="${d}" stroke="transparent" stroke-width="9" fill="none"/>`;
  } else if (kind === 'sucker') {
    const x = 100 + (r() < 0.5 ? -1 : 1) * (geo.W * 0.55 + 2.5 + r() * 4), top = BASE - 11 - r() * 7;
    const d = `M${f(x)},${BASE} Q${f(x + (r() - 0.5) * 6)},${f((BASE + top) / 2)} ${f(x + (r() - 0.5) * 4)},${f(top)}`;
    body = `<path d="${d}" stroke="${STEM.dark}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
      leaf(x, top + 4, -140, 4.5, 1.1, STEM.light, STEM.dark) + leaf(x, top + 1, -40, 4.5, 1.1, STEM.light, STEM.dark);
    hit = `<path class="hit" d="${d}" stroke="transparent" stroke-width="9" fill="none"/>`;
  } else if (kind === 'deadleaf') {
    const p = pads[Math.floor(r() * pads.length)];
    const x = p.cx + (r() * 2 - 1) * p.R * 0.8, y = p.cy - p.R * (0.15 + r() * 0.6);
    body = leaf(x, y, r() * 360, 5 + r() * 2, 1.6, '#dcb85b', '#b0823f');
    hit = hitCircle(x + 2, y, 5.5);
  } else {
    const x = 100 + (r() * 2 - 1) * geo.soilRx * 0.78, y = BASE + 0.6;
    for (let i = 0; i < 5; i++) {
      const tx = x + (i - 2) * 1.6 + (r() - 0.5) * 2, ty = y - 4 - r() * 4;
      body += P(`M${f(x + (i - 2) * 0.7 - 0.6)},${f(y)} L${f(tx)},${f(ty)} L${f(x + (i - 2) * 0.7 + 0.6)},${f(y)}Z`, i % 2 ? '#a1b45c' : '#7f9644');
    }
    if (r() < 0.5) body += P(star(x + 0.5, y - 7.5, 1.6, 7, 0.5), '#efc93f');
    hit = hitCircle(x, y - 3.5, 6);
  }
  return `<g class="wild" data-k="${k}" data-kind="${kind}">${body}${hit}</g>`;
}

// the tree's own (unstyled) trunk character – same random sequence as renderBonsai
export function naturalOf(seed) {
  const r = rng(String(seed));
  const lean = (r() - 0.5) * 0.7;
  r(); r();
  return { lean, move: 0.05 + r() * 0.06 };
}

export function renderBonsai(seed, stage, paletteKey = 'moss', { backdrop: withBackdrop = true, zoom = withBackdrop, title = '', wild = [], season, style = null } = {}) {
  const se = season === undefined ? SEASON : season;
  SEASON_NOW = se;
  SNOW = se === 'winter';
  const pal = seasonal(PALETTES[paletteKey] || PALETTES.moss, paletteKey, se);
  const s = Math.max(0, Math.min(MAX_STAGE, stage | 0));
  const T = traits(s);
  const rnd = rng(String(seed));
  const jit = () => Array.from({ length: 8 }, () => rnd());
  const slots = () => Array.from({ length: 3 }, () => [rnd() * 2 - 1, rnd()]);
  const ch = {
    seed: String(seed),
    lean: (rnd() - 0.5) * 0.7,
    wobFreq: 1.2 + rnd() * 1.2,
    wobPhase: rnd() * Math.PI * 2,
    wobAmp: 0.05 + rnd() * 0.06,
    firstSide: rnd() < 0.5 ? -1 : 1,
  };
  ch.branches = Array.from({ length: 7 }, (_, i) => ({
    t: 0.3 + i * 0.085 + (rnd() - 0.5) * 0.04,
    side: (i % 2 === 0 ? ch.firstSide : -ch.firstSide) * (rnd() < 0.12 ? -1 : 1),
    elev: ((6 + rnd() * 22) * Math.PI) / 180,
    bend: (rnd() - 0.3) * 0.25,
    len: 0.8 + rnd() * 0.4,
    jit: jit(), subJit: jit(), slots: slots(),
  }));
  ch.apexJit = jit();
  ch.apexSlots = slots();
  // the gardener's styling goes on top of the natural character
  const st = cleanStyle(style || {});
  ch.style = st;
  if (st.lean !== null) ch.lean = st.lean;
  if (st.move !== null) ch.wobAmp = st.move;
  ch.pot = st.pot !== null ? st.pot : T.pot;
  const seedRot = (rnd() - 0.5) * 30;

  const grown = T.tree ? grownTree(s, T, pal, ch) : { svg: `<g class="tree">${seedling(s, pal, seedRot)}</g>`, geo: { pads: [], W: 2, soilRx: POTS[ch.pot].soil } };
  const body = grown.svg + (wild.length ? `<g class="wilds" filter="url(#pc)">${wild.map((k) => wildPiece(k, grown.geo, String(seed), s, pal)).join('')}</g>` : '');
  // the camera follows the growth: tiny stages are shown close up
  const z = zoom ? (s >= 14 ? 1 : 1 + (0.8 * (14 - s)) / 14) : 1;
  const w = 200 / z, x0 = 100 - w / 2, y0 = 198 - w;
  return `<svg viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(w)}" xmlns="http://www.w3.org/2000/svg" class="bonsai" role="img"${title ? ` aria-label="${title}"` : ''}>` +
    (withBackdrop ? backdrop(pal, x0, y0, w) : '') + pot(ch.pot) + body + '</svg>';
}
