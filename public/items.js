// Papercraft garden decorations. Each item has its own view box; the ground line is the bottom edge.

import { PALETTES } from './game.js';
import { f, P, fold, hard, G, gshadow, scallop, star, crane, SH } from './paper.js';

const C = {
  stoneLL: '#d4cec3', stoneL: '#c2bcb0', stone: '#a49e92', stoneD: '#8a8479',
  woodL: '#b88e66', wood: '#9a734f', woodD: '#7b5b3e',
  redL: '#d6684c', red: '#b95038', redD: '#983e2b',
  paper: '#fbf8f1', paperD: '#e6dfd1', paperDD: '#d0c7b6',
  leafL: '#adc283', leaf: '#87a25f', leafD: '#6a8649',
  water: '#9cc2cc', waterD: '#7ba5b2', waterL: '#cfe5ea',
  ink: '#35302b', inkL: '#4b453e',
  gold: '#e2b94f', goldD: '#c39a36', goldL: '#f3d983',
  bamboo: '#b9c47b', bambooD: '#96a35a', bambooL: '#d5dc9f',
  roof: '#505864', roofD: '#3d444e',
};

const rings = (cx, cy, list) => list.map(([rx, ry]) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#d3c6aa" stroke-width="1.6"/>` +
  `<ellipse cx="${cx}" cy="${cy + 1.5}" rx="${rx}" ry="${ry}" fill="none" stroke="#fbf6ea" stroke-width="1.2"/>`).join('');

const ell = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${extra}/>`;
const foldEll = (cx, cy, rx, ry, light, dark, clip = 'cpT') => ell(cx, cy, rx, ry, dark) + ell(cx, cy, rx, ry, light, ` clip-path="url(#${clip})"`);
const rect = (x, y, w, h) => `M${x},${y} h${w} v${h} h${-w}Z`;

function blade(bx, tx, ty, w, by = 96) {
  return `M${f(bx - w / 2)},${by} Q${f((bx + tx) / 2 - w * 0.3)},${f((by + ty) / 2)} ${f(tx)},${f(ty)} Q${f((bx + tx) / 2 + w * 0.35)},${f((by + ty) / 2)} ${f(bx + w / 2)},${by}Z`;
}

function fish(x, y, rot, body, patch) {
  const b = 'M-12,0 C-6,-5.5 6,-6 12,0 C6,6 -6,5.5 -12,0Z';
  return `<g transform="translate(${x} ${y}) rotate(${rot})">` +
    P('M-11,0 L-19,-5 L-17,0 L-19,5Z', body) + P('M-2,-4 L2,-8 L4,-4Z M-2,4 L2,8 L4,4Z', body) +
    P(b, body) + ell(2, -1, 4, 2.6, patch) + ell(-6, 1, 2.5, 1.8, patch) + `<circle cx="8.5" cy="-1.5" r=".8" fill="${C.ink}"/></g>`;
}

const ART = {
  wishlantern: [80, 150, () => wishLantern(0.6)],
  rock: [100, 100, () =>
    rings(50, 94, [[36, 7], [46, 9.5]]) + gshadow(51, 95, 24, 4) +
    G(fold('M30,96 L25,72 L33,50 L48,33 L62,36 L72,55 L76,78 L71,96Z', C.stoneL, C.stone) +
      P('M33,50 L48,33 L62,36 L50,49Z', C.stoneLL) + P('M62,36 L72,55 L76,78 L66,60Z', C.stoneD, ' opacity=".55"'))],

  grass: [100, 100, () => gshadow(50, 96, 16, 2.5) + G(
    [[42, 22, 46, 7, C.leafD], [46, 34, 26, 7, C.leaf], [50, 50, 14, 7, C.leafD], [54, 64, 28, 7, C.leaf],
      [58, 78, 46, 7, C.leafD], [47, 42, 52, 6, C.leafL], [53, 60, 54, 6, C.leafL]]
      .map(([bx, tx, ty, w, c]) => P(blade(bx, tx, ty, w), c)).join(''))],

  moss: [100, 50, () => gshadow(50, 49, 36, 3) + G(
    P(scallop(50, 49, 74, 24, 6, [0.2, 0.7, 0.4, 0.9]), C.leafD) +
    hard(scallop(46, 44, 56, 18, 5, [0.5, 0.1, 0.8]), 0.2) + P(scallop(46, 44, 56, 18, 5, [0.5, 0.1, 0.8]), C.leaf) +
    hard(scallop(41, 38, 30, 11, 3, [0.3, 0.6])) + P(scallop(41, 38, 30, 11, 3, [0.3, 0.6]), C.leafL))],

  pebbles: [100, 50, () => gshadow(50, 48, 36, 3) + G(
    foldEll(30, 41, 13, 7, C.stoneL, C.stone) + foldEll(55, 43, 16, 7.5, '#bdb3a2', '#9d9384') +
    foldEll(76, 42, 10, 5.5, C.stoneLL, C.stoneL) + foldEll(44, 34, 9, 5, '#cfc7b8', '#aea594'))],

  stepping: [160, 80, () => {
    const stone = (cx, cy, w, h) => {
      const d = `M${cx - w / 2},${cy} L${cx - w * 0.38},${cy - h * 0.45} L${cx - w * 0.05},${cy - h * 0.55} L${cx + w * 0.36},${cy - h * 0.42} L${cx + w / 2},${cy - h * 0.05} L${cx + w * 0.34},${cy + h * 0.45} L${cx - w * 0.2},${cy + h * 0.5}Z`;
      return `<path d="${d}" fill="${C.stoneD}" transform="translate(0 3)"/>` + fold(d, C.stoneLL, C.stoneL, 'cpT');
    };
    return gshadow(80, 77, 60, 4, 0.1) + G(stone(104, 32, 34, 12) + stone(74, 50, 42, 14) + stone(44, 68, 52, 16));
  }],

  mushrooms: [80, 70, () => {
    const m = (x, h, r) => fold(`M${x - 3},68 L${x - 2.4},${68 - h} L${x + 2.4},${68 - h} L${x + 3},68Z`, '#f2e9d7', '#d7ccb6') +
      fold(`M${x - r},${68 - h + 1} A${r},${r * 0.78} 0 0 1 ${x + r},${68 - h + 1} Q${x},${68 - h + 3.5} ${x - r},${68 - h + 1}Z`, C.redL, C.red) +
      `<circle cx="${x - r * 0.35}" cy="${f(68 - h - r * 0.35)}" r="${f(r * 0.14)}" fill="${C.paper}"/><circle cx="${x + r * 0.25}" cy="${f(68 - h - r * 0.5)}" r="${f(r * 0.11)}" fill="${C.paper}"/>`;
    return gshadow(42, 68, 26, 3) + G(m(26, 26, 13) + m(63, 18, 9) + m(45, 36, 17));
  }],

  lantern: [80, 130, () => gshadow(40, 129, 24, 3.5) + G(
    fold('M22,130 L58,130 L54,121 L26,121Z', C.stoneL, C.stone) +
    fold('M29,121 L51,121 L49,114 L31,114Z', C.stoneLL, C.stoneL) +
    fold('M35,114 L45,114 L44,80 L36,80Z', C.stoneL, C.stone) +
    fold('M23,81 L57,81 L52,72 L28,72Z', C.stoneLL, C.stoneL) +
    fold('M29,72 L51,72 L51,50 L29,50Z', C.stoneL, C.stone) +
    P(rect(34, 55, 12, 12), '#f3cf73') + P(rect(36, 57, 8, 8), '#fbe6a8') +
    fold('M14,51 Q13,46 8,45 L40,30 L72,45 Q67,46 66,51Z', C.stoneLL, C.stoneD) +
    fold('M40,17 Q45,23 40,27 Q35,23 40,17Z', C.stoneL, C.stone) + ell(40, 29, 6, 2.2, C.stone))],

  fence: [180, 90, () => {
    let poles = '';
    for (let i = 0; i < 8; i++) {
      const x = 18 + i * 20, top = 22 + ((i * 7) % 3) * 3;
      poles += fold(rect(x, top, 9, 90 - top), C.bamboo, C.bambooD) + ell(x + 4.5, top, 4.5, 1.6, C.bambooD) +
        `<path d="M${x},${top + 22} h9 M${x},${top + 46} h9" stroke="${C.bambooD}" stroke-width="1.1"/>`;
    }
    let ties = '';
    for (let i = 0; i < 8; i++) { const x = 18 + i * 20; ties += `<path d="M${x + 1},38 L${x + 8},45 M${x + 8},38 L${x + 1},45" stroke="${C.ink}" stroke-width="1.3"/>`; }
    return gshadow(90, 89, 82, 3.5, 0.12) + G(poles + fold(rect(10, 38, 160, 7), C.bambooL, C.bamboo, 'cpT') + ties);
  }],

  basin: [110, 80, () => gshadow(55, 79, 44, 4) + G(
    foldEll(14, 74, 8, 5, C.stoneL, C.stone) + foldEll(96, 76, 7, 4, C.stoneLL, C.stoneL) +
    fold('M24,79 L21,54 Q22,46 31,46 L79,46 Q88,46 89,54 L86,79Z', C.stoneL, C.stone) +
    ell(55, 48, 32, 6, C.stoneLL) + ell(55, 48, 25, 4, C.water) + ell(49, 47, 8, 1.4, C.waterL) +
    fold(rect(97, 22, 6, 57), C.bamboo, C.bambooD) +
    fold('M101,24 L66,34 L66,40 L101,30Z', C.bambooL, C.bamboo, 'cpT') + ell(66, 37, 1.6, 3, C.bambooD) +
    P('M65,41 Q66.5,44.5 65,46 Q63.5,44.5 65,41Z', C.water))],

  bridge: [200, 90, () => {
    const yt = (t) => 72 - 124 * t + 124 * t * t;
    let posts = '';
    for (const t of [0.04, 0.2, 0.36, 0.5, 0.64, 0.8, 0.96]) {
      const x = 10 + 180 * t, y = yt(t);
      posts += fold(rect(f(x - 2), f(y - 17), 4, 17), C.redL, C.redD);
      if (t < 0.1 || t > 0.9) posts += P(`M${f(x - 3)},${f(y - 17)} Q${f(x)},${f(y - 26)} ${f(x + 3)},${f(y - 17)}Z`, C.gold);
    }
    return gshadow(100, 88, 92, 4, 0.12) + G(
      fold('M2,90 L6,74 L28,72 L32,90Z', C.stoneL, C.stone) + fold('M168,90 L172,72 L194,74 L198,90Z', C.stoneL, C.stone) +
      P('M10,72 Q100,10 190,72 L190,82 Q100,22 10,82Z', C.red) +
      P('M10,72 Q100,10 190,72 L190,75 Q100,14 10,75Z', C.redL) + posts +
      P('M10,55 Q100,-7 190,55 L190,59 Q100,-3 10,59Z', C.redD) + P('M10,55 Q100,-7 190,55 L190,56.6 Q100,-5.4 10,56.6Z', C.redL));
  }],

  pagoda: [100, 170, () => {
    let out = fold('M16,170 L84,170 L80,159 L20,159Z', C.stoneL, C.stone);
    let y = 159;
    [0, 1, 2].forEach((i) => {
      const ww = 42 - i * 8, wh = 19 - i * 2, rw = 76 - i * 12;
      out += fold(rect(50 - ww / 2, y - wh, ww, wh), C.paper, C.paperD) +
        P(rect(50 - ww / 2, y - wh, 3, wh) + rect(50 + ww / 2 - 3, y - wh, 3, wh), C.red) +
        P(rect(46, y - wh + 5, 8, wh - 5), i ? '#7b5b3e' : '#5a463a');
      const t = y - wh;
      out += fold(`M${50 - rw / 2},${t + 2} Q${50 - rw / 2 + 5},${t - 1} ${f(50 - rw * 0.32)},${t - 3} L50,${t - 13} L${f(50 + rw * 0.32)},${t - 3} Q${50 + rw / 2 - 5},${t - 1} ${50 + rw / 2},${t + 2}Z`, C.roof, C.roofD);
      y = t - 9;
    });
    out += P(rect(49, y - 26, 2, 30), C.goldD) + [0, 1, 2, 3].map((k) => ell(50, y - 4 - k * 6, 3.6 - k * 0.4, 1.2, C.gold)).join('') +
      `<circle cx="50" cy="${y - 28}" r="2.6" fill="${C.goldL}"/>`;
    return gshadow(50, 169, 36, 4) + G(out);
  }],

  torii: [140, 130, () => gshadow(70, 129, 52, 3.5, 0.12) + G(
    fold('M30,130 L39,130 L38,38 L31,38Z', C.redL, C.redD) + fold('M101,130 L110,130 L109,38 L102,38Z', C.redL, C.redD) +
    P(rect(28, 118, 13, 12) + rect(99, 118, 13, 12), C.ink) +
    fold(rect(18, 56, 104, 7), C.redL, C.red, 'cpT') + fold(rect(66, 40, 8, 16), C.redL, C.redD) +
    fold(rect(14, 34, 112, 7), C.redL, C.red, 'cpT') +
    fold('M4,30 Q70,37 136,30 L138,21 Q70,28 2,21Z', C.inkL, C.ink, 'cpT') +
    P(rect(64, 42, 12, 11), C.ink) + P(rect(66, 44, 8, 7), C.goldD))],

  crane: [120, 80, () => gshadow(60, 78, 28, 3) + G(crane())],
  goldcrane: [120, 80, () => gshadow(60, 78, 28, 3) + G(crane([C.goldL, C.gold, C.goldD]))],

  maple: [120, 140, () => gshadow(60, 139, 30, 4) + G(
    fold('M55,140 L64,140 Q61,118 70,96 L66,94 Q60,106 54,100 L51,102 Q57,114 55,140Z', '#7f604a', '#5f4636')) + G(
    P(scallop(60, 100, 100, 36, 6, [0.4, 0.8, 0.2, 0.6]), '#9c3f2c') +
    hard(scallop(56, 86, 78, 30, 5, [0.6, 0.3, 0.9])) + P(scallop(56, 86, 78, 30, 5, [0.6, 0.3, 0.9]), '#c45b3f') +
    hard(scallop(50, 70, 48, 22, 4, [0.2, 0.7])) + P(scallop(50, 70, 48, 22, 4, [0.2, 0.7]), '#e28d5e'))],

  bamboo: [90, 170, () => {
    const stalk = (x, top) => {
      let s = fold(rect(x, top, 7, 170 - top), C.bamboo, C.bambooD);
      for (let y = top + 18; y < 166; y += 22) s += `<path d="M${x - 0.6},${y} h8.2" stroke="${C.bambooD}" stroke-width="1.6"/>`;
      return s;
    };
    const lf = (x, y, a, l = 16) => { const r = (a * Math.PI) / 180, tx = x + Math.cos(r) * l, ty = y + Math.sin(r) * l, nx = -Math.sin(r) * 3, ny = Math.cos(r) * 3;
      return P(`M${x},${y} Q${f((x + tx) / 2 + nx)},${f((y + ty) / 2 + ny)} ${f(tx)},${f(ty)} Q${f((x + tx) / 2 - nx)},${f((y + ty) / 2 - ny)} ${x},${y}Z`, a > 90 || a < -90 ? C.leaf : C.leafD); };
    const leaves = [[34, 30, -150], [34, 30, -120], [34, 50, -160], [52, 18, -30], [52, 18, -60], [52, 40, -20], [68, 48, -25], [68, 48, -55], [30, 66, 200], [70, 70, -10]]
      .map(([x, y, a]) => lf(x, y, a)).join('');
    return gshadow(48, 169, 30, 3.5) + G(stalk(28, 22) + stalk(46, 6) + stalk(64, 36)) + G(leaves);
  }],

  shishi: [120, 100, () => gshadow(60, 99, 46, 3.5) + G(
    fold('M58,100 L62,84 L78,80 L94,86 L96,100Z', C.stoneL, C.stone) + ell(78, 84, 12, 2.6, C.water) +
    fold(rect(36, 52, 5, 48), C.bamboo, C.bambooD) + fold(rect(52, 52, 5, 48), C.bamboo, C.bambooD) +
    fold('M14,74 L92,48 L95,55 L17,81Z', C.bambooL, C.bamboo, 'cpT') + ell(93.5, 51.5, 2.2, 3.6, C.bambooD, ' transform="rotate(-18 93.5 51.5)"') +
    `<circle cx="46.5" cy="62" r="2.2" fill="${C.woodD}"/>` +
    fold('M118,18 L96,30 L96,35 L118,23Z', C.bambooL, C.bamboo, 'cpT') +
    `<path d="M96,33 Q93,40 94,48" stroke="${C.water}" stroke-width="1.6" fill="none"/>` +
    foldEll(20, 97, 7, 4, C.stoneLL, C.stoneL) + foldEll(104, 98, 6, 3, C.stoneL, C.stone))],

  koi: [200, 80, () => {
    const outer = 'M14,52 C10,34 44,22 92,22 C140,20 190,28 190,48 C192,66 150,76 100,76 C52,77 18,68 14,52Z';
    const inner = 'M24,51 C22,38 52,30 92,30 C136,28 178,34 179,48 C180,62 144,68 100,68 C56,69 27,62 24,51Z';
    return gshadow(102, 76, 92, 5, 0.1) + G(P(outer, C.stoneL) + P(inner, C.water)) +
      `<g fill="none" stroke="${C.waterL}" stroke-width="1.1"><ellipse cx="70" cy="54" rx="16" ry="4"/><ellipse cx="140" cy="44" rx="11" ry="3"/></g>` +
      G(fish(70, 46, 12, '#e6833f', C.paper) + fish(128, 56, 196, C.paper, '#d65a3a') +
        P('M150,38 A9,6 0 1 1 158,42 L152,40Z', C.leaf) + P(star(150, 37.5, 3.6, 6, 0.5), '#f0b5c0')) +
      G(foldEll(26, 46, 9, 6, C.stoneLL, C.stone) + foldEll(176, 56, 8, 5.5, C.stoneLL, C.stone) + foldEll(110, 72, 10, 5, C.stoneLL, C.stoneL));
  }],

  frog: [70, 60, () => gshadow(35, 59, 22, 3) + G(
    fold('M13,60 Q9,38 28,32 Q35,29 42,32 Q61,38 57,60Z', C.leaf, C.leafD) + ell(35, 50, 11, 8, '#d3e2ae') +
    P('M10,60 Q12,52 20,55 L22,60Z M60,60 Q58,52 50,55 L48,60Z', C.leafD) +
    `<circle cx="26" cy="31" r="6.5" fill="${C.leaf}"/><circle cx="44" cy="31" r="6.5" fill="${C.leaf}"/>` +
    `<circle cx="26" cy="30.5" r="4.2" fill="${C.paper}"/><circle cx="44" cy="30.5" r="4.2" fill="${C.paper}"/>` +
    `<circle cx="27" cy="31" r="2" fill="${C.ink}"/><circle cx="43" cy="31" r="2" fill="${C.ink}"/>` +
    `<path d="M29,41 Q35,44.5 41,41" stroke="${C.leafD}" stroke-width="1.2" fill="none"/>`)],

  deer: [100, 110, () => gshadow(52, 109, 30, 3.5) + G(
    fold(rect(63, 74, 4, 36) + rect(71, 74, 4, 36), '#9a6c45', '#835a38') +
    fold(rect(31, 74, 4, 36) + rect(39, 74, 4, 36), '#a7764d', '#8f6440') +
    fold('M26,74 Q24,58 40,56 L66,54 Q81,54 81,67 Q79,80 64,80 L36,80 Q26,80 26,74Z', '#cd9566', '#b07a4e', 'cpT') +
    P('M79,60 L86,56 L83,64Z', C.paper) +
    fold('M28,64 L39,59 L31,35 L22,39Z', '#cd9566', '#b07a4e') +
    fold('M14,42 L31,30 L30,41 L15,47 Q9,46 14,42Z', '#cf9a6c', '#b07a4e', 'cpT') +
    P('M27,32 L36,23 L33,35Z', '#b07a4e') +
    `<path d="M29,30 L27,18 M27.6,22 L22,17 M28,24 L33,17" stroke="#6b4f3c" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
    `<circle cx="22" cy="38" r="1.1" fill="${C.ink}"/>` +
    [[46, 62], [54, 60], [62, 63], [50, 69], [69, 66], [42, 67]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#f6eddc"/>`).join(''))],

  tea: [120, 60, () => gshadow(60, 59, 54, 3) + G(
    fold('M6,60 L114,60 L106,48 L14,48Z', '#dcc993', '#c6b07a', 'cpT') +
    `<path d="M28,50 L26,58 M48,50 L47,58 M68,50 L69,58 M88,50 L90,58" stroke="#b89f69" stroke-width=".8"/>`) + G(
    `<path d="M29,33 Q40,17 51,33" stroke="${C.ink}" stroke-width="2.4" fill="none"/>` +
    fold('M56,40 L68,31 L69,33.5 L58,44Z', C.inkL, C.ink) +
    fold('M24,52 Q21,34 40,31 Q59,34 56,52Z', '#56504a', C.ink) + ell(40, 31.5, 9, 2.4, C.inkL) + `<circle cx="40" cy="29" r="2" fill="${C.ink}"/>` +
    fold('M70,52 L71,41 L82,41 L83,52Z', C.paper, C.paperD) + ell(76.5, 41, 5.5, 1.4, '#9db56a') +
    fold('M88,52 L89,42 L99,42 L100,52Z', C.paper, C.paperD) + ell(94, 42, 5, 1.3, '#9db56a'))],

  chochin: [70, 150, () => gshadow(36, 149, 18, 3) + G(
    fold('M28,150 L44,150 L42,143 L30,143Z', C.stoneL, C.stone) +
    fold(rect(32, 38, 7, 106), C.woodL, C.wood) + fold(rect(32, 38, 26, 5), C.woodL, C.wood, 'cpT') +
    `<path d="M52,43 v8" stroke="${C.ink}" stroke-width="1"/>`) +
    `<circle cx="52" cy="76" r="25" fill="#f6d68b" opacity=".28"/>` + G(
    P(rect(46, 51, 12, 4) + rect(46, 98, 12, 4), C.ink) +
    foldEll(52, 76.5, 15, 21.5, C.redL, C.red, 'cpL') +
    `<g stroke="${C.redD}" stroke-width=".8" fill="none" opacity=".8">${[62, 69, 76, 83, 90].map((y) => { const w = 15 * Math.sqrt(1 - ((y - 76.5) / 21.5) ** 2); return `<path d="M${f(52 - w)},${y} Q52,${y + 2.5} ${f(52 + w)},${y}"/>`; }).join('')}</g>`)],

  cherry: [130, 150, () => gshadow(64, 149, 32, 4) + G(
    fold('M58,150 L68,150 Q66,124 74,100 L69,98 Q63,110 50,104 L48,107 Q60,116 58,150Z', '#6a4f3d', '#4f3a2d')) + G(
    P(scallop(65, 104, 112, 40, 6, [0.5, 0.2, 0.8, 0.4]), '#e19aab') +
    hard(scallop(61, 88, 88, 32, 5, [0.3, 0.7, 0.5])) + P(scallop(61, 88, 88, 32, 5, [0.3, 0.7, 0.5]), '#eeb9c4') +
    hard(scallop(55, 72, 54, 22, 4, [0.6, 0.2])) + P(scallop(55, 72, 54, 22, 4, [0.6, 0.2]), '#f9dbe1')) +
    [[30, 120], [100, 128], [86, 142], [22, 140]].map(([x, y]) => P(star(x, y, 2.6, 5, 0.55), '#f2c2cc')).join('')],

  teahouse: [180, 140, () => {
    let grid = '';
    for (let x = 43; x < 146; x += 9) if (x < 80 || x > 104) grid += `M${x},80 V114 `;
    for (let y = 88; y < 114; y += 9) grid += `M38,${y} H80 M104,${y} H142 `;
    return gshadow(90, 139, 80, 4, 0.12) + G(
      fold('M20,140 L160,140 L156,126 L24,126Z', C.stoneL, C.stone) + fold(rect(28, 116, 124, 10), C.woodL, C.wood, 'cpT') +
      fold(rect(34, 76, 112, 40), C.paper, C.paperD) + `<path d="${grid}" stroke="#c9b48f" stroke-width=".9"/>` +
      P(rect(80, 80, 24, 36), '#5a4a3e') + P(rect(34, 76, 4, 40) + rect(78, 76, 3, 40) + rect(103, 76, 3, 40) + rect(142, 76, 4, 40), C.wood) +
      fold('M14,80 L166,80 L142,40 L38,40Z', '#a7845a', '#866845') +
      `<path d="M40,52 L32,72 M70,44 L66,76 M110,44 L114,76 M140,52 L148,72" stroke="#7d603f" stroke-width="1" opacity=".7"/>` +
      fold(rect(50, 34, 80, 8), C.inkL, C.ink, 'cpT') + foldEll(92, 139, 14, 3, C.stoneLL, C.stoneL));
  }],

  moongate: [180, 140, () => gshadow(90, 139, 82, 4, 0.12) + G(
    `<path d="M10,140 L170,140 L170,40 L10,40Z M48,90 A42,42 0 1,0 132,90 A42,42 0 1,0 48,90Z" fill="#ddd4c3" fill-rule="evenodd"/>` +
    `<path d="M10,140 L170,140 L170,40 L10,40Z M48,90 A42,42 0 1,0 132,90 A42,42 0 1,0 48,90Z" fill="#f2ece0" fill-rule="evenodd" clip-path="url(#cpL)"/>` +
    `<circle cx="90" cy="90" r="42" fill="none" stroke="#c7bba5" stroke-width="3"/>` +
    fold(rect(10, 128, 160, 12), C.stoneL, C.stone, 'cpT') +
    fold('M2,42 L178,42 L170,30 L10,30Z', C.roof, C.roofD) +
    `<path d="M10,36 H170" stroke="${C.roofD}" stroke-width="1"/>`)],

  luckycat: [70, 100, () => gshadow(35, 99, 22, 3) + G(
    fold('M15,100 Q11,64 24,58 L46,58 Q59,64 55,100Z', C.paper, C.paperD) +
    fold('M48,66 L50,40 Q55,32 60,40 L58,68Z', C.paper, C.paperD) + `<circle cx="55" cy="38" r="2.2" fill="#f0b8b8"/>` +
    P('M17,38 L21,20 L31,30Z M53,38 L49,20 L39,30Z', C.paper) + P('M20,33 L22,24 L27,29Z M50,33 L48,24 L43,29Z', '#f0b8b8') +
    foldEll(35, 43, 19, 15.5, C.paper, C.paperD, 'cpL') +
    `<path d="M25,42 q3,-3 6,0 M39,42 q3,-3 6,0" stroke="${C.ink}" stroke-width="1.3" fill="none"/>` +
    `<path d="M35,47 l-1.6,1.6 h3.2Z" fill="#e48f8f"/><path d="M20,48 h8 M20,51 l8,-1 M42,48 h8 M42,50 l8,1" stroke="${C.ink}" stroke-width=".6"/>` +
    P('M20,60 Q35,66 50,60 L50,64 Q35,70 20,64Z', C.red) + `<circle cx="35" cy="68" r="3.6" fill="${C.gold}"/>` +
    foldEll(26, 82, 9, 11, C.goldL, C.gold, 'cpL') + `<path d="M23,78 v8 M26,77 v10 M29,78 v8" stroke="${C.goldD}" stroke-width=".8"/>`)],

  bench: [140, 80, () => gshadow(70, 79, 60, 3.5) + G(
    fold(rect(22, 54, 9, 26) + rect(109, 54, 9, 26), C.wood, C.woodD) +
    fold('M8,48 L132,48 L127,54 L13,54Z', C.woodL, C.wood, 'cpT') + fold(rect(13, 54, 114, 6), C.wood, C.woodD) +
    `<path d="M12,50.6 H128 M10,52.4 H130" stroke="${C.woodD}" stroke-width=".6" opacity=".7"/>`)],

  karikomi: [160, 80, () => {
    const dome = (x, w, h, base = 80) => `M${x - w / 2},${base} C${x - w / 2},${base - h * 1.3} ${x + w / 2},${base - h * 1.3} ${x + w / 2},${base}Z`;
    const flowers = [[40, 50], [52, 44], [30, 58], [104, 40], [118, 47], [96, 52], [74, 60]].map(([x, y]) => P(star(x, y, 2.4, 5, 0.5), '#ef9fb4')).join('');
    return gshadow(80, 79, 72, 4, 0.12) +
      G(fold(dome(112, 70, 42), C.leaf, C.leafD) + hard(dome(42, 68, 38)) + fold(dome(42, 68, 38), C.leafL, C.leaf) +
        hard(dome(80, 46, 26)) + fold(dome(80, 46, 26), '#9fbb78', '#7f9b5c') + flowers);
  }],

  stand: [90, 110, () => gshadow(45, 109, 34, 3.5) + G(
    fold(rect(16, 76, 6, 34) + rect(68, 76, 6, 34), C.wood, C.woodD) + fold(rect(18, 96, 54, 4), C.wood, C.woodD, 'cpT') +
    fold('M8,70 L82,70 L80,77 L10,77Z', C.woodL, C.wood, 'cpT') +
    fold('M30,60 L60,60 L57,70 L33,70Z', '#62605a', '#4e4c48') + ell(45, 60, 14, 1.6, '#5a4331')) + G(
    fold('M43,60 L48,60 Q47,48 41,40 L38,42 Q44,50 43,60Z', '#957459', '#6e533f') +
    P(scallop(36, 42, 26, 12, 4, [0.4, 0.7]), '#5c7848') + P(scallop(54, 34, 24, 11, 4, [0.6, 0.2]), '#5c7848') +
    P(scallop(42, 26, 24, 12, 4, [0.3, 0.8]), '#7f9b62') + P(scallop(40, 22, 12, 6, 3, [0.5]), '#abc088'))],

  cairn: [60, 110, () => {
    const stones = [[46, 14, 0], [38, 12, 2], [31, 11, -2], [23, 9, 1], [15, 8, -1]];
    let y = 110, out = '';
    const cols = [[C.stoneL, C.stone], ['#c8bfb0', '#a69c8d'], [C.stoneLL, C.stoneL], ['#bdb6a9', '#9a9387'], [C.stoneL, C.stone]];
    stones.forEach(([w, h, dx], i) => {
      const cx = 30 + dx, cy = y - h / 2;
      out += foldEll(cx, cy, w / 2, h / 2, cols[i][0], cols[i][1]);
      y -= h - 1.5;
    });
    return gshadow(30, 109, 24, 3) + G(out);
  }],
};

// ---------- rewards for good habits ----------
ART.wateringcan = [100, 80, () => {
  const cu = ['#dd9a66', '#c27f4c', '#a2653a'];
  return gshadow(48, 79, 34, 3) + G(
    `<path d="M28,47 Q22,16 47,17 Q66,18 62,46" stroke="${cu[2]}" stroke-width="4.2" fill="none" stroke-linecap="round"/>` +
    P('M58,70 L88,36 L92,39.5 L62,75Z', cu[2]) +
    fold('M24,46 Q21,78 31,78 L59,78 Q69,78 66,46Z', cu[0], cu[1]) +
    `<path d="M23.5,56 Q45,60 66.5,56 M23,68 Q45,72 67,68" stroke="${cu[2]}" stroke-width=".9" fill="none" opacity=".6"/>` +
    foldEll(45, 46, 21, 4.2, '#e9b183', cu[1]) +
    `<g transform="rotate(-42 91 35)">${foldEll(91, 35, 5.2, 3.6, cu[0], cu[2])}</g>`) +
    `<g fill="#9cc2cc">${[[96, 44], [99, 51], [94, 55]].map(([x, y]) => `<path d="M${x},${y - 3} Q${x + 2},${y} ${x},${y + 1.5} Q${x - 2},${y} ${x},${y - 3}Z"/>`).join('')}</g>`;
}];

ART.flowerbed = [160, 80, () => {
  const xs = [20, 32, 44, 58, 70, 84, 96, 110, 122, 136];
  let leaves = '', blooms = '';
  xs.forEach((x, i) => {
    const h = 30 + ((i * 7) % 11);
    leaves += P(blade(x, x - 6 + (i % 3) * 4, 72 - h, 5, 72), i % 2 ? C.leaf : C.leafD) + P(blade(x + 3, x + 9, 72 - h * 0.8, 4, 72), C.leafL);
    if (i % 2 === 0 || i === 7) {
      const bx = x + 2, by = 72 - h - 4, col = i % 4 === 0 ? ['#9b8ad6', '#7462b8'] : ['#7f9bd8', '#5f79bb'];
      blooms += P(`M${bx},${by + 6} Q${bx - 9},${by + 3} ${bx - 6},${by + 11} Q${bx - 2},${by + 9} ${bx},${by + 6}Z M${bx},${by + 6} Q${bx + 9},${by + 3} ${bx + 6},${by + 11} Q${bx + 2},${by + 9} ${bx},${by + 6}Z`, col[1]) +
        fold(`M${bx},${by - 6} Q${bx + 5},${by} ${bx},${by + 7} Q${bx - 5},${by} ${bx},${by - 6}Z`, col[0], col[1]) +
        `<path d="M${bx - 4},${by + 8} q4,-2 8,0" stroke="${C.gold}" stroke-width="1.3" fill="none"/>`;
    }
  });
  return gshadow(80, 79, 74, 4, 0.12) + G(fold('M8,80 L152,80 L148,70 L12,70Z', C.stoneL, C.stone) + ell(80, 70.5, 68, 2.4, '#5a4331')) + G(leaves + blooms);
}];

ART.birdhouse = [70, 150, () => gshadow(35, 149, 16, 3) + G(
  fold(rect(32, 60, 6, 90), C.woodL, C.wood) +
  fold('M18,64 L52,64 L52,36 L35,24 L18,36Z', '#d9b98d', '#bf9d70') +
  fold('M12,38 L35,16 L58,38 L54,40.5 L35,22 L16,40.5Z', C.redL, C.red, 'cpT') +
  `<circle cx="35" cy="45" r="5.5" fill="${C.ink}"/><path d="M29,55 h12" stroke="${C.woodD}" stroke-width="2" stroke-linecap="round"/>`) + G(
  foldEll(49, 14, 6.5, 5, '#7ea6c9', '#5b86ad') + `<circle cx="53.5" cy="10.5" r="3.6" fill="#7ea6c9"/>` + ell(54, 12, 2.2, 1.6, '#f3e9c9') +
  `<circle cx="55" cy="9.6" r=".8" fill="${C.ink}"/>` + P('M57.5,10.5 L60.5,11.5 L57.5,12.3Z', C.gold) + P('M43,13 L38,11 L41,16Z', '#5b86ad'))];

ART.daruma = [70, 80, () => gshadow(35, 79, 24, 3) + G(
  foldEll(35, 51, 26, 28.5, C.redL, C.red, 'cpL') +
  ell(35, 42, 16, 13.5, C.paper) +
  `<circle cx="29" cy="41" r="4.6" fill="${C.ink}"/><circle cx="41" cy="41" r="4.6" fill="#fff" stroke="${C.ink}" stroke-width="1.2"/>` +
  `<path d="M24,33 q5,-4 9,-1 M37,32 q4,-3 9,1" stroke="${C.ink}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
  `<path d="M29,49 q6,3 12,0" stroke="${C.ink}" stroke-width="1.3" fill="none"/>` +
  `<path d="M22,62 q13,8 26,0 M24,68 q11,6 22,0" stroke="${C.gold}" stroke-width="1.6" fill="none" opacity=".9"/>`)];

// ---------- New Year (only between Christmas and 7 January) ----------
ART.kadomatsu = [80, 120, () => {
  const cane = (x, top, h) => fold(`M${x - 5},${top + 9} L${x + 5},${top} L${x + 5},86 L${x - 5},86Z`, C.bambooL, C.bambooD) +
    `<path d="M${x - 5},${top + 9} L${x + 5},${top} L${x + 3.4},${top + 3.6} L${x - 3.4},${top + 10.6}Z" fill="#eef0d0"/><path d="M${x - 5},${top + h} h10" stroke="${C.bambooD}" stroke-width="1"/>`;
  return gshadow(40, 119, 28, 3.5) + G(
    cane(31, 30, 30) + cane(49, 40, 26) + cane(40, 14, 40) +
    P(scallop(26, 92, 28, 13, 4, [0.3, 0.7]), '#4f7058') + P(scallop(54, 92, 28, 12, 4, [0.6, 0.2]), '#4f7058') + P(scallop(40, 90, 22, 9, 3, [0.5]), '#80a083') +
    fold('M18,120 L62,120 L58,86 L22,86Z', '#dcc283', '#b99c5d') +
    `<path d="M21,96 L59,96 M20,106 L60,106 M19,114 L61,114" stroke="#9c7f45" stroke-width="2"/>` +
    [[20, 84], [60, 82], [33, 80], [48, 88]].map(([x, y], i) => P(star(x, y, 3.4, 5, 0.55), i % 2 ? '#f2b8c6' : '#e46f87') + `<circle cx="${x}" cy="${y}" r="1" fill="${C.gold}"/>`).join(''));
}];

ART.kagami = [70, 80, () => gshadow(35, 79, 26, 3) + G(
  fold('M16,80 L54,80 L50,67 L20,67Z', C.woodL, C.wood) + `<circle cx="35" cy="73.5" r="3" fill="${C.woodD}"/>` +
  fold(rect(10, 61, 50, 6), '#cda06e', '#b0844f', 'cpT') +
  P('M14,61 L35,52 L56,61Z', '#fbf8f1') + P('M20,61 L35,56 L50,61Z', '#e06a52') +
  foldEll(35, 53, 19, 8.5, '#fdfbf6', '#e9e2d4') + foldEll(35, 43.5, 14, 7.5, '#fdfbf6', '#e9e2d4') +
  foldEll(35, 32.5, 7.2, 6.6, '#f7ad4a', '#e08a2c', 'cpL') + P('M35,27 Q42,22 46,25 Q41,29 35,27Z', C.leaf))];

ART.ema = [140, 110, () => {
  const plaque = (x, y, i) => `<path d="M${x},${y - 4} L${x},${y}" stroke="${C.red}" stroke-width="1.1"/>` +
    fold(`M${x - 9},${y + 4} L${x},${y} L${x + 9},${y + 4} L${x + 9},${y + 16} L${x - 9},${y + 16}Z`, '#e3c79a', '#c9aa77') +
    `<path d="M${x - 5},${y + 8} h${6 + (i % 3) * 2} M${x - 5},${y + 11} h${8 - (i % 2) * 3} M${x - 5},${y + 13.5} h5" stroke="${C.ink}" stroke-width=".9" opacity=".75"/>`;
  let out = '';
  [24, 44, 64, 84, 104].forEach((x, i) => { out += plaque(x + (i % 2) * 3, 47, i); });
  [30, 52, 74, 96, 114].forEach((x, i) => { out += plaque(x, 75, i + 2); });
  return gshadow(70, 109, 64, 3.5, 0.12) + G(
    fold(rect(14, 30, 6, 80) + rect(120, 30, 6, 80), C.wood, C.woodD) +
    fold('M6,32 L134,32 L128,23 L12,23Z', C.roof, C.roofD, 'cpT') +
    fold(rect(14, 40, 112, 4) + rect(14, 68, 112, 4), C.woodL, C.wood, 'cpT')) + G(out);
}];

ART.lanterns = [200, 110, () => {
  const y = (x) => { const tt = (x - 10) / 180; return (1 - tt) * (1 - tt) * 24 + 2 * (1 - tt) * tt * 54 + tt * tt * 24; };
  let out = '';
  [34, 67, 100, 133, 166].forEach((x, i) => {
    const yy = y(x) + 2, col = i % 2 ? [C.paper, C.paperD] : [C.redL, C.red];
    out += `<circle cx="${x}" cy="${yy + 13}" r="15" fill="#f6d68b" opacity=".22"/>` +
      `<path d="M${x},${yy - 2} v4" stroke="${C.ink}" stroke-width="1"/>` + P(rect(x - 5, yy + 2, 10, 3) + rect(x - 5, yy + 23, 10, 3), C.ink) +
      foldEll(x, yy + 14, 9, 11, col[0], col[1], 'cpL') +
      `<path d="M${x - 8},${yy + 10} Q${x},${yy + 12} ${x + 8},${yy + 10} M${x - 8.6},${yy + 15} Q${x},${yy + 17} ${x + 8.6},${yy + 15}" stroke="${i % 2 ? C.paperDD : C.redD}" stroke-width=".7" fill="none"/>`;
  });
  return gshadow(10, 109, 8, 2) + gshadow(190, 109, 8, 2) + G(fold(rect(7, 18, 5, 92) + rect(188, 18, 5, 92), C.wood, C.woodD)) +
    `<path d="M10,24 Q100,84 190,24" stroke="${C.ink}" stroke-width="1" fill="none" opacity=".8"/>` + G(out);
}];

// ---------- rewards for riding out cravings ----------
ART.windbell = [70, 130, () => gshadow(18, 129, 10, 2.5) + G(
  fold(rect(15, 16, 5, 114), C.woodL, C.wood) + fold(rect(15, 14, 40, 5), C.woodL, C.wood, 'cpT')) +
  `<path d="M48,19 L48,36" stroke="${C.ink}" stroke-width="1"/>` + G(
  fold('M36,54 Q35,34 48,34 Q61,34 60,54Z', '#e6f1f2', '#c3dde2') +
  `<path d="M38,46 q3,-3 6,0 t6,0 t6,0" stroke="#d6684c" stroke-width="2" fill="none" stroke-linecap="round"/>` +
  ell(48, 54, 12.5, 2.6, '#b5d2d8') + `<path d="M48,54 L48,70" stroke="${C.ink}" stroke-width=".9"/>` +
  `<g transform="rotate(4 48 70)">` + fold(rect(43, 70, 10, 34), '#fbf8f1', '#e6dfd1', 'cpL') +
  `<path d="M46,78 h4 M46,83 h3 M46,88 h4" stroke="${C.ink}" stroke-width=".8" opacity=".6"/></g>`)];

ART.ripples = [180, 70, () => {
  const sand = ell(90, 52, 86, 17, '#ece3d1') + ell(90, 52, 86, 17, 'none', ' stroke="#ddd0b5" stroke-width="1.2"');
  return sand + rings(90, 50, [[30, 6.5], [46, 9.5], [62, 12.5], [78, 15]]) + gshadow(90, 51, 20, 3.5) +
    G(fold('M74,52 L71,38 L80,27 L95,24 L106,33 L109,46 L104,53Z', C.stoneL, C.stone) +
      P('M80,27 L95,24 L91,33 L82,36Z', C.stoneLL) + P('M106,33 L109,46 L102,42Z', C.stoneD, ' opacity=".5"'));
}];

// ---------- festival rewards (they stay all year) ----------
ART.wagasa = [130, 150, () => gshadow(65, 149, 48, 4, 0.12) + G(
  fold(rect(22, 116, 86, 9), '#d6684c', '#b95038', 'cpT') + fold(rect(26, 125, 6, 24) + rect(98, 125, 6, 24), C.woodL, C.wood) +
  P(rect(22, 116, 86, 3), '#e98a6c')) + G(
  `<path d="M66,30 L66,148" stroke="${C.woodD}" stroke-width="3.4"/>` +
  fold('M8,62 Q66,0 124,62 Q66,52 8,62Z', '#e06a52', '#c4553c') +
  [18, 34, 50, 66, 82, 98, 114].map((x) => `<path d="M66,14 L${x},${f(60 - Math.abs(x - 66) * 0.06)}" stroke="#f2a48b" stroke-width=".8" opacity=".8"/>`).join('') +
  P('M8,62 Q66,52 124,62 Q66,57 8,62Z', '#9c3f2c') + `<circle cx="66" cy="14" r="3.4" fill="${C.ink}"/>`)];

ART.paperboat = [90, 70, () => ell(45, 62, 40, 6.5, C.waterL) + ell(45, 62, 40, 6.5, 'none', ` stroke="${C.water}" stroke-width="1.2"`) +
  gshadow(45, 60, 30, 3) + G(
  fold('M30,38 L46,6 L62,38Z', '#fbf8f1', '#e6dfd1') + `<path d="M46,6 L46,38" stroke="${C.paperDD}" stroke-width=".8"/>` +
  fold('M6,38 L84,38 L70,58 L20,58Z', '#f6f1e6', '#ddd4c2', 'cpT') + P('M6,38 L30,38 L24,46Z M84,38 L62,38 L68,46Z', C.paperD))];

ART.usagi = [70, 70, () => gshadow(36, 69, 22, 3) + G(
  `<g transform="rotate(-14 40 26)">${foldEll(40, 14, 4.6, 14, '#fbf8f1', '#e6dfd1', 'cpL')}${ell(40, 15, 2, 10, '#f2b8c6')}</g>` +
  `<g transform="rotate(8 48 26)">${foldEll(49, 15, 4.4, 13, '#fbf8f1', '#e6dfd1', 'cpL')}${ell(49, 16, 1.9, 9, '#f2b8c6')}</g>` +
  foldEll(30, 52, 22, 15, '#fdfbf6', '#e9e2d4', 'cpT') + `<circle cx="9" cy="50" r="5" fill="#fdfbf6"/>` +
  foldEll(46, 34, 13, 11.5, '#fdfbf6', '#e9e2d4', 'cpT') +
  `<circle cx="51" cy="32" r="1.9" fill="#c4553c"/><path d="M57,37 q1.5,1 0,2" stroke="#d98d9b" stroke-width="1.2" fill="none"/>` +
  ell(34, 66, 7, 2.6, '#e9e2d4'))];

// ---------- cherry blossom (25 March – 15 April) ----------
ART.hanamimat = [190, 80, () => {
  const petals = [[40, 58], [62, 70], [120, 52], [150, 66], [96, 72], [168, 58]].map(([x, y], i) =>
    `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2" fill="${i % 2 ? '#f2b8c6' : '#f8d3dc'}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('');
  return gshadow(95, 77, 88, 4, 0.12) + G(
    fold('M8,76 L182,76 L160,40 L30,40Z', '#d6684c', '#bd5940', 'cpT') + `<path d="M30,40 L160,40" stroke="#e98a6c" stroke-width="2"/>`) + petals + G(
    fold(rect(70, 36, 44, 22), '#3c3634', '#2a2523', 'cpT') + P(rect(70, 36, 44, 4), '#b95038') +
    `<path d="M74,46 h36 M92,40 v18" stroke="#b95038" stroke-width="1.4"/>` +
    ell(84, 48, 5, 2.6, '#fbf8f1') + ell(100, 52, 5, 2.6, '#f7ad4a') + ell(102, 44, 4, 2, '#adc283') +
    foldEll(132, 56, 7, 3, '#fbf8f1', '#e6dfd1') + P('M126,56 L127,49 L137,49 L138,56Z', '#fbf8f1') + ell(132, 49, 5, 1.6, '#d6c6a9') +
    foldEll(146, 60, 5.5, 2.4, '#fbf8f1', '#e6dfd1') + P('M141,60 L142,54 L150,54 L151,60Z', '#fbf8f1') + ell(146, 54, 4, 1.3, '#d6c6a9') +
    foldEll(52, 56, 12, 6, '#9cb38b', '#7f9773', 'cpT') + P('M44,50 Q52,40 60,50Z', '#a8bf96') + `<path d="M52,42 v-4" stroke="${C.woodD}" stroke-width="1.6"/>`);
}];

ART.bonbori = [150, 140, () => {
  const lamp = (x) => fold(rect(x - 2, 48, 4, 92), C.woodL, C.wood) +
    `<circle cx="${x}" cy="40" r="16" fill="#fbe3e8" opacity=".35"/>` +
    P(`M${x - 12},26 L${x + 12},26 L${x + 10},22 L${x - 10},22Z`, C.ink) +
    fold(`M${x - 11},26 L${x + 11},26 L${x + 12},52 L${x - 12},52Z`, '#fdf3f5', '#f1d6dd') +
    P(`M${x - 12},52 L${x + 12},52 L${x + 10},56 L${x - 10},56Z`, C.ink) +
    P(star(x, 39, 5.4, 5, 0.5), '#e48aa0') + `<circle cx="${x}" cy="39" r="1.4" fill="${C.gold}"/>`;
  const flowers = [44, 60, 75, 90, 106].map((x, i) => { const y = 36 + Math.sin((i / 4) * Math.PI) * 10; return P(star(x, y, 4, 5, 0.55), i % 2 ? '#f8d3dc' : '#f2b8c6') + `<circle cx="${x}" cy="${f(y)}" r="1" fill="${C.gold}"/>`; }).join('');
  return gshadow(28, 139, 12, 2.5) + gshadow(122, 139, 12, 2.5) +
    `<path d="M30,34 Q75,52 120,34" stroke="${C.ink}" stroke-width=".9" fill="none" opacity=".7"/>` + G(lamp(28) + lamp(122)) + G(flowers);
}];

// ---------- Tanabata (1 – 10 July) ----------
ART.sasa = [100, 170, () => {
  const cols = ['#d6684c', '#e2b94f', '#6f9cc6', '#87a25f', '#9b8ad6', '#e48aa0'];
  const strip = (x, y, rot, i) => `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x},${y - 6} v6" stroke="${C.ink}" stroke-width=".6"/>` +
    fold(rect(x - 3.5, y, 7, 22), cols[i % cols.length], cols[i % cols.length], 'cpL') +
    `<path d="M${x - 1.5},${y + 5} v12" stroke="#fff" stroke-width=".8" opacity=".55" stroke-dasharray="2 1.5"/></g>`;
  let leaves = '';
  [[52, 40, -1], [58, 62, 1], [50, 86, -1], [60, 106, 1], [54, 24, 1]].forEach(([x, y, s]) => {
    for (let k = 0; k < 3; k++) leaves += P(blade(x, x + s * (22 + k * 6), y - 10 + k * 8, 5, y), k % 2 ? C.bambooD : C.bamboo);
  });
  return gshadow(50, 169, 18, 3) + G(
    `<path d="M48,168 Q52,100 56,8" stroke="${C.bambooD}" stroke-width="5.5" fill="none" stroke-linecap="round"/>` +
    `<path d="M47.6,168 Q51.6,100 55.6,8" stroke="${C.bambooL}" stroke-width="2" fill="none"/>` +
    [140, 110, 80, 50].map((y) => `<path d="M${f(49 + (168 - y) * 0.06)},${y} h6" stroke="${C.bambooD}" stroke-width="1.2"/>`).join('') +
    leaves) + G([[30, 52, 8, 0], [76, 74, -6, 1], [34, 96, 5, 2], [80, 118, -4, 3], [70, 34, -8, 4], [28, 130, 6, 5]].map(([x, y, r, i]) => strip(x, y, r, i)).join('')) +
    G(fold('M34,168 L66,168 L62,150 L38,150Z', C.stoneL, C.stone));
}];

ART.streamers = [90, 170, () => {
  const cols = ['#d6684c', '#e2b94f', '#87a25f', '#6f9cc6', '#9b8ad6'];
  const tails = cols.map((c, i) => {
    const x0 = 34 + i * 5, sway = i % 2 ? 6 : -4;
    return `<path d="M${x0},40 C${x0 + sway},70 ${x0 - sway},96 ${x0 + sway * 1.3},${124 + (i % 3) * 6} L${x0 + 4 + sway * 1.3},${124 + (i % 3) * 6} C${x0 + 4 - sway},96 ${x0 + 4 + sway},70 ${x0 + 4},40Z" fill="${c}"/>`;
  }).join('');
  return gshadow(46, 169, 14, 2.5) + G(fold(rect(44, 30, 4.4, 140), C.woodL, C.wood)) + G(tails) + G(
    foldEll(46, 34, 15, 13, '#f2b8c6', '#e48aa0', 'cpL') + `<path d="M31,34 Q46,26 61,34 M33,40 Q46,46 59,40" stroke="#fbf8f1" stroke-width="1.3" fill="none"/>` +
    P(star(46, 33, 5, 5, 0.5), C.goldL) + P(rect(32, 46, 28, 3), '#c4553c'));
}];

// ---------- moon viewing (15 September – 5 October) ----------
ART.dango = [90, 90, () => gshadow(45, 89, 30, 3.5) + G(
  fold('M24,89 L66,89 L62,66 L28,66Z', C.woodL, C.wood) + `<path d="M36,80 Q45,72 54,80Z" fill="${C.woodD}"/>` +
  fold(rect(12, 58, 66, 8), '#d9b98d', '#bf9d70', 'cpT') + P('M18,58 L45,50 L72,58Z', '#fbf8f1') + P('M26,58 L45,53 L64,58Z', '#efe8da')) + G(
  [[30, 49], [45, 49], [60, 49], [37.5, 37], [52.5, 37], [45, 25]].map(([x, y]) => foldEll(x, y, 7.6, 7.2, '#fdfbf6', '#ebe4d6', 'cpT') + ell(x - 2.4, y - 2.6, 2.6, 1.6, '#ffffff', ' opacity=".8"')).join(''))];

ART.susuki = [80, 150, () => {
  const plume = (x, y, tx, ty) => fold(`M${x},${y} Q${(x + tx) / 2 - 4},${(y + ty) / 2 - 10} ${tx},${ty} Q${(x + tx) / 2 + 6},${(y + ty) / 2 - 2} ${x + 2},${y}Z`, '#efe5cf', '#d2c29e');
  return gshadow(38, 149, 16, 3) + G(
    P(blade(36, 6, 40, 4, 108), C.leafD) + P(blade(40, 74, 52, 4, 108), C.leaf) + P(blade(38, 22, 18, 3, 108), C.leafL)) + G(
    `<path d="M37,108 Q34,70 26,30 M39,108 Q44,64 58,24 M38,108 Q38,70 40,14" stroke="#b9a77c" stroke-width="1.6" fill="none"/>` +
    plume(26, 34, 8, 8) + plume(58, 28, 74, 2) + plume(40, 18, 34, -6)) + G(
    fold('M26,148 L50,148 Q58,128 52,112 L48,104 L28,104 L24,112 Q18,128 26,148Z', '#4b5a6b', '#36414f') + ell(38, 104, 10, 2.4, '#2a323d') +
    `<path d="M24,120 Q38,126 52,120" stroke="#e2b94f" stroke-width="1.4" fill="none" opacity=".8"/>`);
}];

export const itemBox = (type) => ART[type] || ART.rock;

export function renderItem(type) {
  const [w, h, draw] = itemBox(type);
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" class="item" overflow="visible">${draw()}</svg>`;
}

// The wish lantern: a paper floor lantern whose paper fills with golden light as the savings for the
// next goal grow (fill 0…1). Full, it shines and gets a little star.
function wishLantern(fill) {
  const k = Math.max(0, Math.min(1, fill)), top = 46, bottom = 122, hgt = Math.round((bottom - top) * k);
  const lit = hgt > 0 ? `<path d="M19,${bottom - hgt} h42 v${hgt} h-42Z" fill="#f3d27a"/><path d="M19,${bottom - hgt} h21 v${hgt} h-21Z" fill="#f7df96"/>`
    + `<path d="M19,${bottom - hgt} h42" stroke="#fbeab6" stroke-width="1.6"/>` : '';
  return gshadow(40, 149, 24, 3.4)
    + (k >= 1 ? `<circle cx="40" cy="84" r="44" fill="#f6d68b" opacity=".3"/>` : '')
    + G(
      fold(rect(17, 124, 5, 25), C.woodL, C.wood) + fold(rect(58, 124, 5, 25), C.woodL, C.wood)
      + fold(rect(12, 120, 56, 6), C.woodL, C.wood, 'cpT')
      + fold(rect(17, 44, 46, 78), C.paper, C.paperD)
      + lit
      + `<g stroke="${C.paperDD}" stroke-width="1" opacity=".9"><path d="M17,70 h46 M17,96 h46 M40,44 v78"/></g>`
      + `<g fill="none" stroke="${C.goldD}" opacity=".85"><circle cx="40" cy="83" r="7" stroke-width="2.2"/><path d="M37.6,80.6 h4.8 v4.8 h-4.8Z" stroke-width="1.5"/></g>`
      + fold(rect(15, 42, 4, 82), C.woodL, C.woodD) + fold(rect(61, 42, 4, 82), C.woodL, C.woodD)
      + fold('M9,44 L71,44 L63,33 L17,33Z', C.roof, C.roofD, 'cpT')
      + fold(rect(35, 26, 10, 7), C.roof, C.roofD, 'cpT'))
    + (k >= 1 ? P(star(40, 18, 6.5), C.goldL) : '');
}
export function renderWishLantern(fill = 0) {
  return `<svg viewBox="0 0 80 150" xmlns="http://www.w3.org/2000/svg" class="item" overflow="visible">${wishLantern(fill)}</svg>`;
}

// Small "pad" showing a leaf colour (used for palette rewards)
export function paletteArt(key) {
  const p = PALETTES[key] || PALETTES.moss;
  return `<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg" class="item">` + G(
    P(scallop(50, 60, 84, 34, 5, [0.3, 0.7, 0.5]), p.dark) +
    hard(scallop(47, 51, 66, 27, 4, [0.6, 0.2])) + P(scallop(47, 51, 66, 27, 4, [0.6, 0.2]), p.mid) +
    hard(scallop(42, 41, 40, 17, 3, [0.5, 0.4])) + P(scallop(42, 41, 40, 17, 3, [0.5, 0.4]), p.light) +
    P(star(58, 38, 4, 5, 0.5), p.accent)) + '</svg>';
}
