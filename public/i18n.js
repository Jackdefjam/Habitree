// Tiny i18n, shared by the browser and the server.
// The English text is the key; translations live in lang/<code>.js and fall back to English.
//   t('Plant a new tree')            → 'Einen neuen Baum pflanzen'
//   t('{n} placed', { n: 3 })        → '3 platziert'
//   tn(n, '{n} tree', '{n} trees')   → singular / plural
// A key may carry a context after '|' ('d|unit'); English shows the part before it.

import de from './lang/de.js';

export const LANGS = { en: 'English', de: 'Deutsch' };
const DICTS = { de };
let cur = 'en';
const missing = new Set();

// 'auto' (or nothing) follows the accepted languages, e.g. navigator.languages or Accept-Language
export function pickLang(pref, accepted = []) {
  if (pref && pref !== 'auto' && (pref === 'en' || DICTS[pref])) return pref;
  for (const l of accepted || []) {
    const c = String(l || '').trim().toLowerCase().slice(0, 2);
    if (c === 'en' || DICTS[c]) return c;
  }
  return 'en';
}
export const acceptLang = (header) => String(header || '').split(',').map((p) => p.split(';')[0]);

export function setLang(l) {
  cur = l === 'en' || DICTS[l] ? l : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = cur;
}
export const getLang = () => cur;
export const locale = (l = cur) => (l === 'de' ? 'de-DE' : undefined);
export const has = (key, l = cur) => l === 'en' || !!(DICTS[l] && DICTS[l][key] !== undefined);

export function tl(l, key, vars) {
  const d = DICTS[l];
  let s = d ? d[key] : undefined;
  if (s === undefined) {
    if (d && !missing.has(key)) {
      missing.add(key);
      if (typeof window !== 'undefined' && window.HABITREE_I18N_DEBUG) console.warn('[i18n] missing:', JSON.stringify(key));
    }
    const bar = key.indexOf('|');
    s = bar > 0 ? key.slice(0, bar) : key;
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
}
export const t = (key, vars) => tl(cur, key, vars);
export const tn = (n, one, other, vars) => t(n === 1 ? one : other, { n, ...vars });
// English flows better with "without “eating sweets”"; German nouns keep their capital letters
export const lc = (s, l = cur) => (l === 'en' ? String(s).toLowerCase() : String(s));

// ---------- numbers and durations ----------
export const nf = (v, digits = 1, l = cur) => new Intl.NumberFormat(locale(l) || 'en', { maximumFractionDigits: digits }).format(v);
export const U = (k, l = cur) => tl(l, k + '|unit'); // y mo d h m s
// 3d 4h · 4h 12m · 12m  (German: 3T 4h …)
export function durShort(ms, l = cur) {
  const m = Math.floor(Math.max(0, ms) / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return `${d}${U('d', l)} ${h % 24}${U('h', l)}`;
  if (h >= 1) return `${h}${U('h', l)} ${m % 60}${U('m', l)}`;
  return `${m}${U('m', l)}`;
}

// ---------- static page text ----------
// Translates every text node and the placeholder / title / aria-label attributes below root.
// Elements (and their children) marked data-no-t are left alone.
const ATTRS = ['placeholder', 'title', 'aria-label'];
export function translateDom(root = document.body) {
  if (cur === 'en' || !root) return;
  const skip = (el) => !el || el.closest('script,style,svg,textarea,[data-no-t]');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (skip(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const raw = n.nodeValue, key = raw.trim();
    if (!key || !/[A-Za-z]/.test(key)) continue;
    const tr = t(key);
    if (tr !== key) n.nodeValue = raw.replace(key, tr);
  }
  root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(',')).forEach((el) => {
    if (el.closest('[data-no-t]')) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v && /[A-Za-z]/.test(v)) el.setAttribute(a, t(v.trim()));
    }
  });
}

// the browser picks its language before any other module renders anything
if (typeof window !== 'undefined') {
  let pref = null;
  try { pref = JSON.parse(localStorage.getItem('bonsai.lang')); } catch { /* private mode */ }
  setLang(pickLang(pref, navigator.languages || [navigator.language]));
  window.HABITREE_I18N_DEBUG ??= /[?&]i18n-debug\b/.test(location.search);
}
