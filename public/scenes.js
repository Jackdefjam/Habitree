// Garden horizons: cut-paper backdrops with gentle animation.
// sceneSVG(id) -> { bg, fx }: bg sits behind everything, fx (particles) floats above the garden.

import { f, scallop, rng, star } from './paper.js';

const W = 1600, H = 900;

function hedge(y, step, r, color, seed) {
  let d = `M-20,${y}`;
  for (let x = -20, i = 0; x < W + 20; x += step, i++) d += ` A${r},${r} 0 0 1 ${x + step},${y + ((i * seed) % 7) - 3}`;
  return `<path d="${d} L${W + 20},${y + 140} L-20,${y + 140}Z" fill="${color}" filter="url(#pcBig)"/>`;
}

// in winter the same hedge is drawn twice: white first, the green one a little lower,
// so a rim of snow stays visible on top of every bump
function hedgeS(y, step, r, color, seed, snow) {
  return snow ? hedge(y, step, r, '#fbfbf7', seed) + hedge(y + 7, step, r, color, seed) : hedge(y, step, r, color, seed);
}

function butterflies(n, seed) {
  const r = rng(seed), cols = ['#f2c14e', '#ffffff', '#e88a6a', '#9cc0d8'];
  let out = '';
  for (let i = 0; i < n; i++) {
    const y = 470 + r() * 300, dur = 30 + r() * 25, c = cols[i % cols.length];
    out += `<g class="fx-fly" style="--dur:${f(dur)}s;--del:-${f(r() * dur)}s"><g transform="translate(0 ${f(y)})">
      <g class="bfly"><path d="M0,0 C-10,-14 -16,-2 -9,3 C-13,8 -6,12 0,2Z" fill="${c}"/><path d="M0,0 C10,-14 16,-2 9,3 C13,8 6,12 0,2Z" fill="${c}"/></g>
      <path d="M0,-3 L0,4" stroke="#4b453e" stroke-width="1.6"/></g></g>`;
  }
  return out;
}

function rakes(dark, light) {
  let out = '', y = 418, gap = 10;
  while (y < 860) {
    const a = 2 + (y - 410) / 90;
    const d = `M-10,${f(y)} Q400,${f(y - a)} 800,${f(y)} T1610,${f(y)}`;
    out += `<path d="${d}" stroke="${dark}" stroke-width="2.2" fill="none"/><path d="${d}" stroke="${light}" stroke-width="1.6" fill="none" transform="translate(0 2.4)"/>`;
    gap *= 1.07; y += gap;
  }
  return out;
}

const cloud = (cx, cy, w, h, color = '#fbf7ef') =>
  `<path d="${scallop(cx, cy, w, h, Math.round(w / 34), [0.2, 0.7, 0.4, 0.9, 0.5])}" fill="${color}" filter="url(#pcBig)"/>`;

// clouds that drift slowly across the sky (they start left of the frame)
function driftingClouds(list, color) {
  return list.map(([y, w, h, dur, delay]) =>
    `<g class="fx-drift" style="--dur:${dur}s;--del:-${delay}s">${cloud(0, y, w, h, color)}</g>`).join('');
}

function birds(n, color, y0, seed) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const y = y0 + r() * 120, s = 0.7 + r() * 0.6, dur = 38 + r() * 30, del = r() * dur;
    out += `<g class="fx-fly" style="--dur:${f(dur)}s;--del:-${f(del)}s"><g transform="translate(0 ${f(y)}) scale(${f(s)})">
      <path class="wing" d="M-14,0 Q-7,-8 0,0 Q7,-8 14,0 Q7,-4 0,2 Q-7,-4 -14,0Z" fill="${color}"/></g></g>`;
  }
  return out;
}

function stars(n, seed) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = 20 + r() * 300, s = 2 + r() * 4;
    out += `<path class="fx-twinkle" style="--dur:${f(2 + r() * 4)}s;--del:-${f(r() * 4)}s" d="${star(x, y, s, 4, 0.35)}" fill="#f6eecf"/>`;
  }
  return out;
}

// particles in the fx layer (above the garden, pointer-events: none)
function falling(n, seed, shape, colors) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, s = 0.7 + r() * 0.7, dur = 11 + r() * 12;
    out += `<g style="transform:translateX(${f(x)}px)"><g class="fx-fall" style="--dur:${f(dur)}s;--del:-${f(r() * dur)}s;--dx:${f((r() - 0.3) * 260)}px;--rot:${f((r() - 0.5) * 900)}deg">
      <path d="${shape}" fill="${colors[i % colors.length]}" transform="scale(${f(s)})"/></g></g>`;
  }
  return out;
}
const PETAL = 'M0,-6 Q5,-3 0,6 Q-5,-3 0,-6Z';
const LEAF = 'M0,-8 L3,-3 L8,-4 L5,1 L7,6 L1,4 L0,9 L-1,4 L-7,6 L-5,1 L-8,-4 L-3,-3Z';

function fireflies(n, seed) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = 60 + r() * (W - 120), y = 430 + r() * 400;
    out += `<g transform="translate(${f(x)} ${f(y)})"><g class="fx-firefly" style="--dur:${f(5 + r() * 6)}s;--del:-${f(r() * 6)}s">
      <circle r="9" fill="#f4f0a0" opacity=".18"/><circle r="3" fill="#f7f3b0"/></g></g>`;
  }
  return out;
}

// New Year's Eve: paper fireworks rising from behind the hills
function fireworks(seed) {
  const r = rng(seed);
  const cols = [['#e46f87', '#f2b8c6'], ['#e2b94f', '#f3d983'], ['#d6684c', '#f0a58f'], ['#6f9cc6', '#bcd4ea'], ['#9b8ad6', '#d3cbf0']];
  let out = '';
  for (let i = 0; i < 9; i++) {
    const x = 110 + ((i + r() * 0.8) / 9) * 1380, y = 90 + r() * 150, rad = 52 + r() * 46, n = 16 + Math.floor(r() * 6);
    const [c1, c2] = cols[(i + Math.floor(r() * 2)) % cols.length];
    const dur = 4.4 + r() * 2.6, del = r() * dur;
    let rays = '';
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 0.25, cs = Math.cos(a), sn = Math.sin(a);
      rays += `<path d="M${f(cs * rad * 0.32)},${f(sn * rad * 0.32)} L${f(cs * rad)},${f(sn * rad)}" stroke="${k % 2 ? c1 : c2}"/>` +
        `<circle cx="${f(cs * rad * 1.12)}" cy="${f(sn * rad * 1.12)}" r="${f(3 + r() * 1.8)}" fill="${c1}"/>`;
    }
    out += `<g class="fw" style="--dur:${f(dur)}s;--del:-${f(del)}s" transform="translate(${f(x)} ${f(y)})">
      <path class="fw-trail" d="M0,${f(340 - y)} L0,6" pathLength="1" stroke="${c2}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <g class="fw-burst" stroke-width="4" stroke-linecap="round">${rays}<circle r="5" fill="#fff8e6"/></g></g>`;
  }
  return out;
}

// Tanabata: the Milky Way as a band of paper stars, the two lovers on either side
function milkyWay(seed) {
  const r = rng(seed);
  let out = `<path d="M-20,262 C420,120 900,70 1620,46 L1620,118 C900,146 420,206 -20,330Z" fill="#ffffff" opacity=".2"/>`;
  for (let i = 0; i < 80; i++) {
    const t = r(), x = -20 + t * 1640, y = 296 - t * 220 + (r() - 0.5) * 74, s = 2.4 + r() * 3.6;
    out += `<path class="fx-twinkle" style="--dur:${f(2 + r() * 4)}s;--del:-${f(r() * 4)}s" d="${star(x, y, s, 4, 0.35)}" fill="${['#fff8e2', '#e2b94f', '#9cc2cc', '#f2b8c6'][i % 4]}"/>`;
  }
  return out + `<path d="${star(520, 134, 10, 4, 0.3)}" fill="#fffaf0" filter="url(#pc)"/><path d="${star(990, 232, 9, 4, 0.3)}" fill="#fffaf0" filter="url(#pc)"/>`;
}
// moon viewing: a big harvest moon low over the hills – old tales see a rabbit in it (the night scene has its own moon)
function harvestMoon() {
  return `<circle cx="330" cy="200" r="118" fill="#fbf1d3" opacity=".5"/>` +
    `<circle cx="330" cy="200" r="94" fill="#f4e2a6" filter="url(#pcBig)"/>` +
    `<circle cx="296" cy="168" r="15" fill="#e8d28f" opacity=".55"/><circle cx="364" cy="226" r="21" fill="#e8d28f" opacity=".45"/><circle cx="356" cy="160" r="8" fill="#e8d28f" opacity=".6"/>` +
    `<path d="M292,246 Q284,214 306,206 Q300,184 308,170 Q316,182 312,204 Q330,200 334,216 Q338,238 314,244Z" fill="#dcc27a" opacity=".5"/>`;
}

const SCENE = {
  dawn: {
    sky: '#f1e8d6', sand: '#ece2cc', rake: ['#d8cbb0', '#f9f3e7'], grass: ['#7d9a5f', '#94ad74'], hedge: ['#6f8a5b', '#86a06c'],
    back: () => `<circle cx="1250" cy="165" r="118" fill="#efc7a1" filter="url(#pcBig)"/><circle cx="1250" cy="165" r="86" fill="#f3d6b8"/>` +
      driftingClouds([[150, 260, 46, 140, 20], [96, 180, 34, 110, 70], [260, 220, 40, 170, 120]]) + birds(3, '#8a7f73', 140, 'dawn'),
    hills: () => `<path d="M-20,330 L110,248 L210,300 L330,186 L470,290 L560,236 L700,312 L820,214 L960,300 L1080,226 L1220,302 L1340,206 L1480,292 L1620,236 L1620,440 L-20,440Z" fill="#d3d8c8" filter="url(#pcBig)"/>
      <path d="M-20,350 C150,296 300,330 420,318 C560,304 640,352 800,334 C960,316 1100,288 1260,330 C1380,360 1500,316 1620,326 L1620,440 L-20,440Z" fill="#b9c5ae" filter="url(#pcBig)"/>`,
  },
  fuji: {
    sky: '#e7ecea', sand: '#ede4cf', rake: ['#d9ccb1', '#faf5ea'], grass: ['#6f8d58', '#89a46d'], hedge: ['#5e7a53', '#7a956a'],
    back: () => `<circle cx="1230" cy="190" r="74" fill="#d8654b" filter="url(#pcBig)"/>` +
      birds(4, '#5b6470', 120, 'fuji'),
    hills: () => `<path d="M220,430 L640,170 Q790,96 940,170 L1380,430Z" fill="#8a9fb1" filter="url(#pcBig)"/>
      <path d="M640,170 Q790,96 940,170 L900,196 L860,180 L830,214 L790,186 L752,220 L720,190 L684,206Z" fill="#fbf9f4"/>
      ${driftingClouds([[262, 300, 40, 120, 10], [300, 240, 34, 150, 80], [180, 200, 32, 100, 50]])}
      <path d="M-20,360 C160,316 320,344 460,330 C600,318 700,356 860,340 C1020,326 1160,300 1320,338 C1440,362 1530,330 1620,336 L1620,440 L-20,440Z" fill="#a8b8a2" filter="url(#pcBig)"/>`,
  },
  night: {
    sky: '#2a3350', sand: '#d5cfc0', rake: ['#bcb4a2', '#e8e2d4'], grass: ['#4b674a', '#5d7a57'], hedge: ['#34493c', '#45604d'],
    back: () => stars(46, 'night') + `<circle cx="1260" cy="160" r="118" fill="#36405f"/><circle cx="1260" cy="160" r="70" fill="#f4ecd4" filter="url(#pcBig)"/>
      <circle cx="1238" cy="146" r="12" fill="#e5dcc0"/><circle cx="1282" cy="178" r="8" fill="#e5dcc0"/>` +
      driftingClouds([[230, 240, 34, 160, 30], [120, 160, 26, 130, 90]], '#45506f'),
    hills: () => `<path d="M-20,330 L110,256 L210,300 L330,196 L470,290 L560,244 L700,312 L820,222 L960,300 L1080,234 L1220,302 L1340,214 L1480,292 L1620,244 L1620,440 L-20,440Z" fill="#3c4864" filter="url(#pcBig)"/>
      <path d="M-20,350 C150,296 300,330 420,318 C560,304 640,352 800,334 C960,316 1100,288 1260,330 C1380,360 1500,316 1620,326 L1620,440 L-20,440Z" fill="#4c5a70" filter="url(#pcBig)"/>`,
    fx: () => fireflies(16, 'ff'),
  },
  autumn: {
    sky: '#f4e3cb', sand: '#eee0c5', rake: ['#dbc9a9', '#fbf4e6'], grass: ['#a27a3c', '#bd9550'], hedge: ['#b2502f', '#d27c3f'],
    back: () => `<circle cx="1210" cy="175" r="104" fill="#eba46a" filter="url(#pcBig)"/><circle cx="1210" cy="175" r="76" fill="#f2c08c"/>` +
      driftingClouds([[140, 240, 42, 150, 40], [250, 200, 36, 120, 0]], '#fcf3e6') + birds(3, '#7a5a45', 130, 'aut'),
    hills: () => `<path d="M-20,330 C120,262 230,300 330,236 C450,170 560,280 700,270 C820,262 900,206 1020,226 C1160,250 1240,300 1360,250 C1460,212 1540,240 1620,232 L1620,440 L-20,440Z" fill="#dcc2a0" filter="url(#pcBig)"/>
      <path d="M-20,352 C150,300 300,334 420,322 C560,308 640,352 800,336 C960,320 1100,292 1260,332 C1380,360 1500,320 1620,328 L1620,440 L-20,440Z" fill="#c99a6e" filter="url(#pcBig)"/>`,
    fx: () => falling(22, 'leaves', LEAF, ['#c4552f', '#de8a3c', '#e9b34d', '#a8442a']),
  },
  sakura: {
    sky: '#f7e9e7', sand: '#efe5d4', rake: ['#ddcfb6', '#fbf6ec'], grass: ['#88a568', '#a2ba7e'], hedge: ['#e2a1b0', '#f0c3cc'],
    back: () => `<circle cx="1240" cy="170" r="108" fill="#f0bcbc" filter="url(#pcBig)"/><circle cx="1240" cy="170" r="78" fill="#f6d6d2"/>` +
      driftingClouds([[150, 260, 44, 150, 60], [90, 180, 32, 120, 10], [250, 220, 38, 180, 110]]),
    hills: () => `<path d="M-20,330 L110,256 L210,300 L330,200 L470,290 L560,244 L700,312 L820,222 L960,300 L1080,234 L1220,302 L1340,214 L1480,292 L1620,244 L1620,440 L-20,440Z" fill="#ddd6dc" filter="url(#pcBig)"/>
      <path d="M-20,350 C150,296 300,330 420,318 C560,304 640,352 800,334 C960,316 1100,288 1260,330 C1380,360 1500,316 1620,326 L1620,440 L-20,440Z" fill="#c9d0bf" filter="url(#pcBig)"/>`,
    fx: () => falling(30, 'petals', PETAL, ['#f2b6c3', '#f7cfd7', '#eaa0b1', '#fbe3e8']),
  },
  sea: {
    sky: '#e9f0ef', sand: '#f0e7d3', rake: ['#ddd0b5', '#fcf8ee'], grass: ['#8aa576', '#a5bc8f'], hedge: ['#7f9a6c', '#9bb487'],
    back: () => `<circle cx="1250" cy="160" r="92" fill="#f2d08e" filter="url(#pcBig)"/><circle cx="1250" cy="160" r="64" fill="#f7e2b6"/>` +
      driftingClouds([[130, 240, 40, 150, 30], [240, 200, 34, 120, 90]]) + birds(4, '#7e8a92', 150, 'gulls'),
    hills: () => {
      let waves = '';
      for (let i = 0; i < 6; i++) {
        const y = 300 + i * 15;
        waves += `<g class="fx-wave" style="--dur:${7 + i * 1.3}s;--del:-${i * 1.7}s"><path d="M-80,${y} Q-40,${y - 5} 0,${y} T80,${y} T160,${y} T240,${y} T320,${y} T400,${y} T480,${y} T560,${y} T640,${y} T720,${y} T800,${y} T880,${y} T960,${y} T1040,${y} T1120,${y} T1200,${y} T1280,${y} T1360,${y} T1440,${y} T1520,${y} T1600,${y} T1680,${y}" stroke="#e6f1f3" stroke-width="2" fill="none" opacity=".8"/></g>`;
      }
      return `<path d="M60,282 C120,240 200,236 260,282Z M1360,284 C1400,256 1460,252 1500,284Z" fill="#a9b8b7" filter="url(#pcBig)"/>
        <rect x="-20" y="280" width="1640" height="160" fill="#8fb6c3" filter="url(#pcBig)"/><rect x="-20" y="320" width="1640" height="120" fill="#a3c6d0"/>
        ${waves}
        <g class="fx-boat" style="--dur:120s;--del:-40s"><g transform="translate(0 292)"><path d="M-26,0 L26,0 L18,9 L-18,9Z" fill="#9a6b4a"/><path d="M0,-2 L0,-44 L22,-6Z" fill="#fbf7ef"/><path d="M-3,-4 L-3,-34 L-20,-6Z" fill="#efe6d3"/></g></g>
        <path d="M-20,372 C200,352 420,376 640,364 C860,352 1080,378 1300,362 C1440,352 1540,366 1620,360 L1620,440 L-20,440Z" fill="#e9dcc0" filter="url(#pcBig)"/>`;
    },
  },
};

export function sceneSVG(id = 'dawn', season = null, { fireworks: fw = false, event = null } = {}) {
  const s = SCENE[id] || SCENE.dawn;
  const sea = id === 'sea';
  const snow = season === 'winter';
  const bg = `<svg class="g-bg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <rect width="${W}" height="${H}" fill="${s.sky}"/>
    ${s.back()}${event === 'tsukimi' && id !== 'night' ? harvestMoon() : ''}${event === 'tanabata' ? milkyWay('tb' + id) : ''}${fw ? fireworks('ny' + id) : ''}${s.hills()}
    ${sea ? '' : hedgeS(372, 52, 34, s.hedge[0], 5, snow)}${hedgeS(sea ? 392 : 388, 66, 44, s.hedge[1], 3, snow)}
    <path d="M-20,404 C300,394 600,410 900,400 C1200,392 1400,404 1620,398 L1620,920 L-20,920Z" fill="${s.sand}" filter="url(#pcBig)"/>
    ${rakes(s.rake[0], s.rake[1])}
    ${hedgeS(872, 40, 26, s.grass[0], 4, snow)}${hedgeS(886, 46, 30, s.grass[1], 6, snow)}
  </svg>`;
  // seasonal particles: snow replaces the scene's own, spring and autumn only add where the scene has none
  let particles = s.fx ? s.fx() : '';
  if (snow) particles = falling(70, 'snow', 'M0,-3 A3,3 0 1,0 0.1,-3Z', ['#ffffff', '#f4f7f8', '#e9eef0']);
  else if (season === 'spring' && !s.fx) particles = butterflies(4, 'bf');
  else if (season === 'autumn' && !s.fx) particles = falling(14, 'aut', LEAF, ['#c4552f', '#de8a3c', '#e9b34d']);
  if (event === 'hanami' && !snow && id !== 'sakura') particles += falling(26, 'hanami', PETAL, ['#f2b6c3', '#f7cfd7', '#eaa0b1', '#fbe3e8']);
  const fx = particles ? `<svg class="g-fx" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${particles}</svg>` : '';
  return { bg, fx };
}

// small, static preview (used in the scene picker and on achievement medals)
export function sceneThumb(id) {
  const { bg, fx } = sceneSVG(id, null);
  return `<span class="scene-thumb">${bg}${fx}</span>`;
}
