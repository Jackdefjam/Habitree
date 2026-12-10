// Garden sounds, made on the fly with Web Audio (no audio files): wind in gusts, a wind chime when a
// gust comes through, a brook if the garden has water, the knock of the shishi-odoshi, birds by day
// in spring and summer, crickets on summer nights. Off by default; the choice is kept per device.

let ac = null, master = null, comp = null, verb = null, verbIn = null;
let pink = null, white = null;
let enabled = false, volume = 0.6;
let scene = { water: false, shishi: false, season: 'summer', night: false, rain: 0, storm: false, windy: false };
let parts = null;       // running loops
let timers = [];
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const supported = () => typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
export const isOn = () => enabled;

function noiseBuffer(kind) {
  const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') { d[i] = w * 0.5; continue; }
    // pink noise (Paul Kellet's refined filter)
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
  }
  return buf;
}

function setup() {
  const AC = window.AudioContext || window.webkitAudioContext;
  ac = new AC();
  comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 3;
  master = ac.createGain();
  master.gain.value = 0;
  master.connect(comp).connect(ac.destination);
  // a soft, airy room for chimes, birds and the knock
  verb = ac.createConvolver();
  const len = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = ir;
  verbIn = ac.createGain(); verbIn.gain.value = 0.35;
  verbIn.connect(verb).connect(master);
  pink = noiseBuffer('pink');
  white = noiseBuffer('white');
}

const loop = (buf) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0; s.start(0, Math.random() * 3.5); return s; };

// ---------- the parts ----------
function startWind() {
  const src = loop(pink), lp = ac.createBiquadFilter(), g = ac.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8;
  g.gain.value = 0.05;
  src.connect(lp).connect(g).connect(master);
  const winter = scene.season === 'winter';
  const gust = () => {
    const strong = Math.random() < (scene.windy ? 0.7 : 0.35), now = ac.currentTime;
    const level = strong ? rand(0.2, 0.3) : rand(0.06, 0.16), cut = strong ? rand(700, winter ? 1300 : 1000) : rand(300, 620);
    g.gain.setTargetAtTime(level, now, rand(1.2, 2.4));
    lp.frequency.setTargetAtTime(cut, now, rand(1.4, 2.6));
    const p = strong ? (winter ? 0.65 : 0.85) : 0.22;
    if (Math.random() < p) later(() => chimes(), rand(700, 1800));
    later(() => { if (!parts) return; g.gain.setTargetAtTime(rand(0.04, 0.08), ac.currentTime, 2.5); lp.frequency.setTargetAtTime(rand(260, 420), ac.currentTime, 3); }, rand(2500, 4500));
    later(gust, rand(5000, 11000));
  };
  later(gust, 1500);
  // the chime also rings now and then on its own
  const idle = () => { chimes(); later(idle, rand(22000, 40000)); };
  later(idle, rand(4000, 9000));
  return [src];
}

function chimes() {
  if (!parts) return;
  const notes = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];
  let t0 = ac.currentTime + 0.02;
  const n = 1 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) { chime(t0, pick(notes)); t0 += rand(0.14, 0.55); }
}
function chime(t0, f) {
  const out = ac.createGain();
  out.gain.value = rand(0.035, 0.06);
  out.connect(master); out.connect(verbIn);
  for (const [r, a, d] of [[1, 1, 3.6], [2.76, 0.42, 2.2], [5.4, 0.2, 1.3], [8.93, 0.08, 0.8]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f * r * rand(0.998, 1.002);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(a, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(out);
    o.start(t0); o.stop(t0 + d + 0.1);
  }
}

function startBrook() {
  const src = loop(white), bp = ac.createBiquadFilter(), bp2 = ac.createBiquadFilter(), g = ac.createGain();
  bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9;
  bp2.type = 'lowpass'; bp2.frequency.value = 3200;
  g.gain.value = 0.11;
  src.connect(bp).connect(bp2).connect(g).connect(master);
  // the water keeps changing its voice a little
  const ripple = () => { bp.frequency.setTargetAtTime(rand(900, 2400), ac.currentTime, 0.08); later(ripple, rand(70, 220)); };
  ripple();
  const bubble = () => {
    const t0 = ac.currentTime + 0.01, o = ac.createOscillator(), bg = ac.createGain(), f = rand(500, 1100);
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * rand(1.6, 2.4), t0 + 0.05);
    bg.gain.setValueAtTime(0, t0); bg.gain.linearRampToValueAtTime(rand(0.006, 0.016), t0 + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    o.connect(bg).connect(master); o.start(t0); o.stop(t0 + 0.1);
    later(bubble, rand(180, 1300));
  };
  later(bubble, 400);
  return [src];
}

function knock() {
  if (!parts) return;
  const t0 = ac.currentTime + 0.02;
  const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = white; bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 7;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
  n.connect(bp).connect(g); g.connect(master); g.connect(verbIn);
  n.start(t0); n.stop(t0 + 0.2);
  const o = ac.createOscillator(), og = ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(340, t0); o.frequency.exponentialRampToValueAtTime(190, t0 + 0.09);
  og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.32, t0 + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
  o.connect(og); og.connect(master); og.connect(verbIn);
  o.start(t0); o.stop(t0 + 0.2);
}

function bird() {
  if (!parts) return;
  let t0 = ac.currentTime + 0.02;
  const base = rand(2400, 3600), n = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5;
  for (let i = 0; i < n; i++) {
    const o = ac.createOscillator(), g = ac.createGain(), d = rand(0.05, 0.09);
    o.type = 'sine';
    o.frequency.setValueAtTime(base * (up ? 0.85 : 1.2), t0);
    o.frequency.exponentialRampToValueAtTime(base * (up ? 1.25 : 0.8), t0 + d);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(rand(0.012, 0.022), t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(master); g.connect(verbIn);
    o.start(t0); o.stop(t0 + d + 0.02);
    t0 += d + rand(0.04, 0.12);
  }
}

function startCrickets() {
  const o = ac.createOscillator(), am = ac.createGain(), g = ac.createGain(), lfo = ac.createOscillator(), lfoG = ac.createGain();
  o.type = 'sine'; o.frequency.value = 4400;
  lfo.type = 'square'; lfo.frequency.value = 28; lfoG.gain.value = 0.5;
  am.gain.value = 0.5; lfo.connect(lfoG).connect(am.gain);
  g.gain.value = 0;
  o.connect(am).connect(g).connect(master);
  o.start(); lfo.start();
  const chirp = () => {
    const t0 = ac.currentTime + 0.01, len = rand(0.18, 0.4);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.008, t0 + 0.03); g.gain.setValueAtTime(0.008, t0 + len); g.gain.linearRampToValueAtTime(0, t0 + len + 0.04);
    later(chirp, rand(500, 1100));
  };
  later(chirp, 800);
  return [o, lfo];
}

// real rain: a soft hiss of many drops, now and then a single one close by – level 1 (drizzle) to 3 (downpour)
function startRain(level) {
  const src = loop(pink), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
  hp.type = 'highpass'; hp.frequency.value = 500;
  lp.type = 'lowpass'; lp.frequency.value = 5200 + level * 900;
  g.gain.value = [0, 0.05, 0.09, 0.14][level];
  src.connect(hp).connect(lp).connect(g).connect(master);
  const drop = () => {
    const t0 = ac.currentTime + 0.01, o = ac.createOscillator(), dg = ac.createGain(), f0 = rand(1800, 4200);
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t0 + 0.03);
    dg.gain.setValueAtTime(0, t0); dg.gain.linearRampToValueAtTime(rand(0.004, 0.012), t0 + 0.004); dg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
    o.connect(dg).connect(verbIn || master); o.start(t0); o.stop(t0 + 0.07);
    later(drop, rand(60, 420) / level);
  };
  later(drop, 300);
  return [src];
}
// far-off thunder in a thunderstorm: a low, rolling rumble
function thunder() {
  const t0 = ac.currentTime + 0.05, src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = pink;
  lp.type = 'lowpass'; lp.frequency.value = 140;
  const len = rand(3.5, 6);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(rand(0.25, 0.45), t0 + rand(0.3, 0.8));
  g.gain.setTargetAtTime(0.12, t0 + 1.2, 0.6);
  g.gain.linearRampToValueAtTime(0, t0 + len);
  src.connect(lp).connect(g).connect(master);
  src.start(t0, Math.random() * 2); src.stop(t0 + len + 0.1);
}

// ---------- start / stop ----------
function startAll() {
  if (parts) return;
  parts = [];
  parts.push(...startWind());
  if (scene.water) parts.push(...startBrook());
  if (scene.rain) parts.push(...startRain(scene.rain));
  if (scene.storm) { const th = () => { thunder(); later(th, rand(14000, 32000)); }; later(th, rand(4000, 9000)); }
  if (scene.shishi) { const k = () => { knock(); later(k, rand(32000, 52000)); }; later(k, rand(6000, 14000)); }
  const day = !scene.night && (() => { const h = new Date().getHours(); return h >= 6 && h < 20; })();
  if (day && !scene.rain && (scene.season === 'spring' || scene.season === 'summer')) { const b = () => { bird(); later(b, rand(7000, 22000)); }; later(b, rand(2500, 6000)); }
  const warmNight = !scene.rain && (scene.season === 'summer' || scene.season === 'autumn') && (scene.night || (() => { const h = new Date().getHours(); return h >= 21 || h < 5; })());
  if (warmNight) parts.push(...startCrickets());
  master.gain.cancelScheduledValues(ac.currentTime);
  master.gain.setTargetAtTime(volume * 1.3, ac.currentTime, 0.8);
}
function stopAll(fade = 0.4) {
  timers.forEach(clearTimeout); timers = [];
  if (!parts) return;
  const old = parts; parts = null;
  if (ac) {
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(0, ac.currentTime, fade / 3);
    setTimeout(() => old.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }), fade * 1000 + 100);
  }
}

// must be called from a user gesture the first time (browsers block sound until then)
export async function setEnabled(on) {
  enabled = !!on;
  if (!supported()) return false;
  if (!enabled) { stopAll(); if (ac) setTimeout(() => { if (!enabled && ac.state === 'running') ac.suspend(); }, 700); return true; }
  if (!ac) setup();
  try { await ac.resume(); } catch { /* no gesture yet: the next tap starts it */ }
  if (ac.state !== 'running') return false;
  startAll();
  return true;
}
export function setVolume(v) {
  volume = Math.max(0, Math.min(1, Number(v)));
  if (ac && parts) master.gain.setTargetAtTime(volume * 1.3, ac.currentTime, 0.15);
}
// what is in the garden decides what you hear
export function setScene(next) {
  const changed = ['water', 'shishi', 'season', 'night', 'rain', 'storm', 'windy'].some((k) => next[k] !== undefined && next[k] !== scene[k]);
  scene = { ...scene, ...next };
  if (changed && parts) { stopAll(0.2); setTimeout(() => { if (enabled && !parts) startAll(); }, 350); }
}
// quiet while the tab is in the background
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ac || !enabled) return;
    if (document.hidden) { stopAll(0.2); setTimeout(() => { if (document.hidden) ac.suspend(); }, 300); }
    else ac.resume().then(() => { if (enabled) startAll(); });
  });
}

// for checks: the mixed output as a stream (e.g. to record a sample)
export function streamOut() {
  if (!ac) return null;
  const d = ac.createMediaStreamDestination();
  comp.connect(d);
  return d.stream;
}
