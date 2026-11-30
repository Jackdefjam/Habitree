// Small helpers for the cut-paper look.
// Shared SVG <defs> (filters "pc"/"pcBig", clip paths "cpL"/"cpT"…) live in index.html.

export const f = (n) => n.toFixed(1);
export const SH = '#2a1a0c';

export function rng(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// Catmull-Rom through points -> cubic segments (no leading M)
export function smooth(pts) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])} `;
  }
  return d;
}

// A cut-paper cloud: scalloped top, gently curved flat bottom. (cx, cy) = middle of the bottom edge.
export function scallop(cx, cy, w, h, n, jit = [0.5]) {
  n = Math.max(2, n);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const th = Math.PI - (Math.PI * i) / n;
    pts.push([cx + (w / 2) * Math.cos(th), cy - h * 0.88 * Math.pow(Math.sin(th), 0.75)]);
  }
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const r = Math.hypot(x1 - x0, y1 - y0) * (0.55 + (jit[i % jit.length] ?? 0.5) * 0.22);
    d += ` A${f(r)},${f(r)} 0 0 1 ${f(x1)},${f(y1)}`;
  }
  return d + ` Q${f(cx)},${f(cy + h * 0.2)} ${f(pts[0][0])},${f(pts[0][1])}Z`;
}

export const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
// two-tone "folded" paper: dark everywhere, light on the left (or top) part
export const fold = (d, light, dark, clip = 'cpL') =>
  `<path d="${d}" fill="${dark}"/><path d="${d}" fill="${light}" clip-path="url(#${clip})"/>`;
// hard paper shadow (the layer below shows through)
export const hard = (d, o = 0.2, dx = 0.5, dy = 1.2) =>
  `<path d="${d}" fill="${SH}" opacity="${o}" transform="translate(${dx} ${dy})"/>`;
export const G = (s, filter = 'pc') => `<g filter="url(#${filter})">${s}</g>`;
export const gshadow = (cx, cy, rx, ry = rx * 0.17, o = 0.15) =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${SH}" opacity="${o}"/>`;

export function star(x, y, r, points = 5, inner = 0.45, rot = -90) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = ((rot + (i * 180) / points) * Math.PI) / 180;
    const rr = i % 2 ? r * inner : r;
    d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * rr)},${f(y + Math.sin(a) * rr)} `;
  }
  return d + 'Z';
}

// Origami crane, 120 x 80 box, sitting on y = 78, facing left.
export function crane(c = ['#fbf8f1', '#ebe4d6', '#d5ccbb']) {
  return [
    P('M74,62 L108,22 L102,22 L69,58Z', c[2]),
    P('M58,54 L90,8 L78,58Z', c[2]),
    fold('M40,64 L60,47 L84,62 L60,75Z', c[0], c[1]),
    P('M48,57 L64,4 L62,58Z', c[0]),
    P('M62,58 L64,4 L76,59Z', c[1]),
    P('M42,62 L20,24 L26,23 L50,58Z', c[0]),
    P('M20,24 L11,35 L25,27Z', c[1]),
  ].join('');
}
