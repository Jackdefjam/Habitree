// The sky over the garden: when the sun rises and sets where you live, how far the night has come,
// the phase of the moon, and what the real weather (from Open-Meteo, fetched by the server) means for
// the garden. No network here – only arithmetic.

const RAD = Math.PI / 180;
const MIN = 60e3;

// sunrise and sunset for the local calendar day of `date` (the classic sunrise equation, accurate to a
// minute or two). Returns timestamps, or { polar: 'day' | 'night' } close to the poles.
export function sunTimes(date, lat, lon) {
  const noon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const n = Math.round(noon / 86400000 + 2440587.5 - 2451545.0 + 0.0008);
  const J = n - lon / 360;
  const M = (357.5291 + 0.98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const L = (M + C + 180 + 102.9372) % 360;
  const transit = 2451545.0 + J + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * L * RAD);
  const decl = Math.asin(Math.sin(L * RAD) * Math.sin(23.44 * RAD));
  const cosH = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl));
  if (cosH > 1) return { polar: 'night' };
  if (cosH < -1) return { polar: 'day' };
  const H = Math.acos(cosH) / RAD;
  const ts = (jd) => (jd - 2440587.5) * 86400000;
  return { rise: ts(transit - H / 360), set: ts(transit + H / 360) };
}

// without a place: latitude 50° and the longitude of the time zone (from its offset in winter)
export function fallbackPlace(now = Date.now()) {
  const jan = new Date(new Date(now).getFullYear(), 0, 1);
  return { lat: 50, lon: Math.max(-180, Math.min(180, (-jan.getTimezoneOffset() / 60) * 15)) };
}

// 0 = new moon, 0.5 = full moon
export function moonPhase(now = Date.now()) {
  const ref = Date.UTC(2000, 0, 6, 18, 14), syn = 29.530588853 * 86400000;
  return (((now - ref) / syn) % 1 + 1) % 1;
}

// how much night and how much glow of sunrise or sunset there is right now – both 0…1, in steps of 0.1
export function lightAt(now, place) {
  const p = place && isFinite(place.lat) && isFinite(place.lon) ? place : fallbackPlace(now);
  const st = sunTimes(new Date(now), p.lat, p.lon);
  const q = (v) => Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
  if (st.polar) return { night: st.polar === 'night' ? 1 : 0, warm: 0, morning: false };
  // minutes the sun has been up (positive by day) – measured from the nearer of sunrise and sunset
  const sinceRise = (now - st.rise) / MIN, toSet = (st.set - now) / MIN;
  const morning = Math.abs(sinceRise) < Math.abs(toSet);
  const u = morning ? sinceRise : toSet;
  return {
    night: q((-u - 10) / 45),                    // full night ~55 minutes after sunset / before sunrise
    warm: q(1 - Math.abs(u - (morning ? 15 : 10)) / 70), // the glow peaks just after sunrise / before sunset
    morning, rise: st.rise, set: st.set,
  };
}

// what the weather code from Open-Meteo means for the garden
export function weatherOf(w) {
  if (!w || !isFinite(w.code)) return null;
  const c = Number(w.code);
  const kind = c >= 95 ? 'storm'
    : c === 45 || c === 48 ? 'fog'
    : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow'
    : c === 65 || c === 82 || c === 67 ? 'heavy'
    : (c >= 61 && c <= 66) || c === 80 || c === 81 ? 'rain'
    : c >= 51 && c <= 57 ? 'drizzle'
    : c === 3 ? 'overcast'
    : c === 1 || c === 2 ? 'clouds' : 'clear';
  const wind = Math.max(Number(w.wind) || 0, (Number(w.gust) || 0) * 0.7);
  return {
    kind, code: c, wind,
    cloud: isFinite(w.cloud) ? Number(w.cloud) : { clear: 5, clouds: 45, overcast: 95 }[kind] ?? 90,
    heavySnow: c === 75 || c === 86,
    windy: wind >= 30,
    wet: ['drizzle', 'rain', 'heavy', 'storm'].includes(kind),
    grey: ['overcast', 'fog', 'drizzle', 'rain', 'heavy', 'storm', 'snow'].includes(kind),
  };
}

// a short name for the weather (English key, translated by the caller)
export function weatherLabel(code) {
  const c = Number(code);
  if (c === 0) return 'Clear sky';
  if (c === 1) return 'Mostly clear';
  if (c === 2) return 'Partly cloudy';
  if (c === 3) return 'Overcast';
  if (c === 45 || c === 48) return 'Fog';
  if (c === 56 || c === 57) return 'Freezing drizzle';
  if (c >= 51 && c <= 55) return 'Drizzle';
  if (c === 66 || c === 67) return 'Freezing rain';
  if (c === 61 || c === 63) return 'Rain';
  if (c === 65) return 'Heavy rain';
  if (c === 71 || c === 73) return 'Snow';
  if (c === 75) return 'Heavy snow';
  if (c === 77) return 'Snow grains';
  if (c === 80 || c === 81) return 'Rain showers';
  if (c === 82) return 'Heavy showers';
  if (c === 85 || c === 86) return 'Snow showers';
  if (c >= 95) return c === 95 ? 'Thunderstorm' : 'Thunderstorm with hail';
  return 'Weather';
}
