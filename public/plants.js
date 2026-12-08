// Plants for good habits – they grow with every check. Same 200 × 200 stage as the bonsai
// (soil line at y ≈ 164, middle x = 100) so they stand next to the trees everywhere.
import { f, rng, P, fold, hard, G, gshadow, scallop, SH } from './paper.js';
import { backdrop, getSeason } from './bonsai.js';
import { MAX_GROW } from './game.js';

const DRY = '#b9a26b';
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const SNOW = '#fdfdf9';

// colours per species: leaves (dark/mid/light), blooms, container
export const PLANT_ART = {
  moss:   { dark: '#557a3a', mid: '#86ad5c', light: '#bad78a', bloom: ['#fffaf3', '#f6d3de'], bloomMid: '#f2c84b', bd: '#b8cf95' },
  bamboo: { dark: '#4e7a3a', mid: '#6f9b4c', light: '#a5c57a', cane: ['#9fbf5a', '#7b9c3e'], bd: '#c5d79a' },
  lotus:  { dark: '#4c7550', mid: '#6b956b', light: '#9cc19a', bloom: ['#f7c9d3', '#e892a8'], bloomMid: '#f4d35e', bd: '#a9cfc5' },
};

function leafPath(x, y, deg, len, wid) {
  const a = (deg * Math.PI) / 180;
  const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len;
  const nx = -Math.sin(a), ny = Math.cos(a);
  const mx = x + Math.cos(a) * len * 0.45, my = y + Math.sin(a) * len * 0.45;
  return `M${f(x)},${f(y)} Q${f(mx + nx * wid * 1.9)},${f(my + ny * wid * 1.9)} ${f(tx)},${f(ty)} Q${f(mx - nx * wid * 1.9)},${f(my - ny * wid * 1.9)} ${f(x)},${f(y)}Z`;
}
const leaf = (x, y, deg, len, wid, c1, c2) => fold(leafPath(x, y, deg, len, wid), c1, c2, 'cpT');

function flower(x, y, r, petals, cols, mid, rot = 0) {
  let s = '';
  for (let i = 0; i < petals; i++) {
    const a = rot + (i * 360) / petals;
    s += P(leafPath(x, y, a, r, r * 0.32), i % 2 ? cols[1] : cols[0]);
  }
  return s + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.28)}" fill="${mid}"/>`;
}

// a few drops of water when the plant was watered today
function dew(points) {
  return points.map(([x, y], i) => `<g class="dew" style="animation-delay:${i * 0.35}s"><circle cx="${f(x)}" cy="${f(y)}" r="1.5" fill="#ffffff" opacity=".9"/><circle cx="${f(x - 0.4)}" cy="${f(y - 0.5)}" r=".5" fill="#cfe8f2"/></g>`).join('');
}

// ---------- moss ball (kokedama) on a stone slab ----------
function moss(s, A, rnd, fr, snow) {
  const R = 17 + s * 0.95, cy = 177 - R * 0.9;
  const leafC = [mix(A.light, DRY, (1 - fr) * 0.7), mix(A.mid, DRY, (1 - fr) * 0.6), mix(A.dark, DRY, (1 - fr) * 0.45)];
  let out = gshadow(100, 186.5, 32, 3.2, 0.14);
  out += G(fold('M64,177 Q100,172 136,177 L133,185 Q100,189 67,185Z', '#8f8a80', '#6f6a62') + P('M64,177 Q100,172 136,177 Q100,180 64,177Z', '#a29d92'));
  const ball = `M${f(100 - R)},${f(cy)} ` + Array.from({ length: 16 }, (_, i) => {
    const a = Math.PI + (i + 1) * (Math.PI * 2) / 16;
    const rr = R * (0.95 + rnd() * 0.08);
    return `L${f(100 + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr)}`;
  }).join(' ') + 'Z';
  out += G(hard(ball, 0.22) + fold(ball, mix('#6f8f4a', DRY, (1 - fr) * 0.5), mix('#4e6a34', DRY, (1 - fr) * 0.4), 'cpT'));
  let dots = '';
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R * 0.85;
    dots += `<circle cx="${f(100 + Math.cos(a) * d)}" cy="${f(cy + Math.sin(a) * d * 0.95)}" r="${f(0.9 + rnd() * 1.4)}" fill="${i % 2 ? '#99ba6c' : '#4f6b35'}" opacity=".5"/>`;
  }
  out += dots;
  out += `<path d="M${f(100 - R * 0.95)},${f(cy + R * 0.1)} Q100,${f(cy + R * 0.55)} ${f(100 + R * 0.95)},${f(cy - R * 0.05)} M${f(100 - R * 0.55)},${f(cy - R * 0.8)} Q${f(100 + R * 0.1)},${f(cy)} ${f(100 + R * 0.35)},${f(cy + R * 0.92)}" stroke="#b08a5a" stroke-width="1" fill="none" opacity=".85"/>`;
  if (snow) out += G(P(scallop(100, cy - R * 0.6, R * 1.3, 5.5, 7, [0.4, 0.7, 0.3]), SNOW));
  const top = cy - R * 0.88;
  let plant = '';
  if (s === 0) plant = `<ellipse cx="100" cy="${f(top + 1)}" rx="3" ry="2" fill="#8a6a45"/>`;
  else {
    const n = Math.min(13, 2 + s);
    const droop = (1 - fr) * 24;
    for (let i = n - 1; i >= 0; i--) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const deg = -90 + side * (10 + k * 15 + rnd() * 6) + side * droop;
      const len = (13 + Math.min(s, 10) * 2.6) * (1 - k * 0.07) * (0.85 + rnd() * 0.25);
      plant += hard(leafPath(100 + side * 0.8, top + 1.5, deg, len, 3.2 + Math.min(s, 10) * 0.2), 0.16, 0.4, 0.8) + leaf(100 + side * 0.8, top + 1.5, deg, len, 3.2 + Math.min(s, 10) * 0.2, leafC[0], leafC[1]);
    }
    if (s >= 8) {
      const blooms = Math.min(6, s - 6);
      for (let i = 0; i < blooms; i++) {
        const a = (-90 + (i - (blooms - 1) / 2) * 24) * Math.PI / 180, d = 26 + Math.min(s, 12) * 1.6 + (i % 2) * 5;
        const bx = 100 + Math.cos(a) * d, by = top + Math.sin(a) * d;
        plant += `<path d="M100,${f(top)} Q${f((100 + bx) / 2 + (bx - 100) * 0.2)},${f(by + 8)} ${f(bx)},${f(by)}" stroke="${leafC[2]}" stroke-width="1" fill="none"/>`;
        plant += flower(bx, by, 5.4 + Math.min(s, 12) * 0.16, 5, A.bloom, A.bloomMid, i * 23);
      }
    }
  }
  return { svg: out + G(plant), dewAt: [[100 - R * 0.5, cy - R * 0.35], [100 + R * 0.4, cy - R * 0.2], [100, top - 8]] };
}

// ---------- bamboo in a wooden planter ----------
function bamboo(s, A, rnd, fr, snow, season) {
  let out = gshadow(100, 190, 34, 3.4, 0.14);
  out += G(fold('M70,166 L130,166 L127,188 L73,188Z', '#a37a4f', '#86603c') +
    `<path d="M71,173 L129,173 M72,180.5 L128,180.5" stroke="#7a5535" stroke-width=".7" opacity=".55"/>` +
    fold('M67,161.5 L133,161.5 L132,166.5 L68,166.5Z', '#b88d5e', '#9a7249'));
  out += `<ellipse cx="100" cy="164" rx="31" ry="2.2" fill="${snow ? '#eef0ec' : '#5a4331'}"/>`;
  if (snow) out += G(P(scallop(100, 162.6, 68, 3, 9, [0.3, 0.7, 0.5]), SNOW));
  const autumn = season === 'autumn';
  const lc = [mix(autumn ? '#c7c46a' : A.light, DRY, (1 - fr) * 0.7), mix(autumn ? '#9aa64c' : A.mid, DRY, (1 - fr) * 0.6)];
  let canes = '', leaves = '';
  if (s === 0) return { svg: out + `<ellipse cx="100" cy="163" rx="3" ry="1.6" fill="#7a5a36"/>`, dewAt: [[100, 158]] };
  const n = Math.min(7, 1 + Math.floor(s / 2));
  const order = [0, -1, 1, -2, 2, -3, 3];
  const dew0 = [];
  for (let i = 0; i < n; i++) {
    const slot = order[i], x = 100 + slot * 7.5 + (rnd() - 0.5) * 2;
    const H = Math.max(6, (14 + s * 7.5) * (1 - Math.abs(slot) * 0.1) * (0.85 + rnd() * 0.25));
    const lean = slot * 0.9 + (rnd() - 0.5) * 2 + (1 - fr) * slot * 1.5;
    const w = 2.6 + Math.min(s, 10) * 0.12;
    const tx = x + lean, ty = 164 - H;
    if (s <= 2) { // a fresh shoot: a pointed sheath
      canes += fold(`M${f(x - w)},164 L${f(tx)},${f(ty)} L${f(x + w)},164Z`, '#b7c46b', '#8f9e4a');
      continue;
    }
    canes += fold(`M${f(x - w / 2)},164 L${f(tx - w / 2)},${f(ty)} L${f(tx + w / 2)},${f(ty)} L${f(x + w / 2)},164Z`, A.cane[0], A.cane[1]);
    const nodes = Math.max(2, Math.floor(H / 13));
    for (let k = 1; k <= nodes; k++) {
      const t = k / (nodes + 0.4), nx = x + (tx - x) * t, ny = 164 - H * t;
      canes += `<path d="M${f(nx - w / 2 - 0.4)},${f(ny)} L${f(nx + w / 2 + 0.4)},${f(ny)}" stroke="#5e7a2c" stroke-width="1.1"/>`;
      if (t > 0.45) {
        const side = (k + i) % 2 ? 1 : -1, droop = (1 - fr) * 30;
        for (let j = 0; j < (s >= 8 ? 3 : 2); j++) {
          const deg = side > 0 ? -18 + j * 22 + droop : 198 - j * 22 - droop;
          leaves += leaf(nx + side * w * 0.4, ny, deg, 9 + Math.min(s, 10) * 0.6, 1.5, lc[0], lc[1]);
        }
      }
    }
    if (i < 2) dew0.push([tx + 3, ty + 8]);
  }
  return { svg: out + G(canes) + G(leaves), dewAt: dew0 };
}

// ---------- lotus in a water bowl ----------
function lotus(s, A, rnd, fr, snow, season) {
  const W = 158.5; // water level
  let out = gshadow(100, 189.5, 34, 3.4, 0.15);
  out += G(fold('M66,160 Q100,157 134,160 Q131,185 100,188.5 Q69,185 66,160Z', '#4e6e86', '#3c566b') +
    `<path d="M70,170 Q100,173 130,170" stroke="#6f8ea5" stroke-width=".8" fill="none" opacity=".6"/>`);
  out += `<ellipse cx="100" cy="${W}" rx="37" ry="6.2" fill="${snow ? '#e3eef1' : '#6f9fa6'}"/>`;
  out += P(`M62.5,${W} A37.5,6.8 0 0 0 137.5,${W} L135,${W + 2} A35,5.2 0 0 1 65,${W + 2}Z`, '#6a8aa1');
  out += snow
    ? `<path d="M76,${W - 1.5} L88,${W + 1} M106,${W - 2} L121,${W + 0.5}" stroke="#ffffff" stroke-width=".9" opacity=".85"/>`
    : `<path d="M74,${W - 1} Q81,${W - 2} 88,${W - 1} M110,${W + 2} Q117,${W + 1} 124,${W + 2}" stroke="#a9d2d4" stroke-width=".8" fill="none" opacity=".8"/>`;
  if (snow) out += G(P(scallop(100, W - 3.4, 76, 2.6, 11, [0.4, 0.6, 0.3]), SNOW));
  const pc = [mix(season === 'autumn' ? '#a9b56a' : A.light, DRY, (1 - fr) * 0.7), mix(season === 'autumn' ? '#7f8d4a' : A.mid, DRY, (1 - fr) * 0.6)];
  if (s === 0) return { svg: out + `<ellipse cx="100" cy="${W}" rx="3.4" ry="1.4" fill="#6a5236" opacity=".8"/>`, dewAt: [[100, W - 4]] };
  let pads = '', stems = '', top = '';
  const nPads = Math.min(6, s + 1);
  const spots = [[-12, 1], [13, 2.2], [-22, -1.6], [22, -0.8], [1, -2.4], [-1, 3.2]];
  for (let i = 0; i < nPads; i++) {
    const [dx, dy] = spots[i], rx = 7.5 + Math.min(s, 9) * 0.6, ry = rx * 0.42, x = 100 + dx, y = W + dy;
    const notch = rnd() * 50 - 25 + 90;
    const a0 = ((notch - 14) * Math.PI) / 180, a1 = ((notch + 14) * Math.PI) / 180;
    const d = `M${f(x)},${f(y)} L${f(x + Math.cos(a0) * rx)},${f(y + Math.sin(a0) * ry)} A${f(rx)},${f(ry)} 0 1 1 ${f(x + Math.cos(a1) * rx)},${f(y + Math.sin(a1) * ry)}Z`;
    pads += hard(d, 0.2, 0, 0.7) + fold(d, pc[0], pc[1], 'cpT') + `<path d="M${f(x)},${f(y)} L${f(x - rx * 0.6)},${f(y - ry * 0.2)} M${f(x)},${f(y)} L${f(x + rx * 0.55)},${f(y - ry * 0.35)}" stroke="${pc[1]}" stroke-width=".5" opacity=".7"/>`;
  }
  // a raised leaf like an umbrella from stage 4
  if (s >= 4 && !snow) {
    const x = 84, h = 18 + Math.min(s, 10) * 1.8 - (1 - fr) * 6, y = W - h;
    stems += `<path d="M${x},${W} Q${x - 3},${f(W - h / 2)} ${x - 1},${f(y)}" stroke="#6f8f55" stroke-width="1.4" fill="none"/>`;
    const d = `M${x - 14},${f(y + 3)} Q${x - 1},${f(y - 9)} ${x + 13},${f(y + 2)} Q${x - 1},${f(y - 1.5)} ${x - 14},${f(y + 3)}Z`;
    top += hard(d, 0.18) + fold(d, pc[0], pc[1], 'cpT');
  }
  const blooms = s >= 6 ? (s >= 12 ? 3 : s >= 10 ? 2 : 1) : 0;
  const bx = [106, 121, 92];
  for (let i = 0; i < blooms; i++) {
    const x = bx[i], h = 30 + Math.min(s, 12) * 2 - i * 6 - (1 - fr) * 8, y = W - h;
    stems += `<path d="M${x},${W} Q${x + 2},${f(W - h / 2)} ${x},${f(y)}" stroke="#6f8f55" stroke-width="1.5" fill="none"/>`;
    const open = s >= 8 && !(i === blooms - 1 && (s === 10 || s === 12)) && !snow;
    if (!open) {
      const d = `M${x},${f(y - 13)} Q${x + 7},${f(y - 3)} ${x},${f(y + 1.5)} Q${x - 7},${f(y - 3)} ${x},${f(y - 13)}Z`;
      top += hard(d, 0.15) + fold(d, A.bloom[0], A.bloom[1]);
    } else {
      const r = 12 + Math.min(s, 12) * 0.35;
      for (const [deg, c, k] of [[-160, 1, 0.8], [-20, 1, 0.8], [-130, 1, 0.95], [-50, 1, 0.95], [-108, 0, 1.05], [-72, 0, 1.05], [-90, 0, 1.12]]) {
        const d = leafPath(x, y + 2, deg, r * k, r * 0.2);
        top += fold(d, A.bloom[0], A.bloom[c], 'cpT');
      }
      top += `<ellipse cx="${x}" cy="${f(y)}" rx="3" ry="1.6" fill="${A.bloomMid}"/>`;
    }
  }
  const dewAt = spots.slice(0, Math.min(nPads, 3)).map(([dx, dy]) => [100 + dx - 2, W + dy - 1.5]);
  if (blooms) dewAt.push([bx[0] + 3, W - (30 + Math.min(s, 12) * 2 - (1 - fr) * 8) - 4]);
  return { svg: out + G(pads) + G(stems + top), dewAt };
}

const DRAW = { moss, bamboo, lotus };

export function renderPlant(seed, species = 'moss', stage = 0, { backdrop: withBackdrop = true, zoom = withBackdrop, title = '', fresh = 1, watered = false, season } = {}) {
  const sp = DRAW[species] ? species : 'moss';
  const A = PLANT_ART[sp];
  const s = Math.max(0, Math.min(MAX_GROW, stage | 0));
  const se = season === undefined ? getSeason() : season;
  const rnd = rng(String(seed) + sp);
  const { svg, dewAt } = DRAW[sp](s, A, rnd, Math.max(0.3, Math.min(1, fresh)), se === 'winter', se);
  // small plants are shown a little closer; the wide lotus bowl less so
  const z = zoom ? Math.min(sp === 'lotus' ? 1.42 : 2, s >= 7 ? 1.25 : 1.25 + (0.6 * (7 - s)) / 7) : 1;
  const w = 200 / z, x0 = 100 - w / 2, y0 = 196 - w;
  const pal = { light: A.bd };
  return `<svg viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(w)}" xmlns="http://www.w3.org/2000/svg" class="bonsai plant" role="img"${title ? ` aria-label="${title}"` : ''}>` +
    (withBackdrop ? backdrop(pal, x0, y0, w) : '') + svg + (watered ? dew(dewAt) : '') + '</svg>';
}

// a small sample of each species for the plant picker
export const plantSample = (species) => renderPlant('sample', species, 9, { backdrop: false, zoom: true, season: null });
export { SH };
