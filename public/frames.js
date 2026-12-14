// Frames for trees and plants on the workbench and the shelf. Each one is drawn at the exact pixel size
// of its box, so corners never stretch, and tells how far it reaches in from each side – the tree sits in
// the opening. The moon window is the exception: a wall with a round hole the tree is seen through.

const n = (v) => Math.round(v * 10) / 10;
let uid = 0;

// a picture-frame band of width b, mitred at the corners and lit from the top left
function mitre(w, h, b, [top, left, right, bottom]) {
  return `<path d="M0,0 H${n(w)} L${n(w - b)},${n(b)} H${n(b)} Z" fill="${top}"/>
    <path d="M0,0 L${n(b)},${n(b)} V${n(h - b)} L0,${n(h)} Z" fill="${left}"/>
    <path d="M${n(w)},0 V${n(h)} L${n(w - b)},${n(h - b)} V${n(b)} Z" fill="${right}"/>
    <path d="M0,${n(h)} L${n(b)},${n(h - b)} H${n(w - b)} L${n(w)},${n(h)} Z" fill="${bottom}"/>`;
}
const rectLine = (x, y, w, h, stroke, sw, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="none" stroke="${stroke}" stroke-width="${n(sw)}"${extra}/>`;

function paper(w, h, m) {
  const b = Math.max(5, m * 0.07), e = Math.max(1.5, m * 0.006);
  return {
    inset: b,
    body: `${mitre(w, h, b, ['#f6f1e6', '#f3ede1', '#ede5d6', '#e9e0cf'])}
      <path d="M${n(b - e)},${n(b - e)} H${n(w - b + e)} L${n(w - b)},${n(b)} H${n(b)} V${n(h - b)} L${n(b - e)},${n(h - b + e)} Z" fill="#d9cdb6"/>
      <path d="M${n(w - b + e)},${n(b - e)} V${n(h - b + e)} H${n(b - e)} L${n(b)},${n(h - b)} H${n(w - b)} V${n(b)} Z" fill="#fffdf7"/>
      ${rectLine(0.5, 0.5, w - 1, h - 1, '#e2d8c4', 1)}`,
  };
}

function wood(w, h, m, small) {
  const b = Math.max(5, m * 0.058);
  let grain = '';
  if (!small) {
    for (const k of [0.3, 0.62]) {
      const y = b * k;
      grain += `<path d="M${n(y + 2)},${n(y)} H${n(w - y - 2)} M${n(y + 2)},${n(h - y)} H${n(w - y - 2)} M${n(y)},${n(y + 2)} V${n(h - y - 2)} M${n(w - y)},${n(y + 2)} V${n(h - y - 2)}" stroke="#7a5430" stroke-opacity=".18" stroke-width="1"/>`;
    }
  }
  return {
    inset: b,
    body: `${mitre(w, h, b, ['#d8ac78', '#c99a64', '#ac7c4b', '#98693d'])}${grain}
      ${rectLine(b - 0.75, b - 0.75, w - 2 * b + 1.5, h - 2 * b + 1.5, '#6c482a', 1.5)}
      ${rectLine(0.5, 0.5, w - 1, h - 1, '#8a6038', 1)}`,
  };
}

function bamboo(w, h, m, small) {
  const b = Math.max(6, m * 0.064), p = b * 0.78, o = (b - p) / 2, r = p / 2;
  const nodes = (len, horiz, at) => {
    if (small) return '';
    let out = '';
    const step = Math.max(40, m * 0.2);
    for (let s = step * 0.6; s < len - step * 0.4; s += step) {
      out += horiz
        ? `<path d="M${n(s)},${n(at)} v${n(p)}" stroke="#8a7432" stroke-width="2"/><path d="M${n(s + 2)},${n(at + 1)} v${n(p - 2)}" stroke="#e8da9a" stroke-width="1"/>`
        : `<path d="M${n(at)},${n(s)} h${n(p)}" stroke="#8a7432" stroke-width="2"/><path d="M${n(at + 1)},${n(s + 2)} h${n(p - 2)}" stroke="#e8da9a" stroke-width="1"/>`;
    }
    return out;
  };
  const poleH = (y) => `<rect x="0" y="${n(y)}" width="${n(w)}" height="${n(p)}" rx="${n(r)}" fill="#c8b25a"/>
    <rect x="${n(r * 0.6)}" y="${n(y + p * 0.18)}" width="${n(w - r * 1.2)}" height="${n(p * 0.22)}" rx="${n(p * 0.1)}" fill="#e2d38c"/>
    <rect x="${n(r * 0.6)}" y="${n(y + p * 0.7)}" width="${n(w - r * 1.2)}" height="${n(p * 0.18)}" rx="${n(p * 0.09)}" fill="#a48e3f"/>${nodes(w, true, y)}`;
  const poleV = (x) => `<rect x="${n(x)}" y="0" width="${n(p)}" height="${n(h)}" rx="${n(r)}" fill="#bfa952"/>
    <rect x="${n(x + p * 0.18)}" y="${n(r * 0.6)}" width="${n(p * 0.22)}" height="${n(h - r * 1.2)}" rx="${n(p * 0.1)}" fill="#dccd85"/>
    <rect x="${n(x + p * 0.7)}" y="${n(r * 0.6)}" width="${n(p * 0.18)}" height="${n(h - r * 1.2)}" rx="${n(p * 0.09)}" fill="#9d873a"/>${nodes(h, false, x)}`;
  // lashings where the poles cross
  const tie = (cx, cy) => small ? '' : `<g stroke="#6b4a2c" stroke-width="${n(Math.max(1.2, b * 0.09))}" stroke-linecap="round">
    <path d="M${n(cx - b * 0.55)},${n(cy - b * 0.55)} L${n(cx + b * 0.55)},${n(cy + b * 0.55)} M${n(cx + b * 0.55)},${n(cy - b * 0.55)} L${n(cx - b * 0.55)},${n(cy + b * 0.55)}"/></g>`;
  return {
    inset: b,
    body: `<path d="M0,0 H${n(w)} V${n(h)} H0 Z M${n(b)},${n(b)} V${n(h - b)} H${n(w - b)} V${n(b)} Z" fill="#efe6d6" fill-rule="evenodd"/>
      ${poleV(o)}${poleV(w - o - p)}${poleH(o)}${poleH(h - o - p)}
      ${tie(o + r, o + r)}${tie(w - o - r, o + r)}${tie(o + r, h - o - r)}${tie(w - o - r, h - o - r)}`,
  };
}

function shoji(w, h, m, small) {
  const b = Math.max(7, m * 0.088), fr = b * 0.24, lip = b * 0.16;
  const inner = b - fr - lip;
  let lattice = '';
  const st = Math.max(1, b * 0.06);
  if (!small) {
    const mid = fr + inner / 2;
    lattice += `<path d="M${n(mid)},${n(mid)} H${n(w - mid)} V${n(h - mid)} H${n(mid)} Z" fill="none" stroke="#a8825a" stroke-width="${n(st)}"/>`;
    const step = Math.max(34, m * 0.13);
    for (let x = b + step * 0.5; x < w - b; x += step) lattice += `<path d="M${n(x)},${n(fr)} v${n(inner)} M${n(x)},${n(h - fr - inner)} v${n(inner)}" stroke="#a8825a" stroke-width="${n(st)}"/>`;
    for (let y = b + step * 0.5; y < h - b; y += step) lattice += `<path d="M${n(fr)},${n(y)} h${n(inner)} M${n(w - fr - inner)},${n(y)} h${n(inner)}" stroke="#a8825a" stroke-width="${n(st)}"/>`;
  }
  return {
    inset: b,
    body: `<path d="M0,0 H${n(w)} V${n(h)} H0 Z M${n(b)},${n(b)} V${n(h - b)} H${n(w - b)} V${n(b)} Z" fill="#faf5ea" fill-rule="evenodd"/>
      ${lattice}
      ${mitre(w, h, fr, ['#b48c62', '#a98157', '#91693f', '#835e37'])}
      <path d="M${n(b - lip)},${n(b - lip)} H${n(w - b + lip)} V${n(h - b + lip)} H${n(b - lip)} Z M${n(b)},${n(b)} V${n(h - b)} H${n(w - b)} V${n(b)} Z" fill="#9c7650" fill-rule="evenodd"/>`,
  };
}

function lacquer(w, h, m, small) {
  const b = Math.max(6, m * 0.062), c = b * 1.05;
  const cap = (x, y, sx, sy) => `<g transform="translate(${n(x)} ${n(y)}) scale(${sx} ${sy})">
    <path d="M0,0 H${n(c)} V${n(c * 0.36)} H${n(c * 0.36)} V${n(c)} H0 Z" fill="#cfa84f"/>
    <path d="M0,0 H${n(c)} V${n(c * 0.14)} H${n(c * 0.14)} V${n(c)} H0 Z" fill="#e6c776"/>
    ${small ? '' : `<circle cx="${n(c * 0.2)}" cy="${n(c * 0.2)}" r="${n(Math.max(1, c * 0.06))}" fill="#8f6f25"/>`}</g>`;
  return {
    inset: b,
    body: `${mitre(w, h, b, ['#3b3431', '#332d2a', '#25201e', '#1d1917'])}
      <path d="M${n(b * 0.5)},${n(b * 0.3)} H${n(w - b * 0.8)}" stroke="#fff" stroke-opacity=".14" stroke-width="${n(Math.max(1, b * 0.08))}" stroke-linecap="round"/>
      ${rectLine(b - 1.2, b - 1.2, w - 2 * b + 2.4, h - 2 * b + 2.4, '#c9a24a', 2.2)}
      ${cap(0, 0, 1, 1)}${cap(w, 0, -1, 1)}${cap(0, h, 1, -1)}${cap(w, h, -1, -1)}`,
  };
}

function vermilion(w, h, m, small) {
  const b = Math.max(6, m * 0.062), capH = b * 0.5;
  return {
    inset: b,
    body: `${mitre(w, h, b, ['#d65a3d', '#c84d33', '#ab3d28', '#97331f'])}
      <rect x="0" y="0" width="${n(w)}" height="${n(capH)}" fill="#2e2724"/>
      <rect x="0" y="${n(capH * 0.15)}" width="${n(w)}" height="${n(capH * 0.16)}" fill="#fff" fill-opacity=".12"/>
      ${rectLine(b - 0.9, b - 0.9, w - 2 * b + 1.8, h - 2 * b + 1.8, '#7a2716', 1.8)}
      ${small ? '' : [[b * 0.5, h - b * 0.5], [w - b * 0.5, h - b * 0.5]].map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(b * 0.13)}" fill="#e2b85c"/>`).join('')}`,
  };
}

function scroll(w, h, m, small) {
  const id = `fr${++uid}`;
  const sx = w * 0.06, bw = w - 2 * sx, side = w * 0.05, top = h * 0.15, bot = h * 0.125;
  const ox = sx + side, ow = bw - 2 * side, oh = h - top - bot, strip = Math.max(2, h * 0.016);
  const rod = Math.max(3, h * 0.024), roll = Math.max(4, h * 0.044);
  const futai = small ? '' : [bw / 3, (2 * bw) / 3].map((x) => `<rect x="${n(sx + x - bw * 0.018)}" y="${n(rod)}" width="${n(bw * 0.036)}" height="${n(top - rod - strip)}" fill="#c9a24a" fill-opacity=".85"/>
      <rect x="${n(sx + x - bw * 0.018)}" y="${n(top - strip - h * 0.012)}" width="${n(bw * 0.036)}" height="${n(h * 0.006)}" fill="#8c6c22"/>`).join('');
  return {
    inset: { t: top, r: ox, b: bot, l: ox },
    body: `${small ? '' : `<defs><pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#3f4b6c"/>
        <path d="M7,3 L10,7 L7,11 L4,7 Z" fill="#c9a24a" fill-opacity=".35"/><circle cx="0" cy="0" r="1.2" fill="#c9a24a" fill-opacity=".4"/><circle cx="14" cy="14" r="1.2" fill="#c9a24a" fill-opacity=".4"/></pattern></defs>`}
      <path d="M${n(sx)},0 H${n(sx + bw)} V${n(h)} H${n(sx)} Z M${n(ox)},${n(top)} V${n(top + oh)} H${n(ox + ow)} V${n(top)} Z" fill="${small ? '#3f4b6c' : `url(#${id})`}" fill-rule="evenodd"/>
      <rect x="${n(ox)}" y="${n(top - strip)}" width="${n(ow)}" height="${n(strip)}" fill="#c9a24a"/>
      <rect x="${n(ox)}" y="${n(top + oh)}" width="${n(ow)}" height="${n(strip)}" fill="#c9a24a"/>
      <rect x="${n(ox - 1)}" y="${n(top - 1)}" width="${n(ow + 2)}" height="${n(oh + 2)}" fill="none" stroke="#2c3450" stroke-width="1.5"/>
      ${futai}
      <rect x="${n(sx - 2)}" y="0" width="${n(bw + 4)}" height="${n(rod)}" rx="${n(rod * 0.3)}" fill="#4a3424"/>
      <rect x="${n(sx - w * 0.035)}" y="${n(h - roll - h * 0.012)}" width="${n(bw + w * 0.07)}" height="${n(roll)}" rx="${n(roll / 2)}" fill="#5a3f2a"/>
      <rect x="${n(sx - w * 0.035)}" y="${n(h - roll - h * 0.012 + roll * 0.15)}" width="${n(bw + w * 0.07)}" height="${n(roll * 0.25)}" rx="${n(roll * 0.12)}" fill="#fff" fill-opacity=".15"/>
      ${[sx - w * 0.05, sx + bw + w * 0.025].map((x) => `<rect x="${n(x)}" y="${n(h - roll * 1.1 - h * 0.012)}" width="${n(w * 0.025)}" height="${n(roll * 1.2)}" rx="${n(w * 0.008)}" fill="#e6dcc3"/>`).join('')}`,
  };
}

function moon(w, h, m, small) {
  const cx = w / 2, cy = h * 0.5, r = Math.min(w, h) * 0.44, ring = Math.max(2, m * 0.024);
  let dots = '';
  if (!small) {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 120; i++) {
      const x = rnd() * w, y = rnd() * h;
      if (Math.hypot(x - cx, y - cy) < r + ring * 2) continue;
      dots += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.6 + rnd() * 1.1)}" fill="#cdbf9f" fill-opacity="${n(0.25 + rnd() * 0.3)}"/>`;
    }
  }
  return {
    inset: 0,
    body: `<path d="M0,0 H${n(w)} V${n(h)} H0 Z M${n(cx - r)},${n(cy)} a${n(r)},${n(r)} 0 1,0 ${n(2 * r)},0 a${n(r)},${n(r)} 0 1,0 ${n(-2 * r)},0 Z" fill="#efe6d4" fill-rule="evenodd"/>
      ${dots}
      <circle cx="${n(cx)}" cy="${n(cy + ring * 0.4)}" r="${n(r + ring * 0.6)}" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="${n(ring)}"/>
      <circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r + ring / 2)}" fill="none" stroke="#8d6845" stroke-width="${n(ring)}"/>
      <path d="M${n(cx - r * 0.86)},${n(cy - r * 0.52)} A${n(r + ring / 2)},${n(r + ring / 2)} 0 0,1 ${n(cx + r * 0.5)},${n(cy - r * 0.87)}" fill="none" stroke="#b68f66" stroke-width="${n(ring * 0.35)}" stroke-linecap="round"/>`,
  };
}

function gold(w, h, m, small) {
  const b = Math.max(7, m * 0.078);
  let beads = '', roses = '';
  if (!small) {
    const br = Math.max(1.3, b * 0.09), step = br * 3.4, e = b - br * 1.8;
    for (let x = e + step; x < w - e - step / 2; x += step) beads += `<circle cx="${n(x)}" cy="${n(e)}" r="${n(br)}"/><circle cx="${n(x)}" cy="${n(h - e)}" r="${n(br)}"/>`;
    for (let y = e + step; y < h - e - step / 2; y += step) beads += `<circle cx="${n(e)}" cy="${n(y)}" r="${n(br)}"/><circle cx="${n(w - e)}" cy="${n(y)}" r="${n(br)}"/>`;
    const rose = (x, y) => {
      const k = b * 0.32;
      return `<g transform="translate(${n(x)} ${n(y)})"><circle r="${n(k)}" fill="#f6dc8f"/>${[0, 90, 180, 270].map((a) => `<ellipse cx="0" cy="${n(-k * 1.25)}" rx="${n(k * 0.45)}" ry="${n(k * 0.7)}" transform="rotate(${a + 45})" fill="#e8c56c"/>`).join('')}<circle r="${n(k * 0.45)}" fill="#b98f35"/></g>`;
    };
    roses = rose(b * 0.42, b * 0.42) + rose(w - b * 0.42, b * 0.42) + rose(b * 0.42, h - b * 0.42) + rose(w - b * 0.42, h - b * 0.42);
  }
  return {
    inset: b,
    body: `${mitre(w, h, b, ['#ecca76', '#dfb961', '#c39a43', '#ad8733'])}
      <path d="M${n(b * 0.22)},${n(b * 0.22)} H${n(w - b * 0.22)} M${n(b * 0.22)},${n(b * 0.22)} V${n(h - b * 0.22)}" stroke="#fbe8b0" stroke-width="${n(Math.max(1, b * 0.08))}"/>
      ${rectLine(b - 1, b - 1, w - 2 * b + 2, h - 2 * b + 2, '#8a6620', 2)}
      ${beads ? `<g fill="#f3d98a" stroke="#a37c2c" stroke-width=".6">${beads}</g>` : ''}${roses}
      ${rectLine(0.5, 0.5, w - 1, h - 1, '#8a6620', 1)}`,
  };
}

const DRAW = { paper, wood, bamboo, shoji, lacquer, vermilion, scroll, moon, gold };

// the frame for a box of w × h pixels: { svg, inset: { t, r, b, l } } – or null for "no frame"
export function renderFrame(kind, w, h, { small = Math.min(w, h) < 160 } = {}) {
  const draw = DRAW[kind];
  if (!draw || !(w > 0) || !(h > 0)) return null;
  const { inset, body } = draw(w, h, Math.min(w, h), small);
  const i = typeof inset === 'number' ? { t: inset, r: inset, b: inset, l: inset } : inset;
  return {
    inset: { t: Math.round(i.t), r: Math.round(i.r), b: Math.round(i.b), l: Math.round(i.l) },
    svg: `<svg class="frame-svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`,
  };
}

// a framed picture of a tree at a fixed size (shelf, form previews): the art goes into the opening
export function framedArt(kind, art, size, bg = '#f3ece0') {
  const fr = renderFrame(kind, size, size);
  if (!fr) return art;
  const { t, r, b, l } = fr.inset;
  const iw = size - l - r, ih = size - t - b;
  const inner = art.replace('<svg ', `<svg x="${l}" y="${t}" width="${iw}" height="${ih}" `);
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" class="framed">
    <rect x="${l}" y="${t}" width="${iw}" height="${ih}" fill="${bg}"/>${inner}${fr.svg.replace('<svg class="frame-svg" ', '<svg ')}</svg>`;
}
