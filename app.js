/* =====================================================================
   Weather app — real data from Open-Meteo, map from Leaflet/OSM
   ===================================================================== */
const $ = (id) => document.getElementById(id);

/* ---------------- storage helpers ---------------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full / blocked */ } }
};

/* ---------------- state ---------------- */
const DEFAULT_PLACE = { name: 'Cebu City', sub: 'Philippines', lat: 10.3157, lng: 123.8854 };
const state = {
  place: LS.get('wx_place', DEFAULT_PLACE),
  saved: LS.get('wx_saved', [DEFAULT_PLACE]),
  units: LS.get('wx_units', { temp: 'C', wind: 'kmh' }),
  alertsOn: LS.get('wx_alerts', true),
  data: null, aq: null, offline: false, updated: null, failed: false,
  selHour: 0, selDay: 0, chartIdx: 12, fcMode: 'day',
  nearby: null
};
const pkey = (p) => p.lat.toFixed(2) + ',' + p.lng.toFixed(2);
const cacheKey = (p) => 'wx_cache_' + pkey(p);

/* ---------------- formatting ---------------- */
const tNum = (c) => state.units.temp === 'F' ? Math.round(c * 9 / 5 + 32) : Math.round(c);
const tUnit = () => '°' + state.units.temp;
const tStr = (c) => tNum(c) + '°';
const wStr = (kmh) => state.units.wind === 'mph'
  ? (Math.round(kmh * 0.621371 * 10) / 10) + 'mph'
  : (Math.round(kmh * 10) / 10) + 'km/h';

/* API times are local to the place ("2026-12-09T20:00"); parse as UTC parts so
   the browser's own time zone never shifts them. */
const P = (s) => {
  const [d, t = '00:00'] = s.split('T');
  const [y, m, dd] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, dd, h, mi));
};
const fmtDate = (s, opts) => P(s).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, opts));
const hhmm = (s) => s.slice(11, 16);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/* "9 December" / "9 Dec" (day first, like the original design) */
const fmtDM = (s, short) => {
  const d = P(s), m = MONTHS[d.getUTCMonth()];
  return d.getUTCDate() + ' ' + (short ? m.slice(0, 3) : m);
};
const dayLabel = (s, todayStr) => {
  const diff = Math.round((P(s.slice(0, 10)) - P(todayStr.slice(0, 10))) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return fmtDate(s, { weekday: 'long' });
};

/* ---------------- weather code helpers (WMO) ---------------- */
const WMO_TEXT = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Foggy', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rainy', 65: 'Heavy rain',
  66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snowy', 75: 'Heavy snow',
  77: 'Snow grains', 80: 'Light showers', 81: 'Rain showers', 82: 'Violent showers',
  85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm, hail', 99: 'Thunderstorm, hail'
};
const wxText = (c) => WMO_TEXT[c] || 'Unknown';
function wxEmoji(c, isDay) {
  const day = isDay !== 0;
  if (c === 0) return day ? '☀️' : '🌙';
  if (c === 1) return day ? '🌤️' : '🌙';
  if (c === 2) return day ? '⛅' : '☁️';
  if (c === 3) return '☁️';
  if (c <= 48) return '🌫️';
  if (c <= 57) return '🌦️';
  if (c <= 67) return '🌧️';
  if (c <= 77) return '❄️';
  if (c <= 82) return day ? '🌦️' : '🌧️';
  if (c <= 86) return '🌨️';
  return '⛈️';
}
function wxTheme(c, isDay) {
  if (c >= 95) return 'storm';
  if (c >= 71 && c <= 77 || c === 85 || c === 86) return 'snow';
  if (c >= 51 && c <= 67 || c >= 80 && c <= 82) return 'rain';
  if (c === 45 || c === 48) return 'fog';
  if (c === 3 || c === 2) return 'cloudy';
  return isDay === 0 ? 'clear-night' : 'clear-day';
}
const uvLabel = (u) => u < 3 ? 'Low' : u < 6 ? 'Moderate' : u < 8 ? 'High' : u < 11 ? 'Very high' : 'Extreme';
const aqiLabel = (a) => a <= 50 ? 'Good' : a <= 100 ? 'Moderate' : a <= 150 ? 'Unhealthy for sensitive' : a <= 200 ? 'Unhealthy' : a <= 300 ? 'Very unhealthy' : 'Hazardous';

/* ---------------- toast ---------------- */
let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* =====================================================================
   Standalone / install
   ===================================================================== */
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.navigator.standalone === true;
if (isStandalone()) document.documentElement.classList.add('standalone');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

let deferredPrompt = null;
const installBtn = $('install-btn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isStandalone()) installBtn.classList.add('show');
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.remove('show');
});
window.addEventListener('appinstalled', () => installBtn.classList.remove('show'));
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (isIOS && !isStandalone() && !sessionStorage.getItem('iosTipClosed')) $('ios-tip').classList.add('show');
$('ios-tip-x').addEventListener('click', () => {
  $('ios-tip').classList.remove('show');
  try { sessionStorage.setItem('iosTipClosed', '1'); } catch (e) {}
});

/* =====================================================================
   Data layer
   ===================================================================== */
const FC_URL = 'https://api.open-meteo.com/v1/forecast';
async function fetchWeather(p) {
  const url = FC_URL + '?latitude=' + p.lat + '&longitude=' + p.lng +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day,precipitation' +
    '&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
    '&forecast_days=16&timezone=auto';
  const aqUrl = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + p.lat + '&longitude=' + p.lng +
    '&current=us_aqi,pm2_5&timezone=auto';
  const [w, aq] = await Promise.all([
    fetch(url).then((r) => { if (!r.ok) throw new Error('forecast ' + r.status); return r.json(); }),
    fetch(aqUrl).then((r) => r.ok ? r.json() : null).catch(() => null)
  ]);
  if (!w || !w.current || !w.hourly) throw new Error('bad data');
  return { w, aq };
}

async function loadCurrent() {
  const p = state.place;
  setStatus('Updating...');
  try {
    const r = await fetchWeather(p);
    if (p !== state.place) return; // user switched place meanwhile
    state.data = r.w; state.aq = r.aq; state.offline = false; state.failed = false; state.updated = Date.now();
    LS.set(cacheKey(p), { w: r.w, aq: r.aq, t: state.updated });
  } catch (e) {
    const c = LS.get(cacheKey(p), null);
    if (c) {
      state.data = c.w; state.aq = c.aq; state.updated = c.t; state.offline = true; state.failed = false;
    } else {
      state.data = null; state.failed = true;
    }
  }
  renderAll();
}

/* load cached copy instantly, then refresh in background */
function primeFromCache() {
  const c = LS.get(cacheKey(state.place), null);
  if (c) { state.data = c.w; state.aq = c.aq; state.updated = c.t; state.offline = !navigator.onLine; }
}

/* ---------------- places ---------------- */
function setPlace(p, opts) {
  opts = opts || {};
  state.place = { name: p.name, sub: p.sub || '', lat: +p.lat, lng: +p.lng };
  LS.set('wx_place', state.place);
  if (opts.save !== false) {
    // same town (within ~8 km) replaces its older entry instead of duplicating it
    state.saved = state.saved.filter((s) => distKm(s.lat, s.lng, state.place.lat, state.place.lng) > 8);
    state.saved.unshift(state.place);
    state.saved = state.saved.slice(0, 12);
    LS.set('wx_saved', state.saved);
  }
  state.selHour = 0; state.selDay = 0; state.chartIdx = 12; state.nearby = null;
  state.data = null;
  primeFromCache();
  renderAll();
  loadCurrent();
  loadNearby();
  if (mapReady) { selectPlace(state.place.lat, state.place.lng, state.place.name, true); }
}

async function reverseName(lat, lng) {
  try {
    const j = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=' + lat + '&lon=' + lng)
      .then((r) => r.json());
    const a = j.address || {};
    return {
      name: a.city || a.town || a.village || a.municipality || a.county || a.state || 'My location',
      sub: a.country || ''
    };
  } catch (e) { return { name: 'My location', sub: '' }; }
}

function useMyLocation(thenHome) {
  if (!navigator.geolocation) { toast('Location is not supported on this device'); return; }
  toast('Finding your location...');
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    const n = await reverseName(lat, lng);
    setPlace({ name: n.name, sub: n.sub, lat, lng });
    closeSheet();
    if (thenHome) show('home');
  }, () => toast('Location permission denied. You can still search for a city.'),
  { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
}

/* ---------------- nearby ---------------- */
function distKm(a, b, c, d) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (c - a) * rad, dLng = (d - b) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
async function loadNearby() {
  const p = state.place;
  try {
    const q = '[out:json][timeout:10];node(around:45000,' + p.lat + ',' + p.lng + ')["place"~"^(city|town)$"]["name"];out 25;';
    const j = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q)).then((r) => r.json());
    const seen = new Set([p.name.toLowerCase()]);
    const list = (j.elements || [])
      .map((e) => ({ name: e.tags.name, lat: e.lat, lng: e.lon, d: distKm(p.lat, p.lng, e.lat, e.lon) }))
      .filter((e) => e.d > 2)
      .sort((a, b) => a.d - b.d)
      .filter((e) => { const k = e.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 3);
    if (p !== state.place) return;
    state.nearby = await withCurrentWeather(list, p.sub);
  } catch (e) {
    state.nearby = [];
  }
  renderNearby();
}

/* one request for many places: Open-Meteo accepts comma-separated coordinates */
async function withCurrentWeather(list, sub) {
  if (!list.length) return [];
  const url = FC_URL + '?latitude=' + list.map((l) => l.lat).join(',') + '&longitude=' + list.map((l) => l.lng).join(',') +
    '&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto';
  const j = await fetch(url).then((r) => r.json());
  const arr = Array.isArray(j) ? j : [j];
  return list.map((l, i) => Object.assign({ sub: sub || '' }, l, { cur: arr[i] && arr[i].current }));
}

/* =====================================================================
   Navigation
   ===================================================================== */
const screens = { home: 'screen-home', forecast: 'screen-forecast', hourly: 'screen-hourly', map: 'screen-map' };
let current = 'home';

function show(name) {
  current = name;
  document.querySelectorAll('.screen').forEach((s) => { s.classList.remove('active'); s.style.display = 'none'; });
  const el = $(screens[name]);
  el.style.display = name === 'map' ? 'flex' : 'block';
  requestAnimationFrame(() => el.classList.add('active'));
  el.scrollTop = 0;

  const navKey = name === 'forecast' ? 'home' : name;
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.nav === navKey));

  if (name === 'map') initMap();
  if (name === 'forecast') renderForecast();
  if (name === 'hourly') renderHourlyList();
}

document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => {
  const n = b.dataset.nav;
  if (n === 'locate') useMyLocation(true);
  else show(n);
}));
$('btn-forecast').addEventListener('click', () => show('forecast'));
$('btn-back').addEventListener('click', () => show('home'));
$('map-back').addEventListener('click', () => show('home'));
$('hr-back').addEventListener('click', () => show('home'));
['btn-places', 'btn-places2', 'hr-places'].forEach((id) => $(id).addEventListener('click', openSheet));
['status', 'hr-status'].forEach((id) => $(id).addEventListener('click', () => loadCurrent()));

/* =====================================================================
   Rendering: Home
   ===================================================================== */
function setStatus(html) {
  $('status').innerHTML = html || '';
  $('hr-status').innerHTML = html || '';
}
function renderStatus() {
  if (state.failed) { setStatus('<span class="pill err">Can\'t load weather · tap to retry</span>'); return; }
  if (!state.updated) { setStatus(''); return; }
  const t = new Date(state.updated).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (state.offline) setStatus('<span class="pill">Offline · showing data from ' + t + '</span>');
  else setStatus('Updated ' + t + ' · tap to refresh');
}

function nowIdx() {
  const d = state.data;
  const key = d.current.time.slice(0, 13);
  const i = d.hourly.time.findIndex((t) => t.startsWith(key));
  return i < 0 ? 0 : i;
}

function renderAll() {
  renderHome();
  if (current === 'forecast') renderForecast();
  if (current === 'hourly') renderHourlyList();
  renderSheetLists();
}

function renderHome() {
  const country = (state.place.sub || '').split(',').pop().trim();
  $('home-title').textContent = state.place.name + (country && country !== state.place.name && country.length < 16 ? ', ' + country : '');
  renderStatus();
  const d = state.data;
  if (!d) {
    $('h-cond').textContent = state.failed ? 'No data yet' : 'Loading...';
    $('h-temp').innerHTML = '--<sup>' + tUnit() + '</sup>';
    return;
  }
  const H = d.hourly, i0 = nowIdx(), i = Math.min(i0 + state.selHour, H.time.length - 1);
  const isNow = state.selHour === 0, c = d.current;

  const code = isNow ? c.weather_code : H.weather_code[i];
  const isDay = isNow ? c.is_day : H.is_day[i];
  const temp = isNow ? c.temperature_2m : H.temperature_2m[i];
  const wind = isNow ? c.wind_speed_10m : H.wind_speed_10m[i];
  const hum = isNow ? c.relative_humidity_2m : H.relative_humidity_2m[i];
  const feels = isNow ? c.apparent_temperature : H.apparent_temperature[i];
  const rain = H.precipitation_probability[i];

  $('hero').className = 'hero t-' + wxTheme(code, isDay);
  $('h-emoji').textContent = wxEmoji(code, isDay);
  $('h-temp').innerHTML = tNum(temp) + '<sup>' + tUnit() + '</sup>';
  $('h-cond').textContent = wxText(code);
  const stamp = isNow ? c.time : H.time[i];
  $('h-date').textContent = (dayLabel(stamp, c.time) === 'Today' || dayLabel(stamp, c.time) === 'Tomorrow'
    ? dayLabel(stamp, c.time) : fmtDate(stamp, { weekday: 'short' })) + ', ' +
    fmtDM(stamp) + (isNow ? '' : ' · ' + hhmm(H.time[i]));

  $('s-wind').textContent = wStr(wind);
  $('s-rain').textContent = rain != null ? rain + '%' : '--';
  $('s-hum').textContent = Math.round(hum) + '%';

  // hourly strip: now + next 11 hours
  let html = '';
  for (let k = 0; k < 12 && i0 + k < H.time.length; k++) {
    const j = i0 + k;
    const hc = k === 0 ? c.weather_code : H.weather_code[j];
    const hd = k === 0 ? c.is_day : H.is_day[j];
    const ht = k === 0 ? c.temperature_2m : H.temperature_2m[j];
    const pp = H.precipitation_probability[j];
    html += '<button class="hcard' + (k === state.selHour ? ' sel' : '') + '" data-k="' + k + '">' +
      '<div class="t">' + (k === 0 ? 'Now' : hhmm(H.time[j])) + '</div>' +
      '<div class="d">' + tStr(ht) + '</div>' +
      '<div class="e">' + wxEmoji(hc, hd) + '</div>' +
      '<div class="p">' + (pp >= 20 ? '💧' + pp + '%' : '') + '</div></button>';
  }
  $('hourly').innerHTML = html;

  // details
  const uv = H.uv_index[i] || 0;
  const aqi = state.aq && state.aq.current ? state.aq.current.us_aqi : null;
  const cells = [
    ['🌡️', 'Feels like', tStr(feels), wxText(code)],
    ['☀️', 'UV index', String(Math.round(uv)), uvLabel(uv)],
    ['🍃', 'Air quality', aqi != null ? String(Math.round(aqi)) : '--', aqi != null ? aqiLabel(aqi) : 'Unavailable'],
    ['🌧️', 'Rain today', (d.daily.precipitation_sum[0] || 0).toFixed(1) + ' mm', 'Chance ' + (d.daily.precipitation_probability_max[0] || 0) + '%'],
    ['🌅', 'Sunrise', hhmm(d.daily.sunrise[0]), 'Local time'],
    ['🌇', 'Sunset', hhmm(d.daily.sunset[0]), 'Local time']
  ];
  $('details').innerHTML = cells.map((x) =>
    '<div class="dcell"><div class="dl"><span>' + x[0] + '</span>' + x[1] + '</div><div class="dv">' + x[2] +
    '</div><div class="ds">' + x[3] + '</div></div>').join('');

  renderAlerts();
}

$('hourly').addEventListener('click', (e) => {
  const b = e.target.closest('.hcard');
  if (!b) return;
  state.selHour = +b.dataset.k;
  renderHome();
});
$('h-temp').addEventListener('click', () => {
  state.units.temp = state.units.temp === 'C' ? 'F' : 'C';
  LS.set('wx_units', state.units);
  renderAll(); syncSettings();
});

/* ---------------- advisories (generated from forecast) ---------------- */
function computeAlerts() {
  if (!state.alertsOn || !state.data) return [];
  const H = state.data.hourly, i0 = nowIdx(), end = Math.min(i0 + 24, H.time.length);
  const first = (fn) => { for (let i = i0; i < end; i++) if (fn(i)) return i; return -1; };
  const out = [];
  const st = first((i) => H.weather_code[i] >= 95);
  if (st >= 0) out.push({ lvl: 'severe', icon: '⛈️', title: 'Thunderstorm possible',
    text: 'Around ' + hhmm(H.time[st]) + '. Stay indoors, avoid open areas and unplug sensitive electronics.' });
  const hr = first((i) => [65, 67, 82].includes(H.weather_code[i]) || H.precipitation[i] >= 7.5);
  if (hr >= 0) out.push({ lvl: 'warn', icon: '🌧️', title: 'Heavy rain expected',
    text: 'Around ' + hhmm(H.time[hr]) + '. Watch for flooding in low-lying areas and allow extra travel time.' });
  const wd = first((i) => H.wind_gusts_10m[i] >= 60);
  if (wd >= 0) out.push({ lvl: 'warn', icon: '🌬️', title: 'Strong wind gusts',
    text: 'Gusts up to ' + wStr(Math.max.apply(null, H.wind_gusts_10m.slice(i0, end))) + '. Secure loose objects outdoors.' });
  const ht = first((i) => H.apparent_temperature[i] >= 38);
  if (ht >= 0) out.push({ lvl: 'warn', icon: '🥵', title: 'Very hot conditions',
    text: 'Feels like ' + tStr(Math.max.apply(null, H.apparent_temperature.slice(i0, end))) + '. Drink water and limit midday sun.' });
  const uvI = first((i) => H.uv_index[i] >= 8);
  if (uvI >= 0) out.push({ lvl: 'info', icon: '🧴', title: 'Very high UV',
    text: 'UV peaks near ' + hhmm(H.time[uvI]) + '. Use sunscreen, a hat, and seek shade.' });
  const aqi = state.aq && state.aq.current ? state.aq.current.us_aqi : null;
  if (aqi != null && aqi > 100) out.push({ lvl: aqi > 150 ? 'warn' : 'info', icon: '😷', title: 'Air quality: ' + aqiLabel(aqi),
    text: 'US AQI is ' + Math.round(aqi) + '. Sensitive groups should limit outdoor activity.' });
  return out;
}
let alertsExpanded = false;
function renderAlerts() {
  const all = computeAlerts();
  const list = alertsExpanded ? all : all.slice(0, 2);
  $('alerts').innerHTML = list.map((a) =>
    '<div class="alert sev-' + a.lvl + '"><div class="ai">' + a.icon + '</div><div><b>' + a.title + '</b><p>' + a.text + '</p></div></div>').join('') +
    (all.length > 2 ? '<button class="alerts-more" id="alerts-more">' + (alertsExpanded ? 'Show less' : 'Show ' + (all.length - 2) + ' more advisories') + '</button>' : '') +
    (all.length ? '<div class="alerts-note">Generated from forecast data. Not an official warning, so check your local weather agency.</div>' : '');
}
$('alerts').addEventListener('click', (e) => {
  if (e.target.closest('#alerts-more')) { alertsExpanded = !alertsExpanded; renderAlerts(); }
});

/* =====================================================================
   Rendering: Forecast
   ===================================================================== */
function smoothPath(pts) {
  let d = 'M' + pts[0][0] + ',' + pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6) + ',' + (p1[1] + (p2[1] - p0[1]) / 6) + ' ' +
         (p2[0] - (p3[0] - p1[0]) / 6) + ',' + (p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2[0] + ',' + p2[1];
  }
  return d;
}

function renderForecast() {
  const d = state.data;
  $('fc-sub').textContent = state.place.name;
  document.querySelectorAll('#fc-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.fcMode));
  $('fc-day').style.display = state.fcMode === 'day' ? 'block' : 'none';
  $('fc-month').style.display = state.fcMode === 'month' ? 'block' : 'none';
  renderNearby();
  renderSavedList();
  if (!d) return;
  if (state.fcMode === 'day') renderDayView(); else renderMonthView();
}

function renderDayView() {
  const d = state.data, D = d.daily, H = d.hourly;
  // day tabs (7 days)
  $('fc-days').innerHTML = D.time.slice(0, 7).map((t, i) =>
    '<button class="day' + (i === state.selDay ? ' sel' : '') + '" data-i="' + i + '"><div class="n">' +
    (i === 0 ? 'Today' : fmtDate(t, { weekday: 'short' })) + '</div><div class="d">' + tStr(D.temperature_2m_max[i]) +
    '</div><div class="e">' + wxEmoji(D.weather_code[i], 1) + '</div></button>').join('');

  // chart for selected day
  const base = state.selDay * 24;
  const temps = [];
  for (let h = 0; h < 24; h++) temps.push(H.temperature_2m[base + h]);
  const mn = Math.min.apply(null, temps), mx = Math.max.apply(null, temps), span = mx - mn || 1;
  const pts = temps.map((t, h) => [h / 23 * 400, 28 + (1 - (t - mn) / span) * 130]);
  const line = smoothPath(pts);
  $('chart-svg').innerHTML =
    '<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + line + ' L400,190 L0,190 Z" fill="url(#cg)"/>' +
    '<path d="' + line + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
  window._chartPts = pts; window._chartTemps = temps;
  if (state.selDay === 0 && state.chartIdx === 12 && !state._chartTouched) state.chartIdx = Math.min(23, parseInt(d.current.time.slice(11, 13), 10));
  placeCursor();

  // wind row at 00, 06, 12, 18 + 23
  const wh = [0, 6, 12, 18];
  $('fc-winds').innerHTML = wh.map((h) => '<span>' + wStr(H.wind_speed_10m[base + h]) + '<i>' + String(h).padStart(2, '0') + ':00</i></span>').join('');

  // summary chips
  $('fc-sum').innerHTML =
    '<span>⬆️ ' + tStr(D.temperature_2m_max[state.selDay]) + ' &nbsp; ⬇️ ' + tStr(D.temperature_2m_min[state.selDay]) + '</span>' +
    '<span>💧 ' + (D.precipitation_probability_max[state.selDay] || 0) + '% · ' + (D.precipitation_sum[state.selDay] || 0).toFixed(1) + ' mm</span>' +
    '<span>🌅 ' + hhmm(D.sunrise[state.selDay]) + ' &nbsp; 🌇 ' + hhmm(D.sunset[state.selDay]) + '</span>' +
    '<span>' + wxEmoji(D.weather_code[state.selDay], 1) + ' ' + wxText(D.weather_code[state.selDay]) + '</span>';
}

function placeCursor() {
  const pts = window._chartPts, temps = window._chartTemps;
  if (!pts) return;
  const i = Math.max(0, Math.min(23, state.chartIdx));
  const x = pts[i][0] / 400 * 100, y = pts[i][1] / 190 * 100;
  const dot = $('c-dot'), line = $('c-line'), lab = $('c-label');
  dot.style.left = x + '%'; dot.style.top = y + '%';
  line.style.left = x + '%'; line.style.top = y + '%';
  lab.style.left = Math.max(12, Math.min(88, x)) + '%'; lab.style.top = y + '%';
  lab.innerHTML = tStr(temps[i]) + '<small>' + String(i).padStart(2, '0') + ':00</small>';
}

(function chartInteraction() {
  const el = $('chart');
  let dragging = false;
  const move = (e) => {
    const r = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    state.chartIdx = Math.round(x * 23);
    state._chartTouched = true;
    placeCursor();
  };
  el.addEventListener('pointerdown', (e) => { dragging = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} move(e); });
  el.addEventListener('pointermove', (e) => { if (dragging) move(e); });
  el.addEventListener('pointerup', () => { dragging = false; });
  el.addEventListener('pointercancel', () => { dragging = false; });
})();

$('fc-days').addEventListener('click', (e) => {
  const b = e.target.closest('.day');
  if (!b) return;
  state.selDay = +b.dataset.i; state._chartTouched = false;
  state.chartIdx = state.selDay === 0 ? 12 : 14;
  renderDayView();
});
$('fc-seg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.fcMode = b.dataset.mode;
  renderForecast();
});

function renderMonthView() {
  const D = state.data.daily;
  const lo = Math.min.apply(null, D.temperature_2m_min), hi = Math.max.apply(null, D.temperature_2m_max), span = hi - lo || 1;
  $('fc-month').innerHTML = '<div class="empty-note">Next ' + D.time.length + ' days (the forecast limit)</div>' + D.time.map((t, i) => {
    const l = (D.temperature_2m_min[i] - lo) / span * 100, w = Math.max(6, (D.temperature_2m_max[i] - D.temperature_2m_min[i]) / span * 100);
    return '<div class="mrow"><div class="md"><b>' + (i === 0 ? 'Today' : fmtDate(t, { weekday: 'short' })) + '</b><span>' +
      fmtDM(t, true) + '</span></div><div class="me">' + wxEmoji(D.weather_code[i], 1) +
      '</div><div class="mr">💧' + (D.precipitation_probability_max[i] || 0) + '%</div><div class="mt"><i>' +
      tStr(D.temperature_2m_min[i]) + '</i><div class="rbar"><span style="left:' + l + '%;width:' + Math.min(w, 100 - l) + '%"></span></div><i>' +
      tStr(D.temperature_2m_max[i]) + '</i></div></div>';
  }).join('');
}

/* nearby + saved */
function placeCard(name, sub, cur, attrs) {
  const t = cur ? tStr(cur.temperature_2m) : '--';
  const meta = cur ? '<span>' + wStr(cur.wind_speed_10m) + '</span><span>' + wxText(cur.weather_code) + '</span>' : '<span>Tap to open</span>';
  return '<button class="nearby" ' + attrs + '><div><div class="temp">' + t.replace('°', '') + tUnit() +
    '</div><div class="city">' + name + '</div><div class="meta">' + meta + '</div></div><div class="e">' +
    (cur ? wxEmoji(cur.weather_code, cur.is_day) : '📍') + '</div></button>';
}
function renderNearby() {
  const el = $('nearby-list');
  if (state.nearby == null) { el.innerHTML = '<div class="empty-note">Looking for nearby places...</div>'; return; }
  if (!state.nearby.length) { el.innerHTML = '<div class="empty-note">No nearby towns found (or you are offline).</div>'; return; }
  el.innerHTML = state.nearby.map((n, i) => placeCard(n.name, n.sub, n.cur, 'data-nb="' + i + '"')).join('');
}
let savedWx = {};
async function renderSavedList() {
  const el = $('saved-list');
  const others = state.saved.filter((s) => pkey(s) !== pkey(state.place));
  if (!others.length) { el.innerHTML = '<div class="empty-note">Search for a city with the 📍 button to save it here.</div>'; return; }
  el.innerHTML = others.map((s, i) => placeCard(s.name, s.sub, savedWx[pkey(s)], 'data-sv="' + pkey(s) + '"')).join('');
  try {
    const list = await withCurrentWeather(others, '');
    list.forEach((l) => { savedWx[pkey(l)] = l.cur; });
    if (current === 'forecast') {
      el.innerHTML = others.map((s) => placeCard(s.name, s.sub, savedWx[pkey(s)], 'data-sv="' + pkey(s) + '"')).join('');
    }
  } catch (e) { /* offline: keep placeholders */ }
}
$('nearby-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-nb]');
  if (!b) return;
  const n = state.nearby[+b.dataset.nb];
  setPlace({ name: n.name, sub: n.sub, lat: n.lat, lng: n.lng }, { save: false });
  show('home');
});
$('saved-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sv]');
  if (!b) return;
  const s = state.saved.find((x) => pkey(x) === b.dataset.sv);
  if (s) { setPlace(s); show('home'); }
});

/* =====================================================================
   Rendering: Hourly screen
   ===================================================================== */
function renderHourlyList() {
  const d = state.data, el = $('hourly-list');
  if (!d) { el.innerHTML = '<div class="empty-note">No data yet.</div>'; return; }
  const H = d.hourly, i0 = nowIdx(), today = d.current.time;
  let html = '', lastDay = '';
  for (let k = 0; k < 48 && i0 + k < H.time.length; k++) {
    const j = i0 + k, day = H.time[j].slice(0, 10);
    if (day !== lastDay) {
      html += '<div class="hday">' + dayLabel(H.time[j], today) + ' · ' + fmtDM(H.time[j], true) + '</div>';
      lastDay = day;
    }
    const code = H.weather_code[j], pp = H.precipitation_probability[j];
    html += '<div class="hrow' + (k === 0 ? ' now' : '') + '"><div class="ht">' + (k === 0 ? 'Now' : hhmm(H.time[j])) + '</div>' +
      '<div class="he">' + wxEmoji(code, H.is_day[j]) + '</div><div class="hc"><b>' + wxText(code) + '</b>Feels ' + tStr(H.apparent_temperature[j]) + '</div>' +
      '<div class="hp">' + (pp != null ? '💧' + pp + '%' : '') + '</div><div class="hw">' + wStr(H.wind_speed_10m[j]) + '</div>' +
      '<div class="hd">' + tStr(k === 0 ? d.current.temperature_2m : H.temperature_2m[j]) + '</div></div>';
  }
  el.innerHTML = html;
}

/* =====================================================================
   Places sheet (search, saved, settings)
   ===================================================================== */
const sheet = $('sheet');
function openSheet() { sheet.classList.add('open'); renderSheetLists(); syncSettings(); }
function closeSheet() { sheet.classList.remove('open'); $('p-search').blur(); }
$('sheet-bd').addEventListener('click', closeSheet);
$('sheet-close').addEventListener('click', closeSheet);
$('p-geo').addEventListener('click', () => useMyLocation(true));

function renderSheetLists() {
  $('p-saved').innerHTML = state.saved.map((s) =>
    '<div class="prow' + (pkey(s) === pkey(state.place) ? ' cur' : '') + '" data-k="' + pkey(s) + '"><div class="pn"><b>' + s.name +
    '</b><span>' + (s.sub || '') + '</span></div>' + (pkey(s) === pkey(state.place) ? '<span class="pc">Current</span>' : '') +
    (state.saved.length > 1 ? '<button class="px" data-del="' + pkey(s) + '" aria-label="Remove">✕</button>' : '') + '</div>').join('');
}
$('p-saved').addEventListener('click', (e) => {
  const del = e.target.closest('[data-del]');
  if (del) {
    e.stopPropagation();
    state.saved = state.saved.filter((s) => pkey(s) !== del.dataset.del);
    LS.set('wx_saved', state.saved);
    localStorage.removeItem('wx_cache_' + del.dataset.del);
    if (del.dataset.del === pkey(state.place)) setPlace(state.saved[0], { save: false });
    else renderAll();
    return;
  }
  const row = e.target.closest('.prow');
  if (!row) return;
  const s = state.saved.find((x) => pkey(x) === row.dataset.k);
  if (s) { setPlace(s); closeSheet(); show('home'); }
});

let searchTimer;
$('p-search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  const q = e.target.value.trim();
  if (q.length < 2) { $('p-results').innerHTML = ''; return; }
  searchTimer = setTimeout(async () => {
    try {
      const j = await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=8&language=en&format=json').then((r) => r.json());
      const res = j.results || [];
      window._results = res;
      $('p-results').innerHTML = res.length ? '<div class="sub">Results</div>' + res.map((r, i) =>
        '<div class="prow" data-r="' + i + '"><div class="pn"><b>' + r.name + '</b><span>' +
        [r.admin1, r.country].filter(Boolean).join(', ') + '</span></div></div>').join('') :
        '<div class="empty-note" style="margin-top:10px">No places found for "' + q.replace(/</g, '&lt;') + '"</div>';
    } catch (err) {
      $('p-results').innerHTML = '<div class="empty-note" style="margin-top:10px">Search needs an internet connection.</div>';
    }
  }, 300);
});
$('p-results').addEventListener('click', (e) => {
  const row = e.target.closest('[data-r]');
  if (!row) return;
  const r = window._results[+row.dataset.r];
  setPlace({ name: r.name, sub: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lng: r.longitude });
  $('p-search').value = ''; $('p-results').innerHTML = '';
  closeSheet(); show('home');
});

function syncSettings() {
  const mark = (id, val) => document.querySelectorAll('#' + id + ' button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(val)));
  mark('set-temp', state.units.temp); mark('set-wind', state.units.wind); mark('set-alerts', state.alertsOn ? 1 : 0);
}
$('set-temp').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.units.temp = b.dataset.v; LS.set('wx_units', state.units); syncSettings(); renderAll(); });
$('set-wind').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.units.wind = b.dataset.v; LS.set('wx_units', state.units); syncSettings(); renderAll(); });
$('set-alerts').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.alertsOn = b.dataset.v === '1'; LS.set('wx_alerts', state.alertsOn); syncSettings(); renderAll(); });

/* =====================================================================
   Map (Leaflet + OpenStreetMap data)
   ===================================================================== */
const TILES = {
  dark:  { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', bg: '#0e0e10' },
  light: { url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', bg: '#e9e6df' }
};
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
let map = null, pin = null, baseLayer = null, radarLayer = null, styleName = 'dark', mapReady = false, mapName = '';

function setBase(name) {
  styleName = name;
  if (baseLayer) map.removeLayer(baseLayer);
  baseLayer = L.tileLayer(TILES[name].url, { subdomains: 'abcd', maxZoom: 19, attribution: ATTR }).addTo(map);
  baseLayer.bringToBack();
  $('map').style.background = TILES[name].bg;
}

function initMap() {
  if (mapReady) {
    setTimeout(() => map.invalidateSize(), 60);
    return;
  }
  if (typeof L === 'undefined') { toast('Map failed to load'); return; }
  mapReady = true;
  const p = state.place;
  map = L.map('map', { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView([p.lat, p.lng], 9);
  setBase('dark');
  pin = L.marker([p.lat, p.lng], {
    icon: L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] })
  }).addTo(map);
  map.on('click', (e) => selectPlace(e.latlng.lat, e.latlng.lng, null, false));
  setTimeout(() => map.invalidateSize(), 60);
  selectPlace(p.lat, p.lng, p.name, false);
}

let selectSeq = 0;
async function selectPlace(lat, lng, name, fly) {
  if (!mapReady) return;
  const seq = ++selectSeq;
  pin.setLatLng([lat, lng]);
  if (fly) map.flyTo([lat, lng], Math.max(map.getZoom(), 9), { duration: .9 });
  else if (!map.getBounds().contains([lat, lng])) map.panTo([lat, lng]);

  const sum = $('map-summary');
  sum.classList.add('loading');
  if (name) $('ms-city').textContent = name;

  const wxReq = fetch(FC_URL + '?latitude=' + lat + '&longitude=' + lng +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day&hourly=precipitation_probability&forecast_days=1&timezone=auto')
    .then((r) => r.json()).catch(() => null);
  const nameReq = name ? Promise.resolve(name) : reverseName(lat, lng).then((n) => n.name);
  const [wx, label] = await Promise.all([wxReq, nameReq]);
  if (seq !== selectSeq) return;

  mapName = label;
  $('ms-city').textContent = label;
  if (wx && wx.current) {
    const c = wx.current, hr = parseInt(c.time.slice(11, 13), 10);
    const probs = (wx.hourly && wx.hourly.precipitation_probability) || [];
    $('ms-emoji').textContent = wxEmoji(c.weather_code, c.is_day);
    $('ms-temp').textContent = tNum(c.temperature_2m) + tUnit();
    $('ms-wind').textContent = wStr(c.wind_speed_10m);
    $('ms-hum').textContent = Math.round(c.relative_humidity_2m) + '%';
    $('ms-rain').textContent = probs[hr] != null ? probs[hr] + '%' : '--';
    $('ms-date').textContent = 'Today, ' + fmtDM(c.time);
  } else {
    toast('Weather data unavailable');
  }
  sum.classList.remove('loading');
}

$('map-search-btn').addEventListener('click', () => {
  const row = $('search-row');
  row.classList.toggle('open');
  if (row.classList.contains('open')) setTimeout(() => $('search-input').focus(), 50);
  setTimeout(() => map && map.invalidateSize(), 80);
});
$('search-row').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('search-input').value.trim();
  if (!q) return;
  $('search-input').blur();
  try {
    const arr = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q)).then((r) => r.json());
    if (!arr.length) { toast('No results for "' + q + '"'); return; }
    const hit = arr[0];
    selectPlace(parseFloat(hit.lat), parseFloat(hit.lon), (hit.display_name || q).split(',')[0], true);
    $('search-row').classList.remove('open');
    setTimeout(() => map.invalidateSize(), 80);
  } catch (err) { toast('Search failed. Check your connection.'); }
});

$('mb-center').addEventListener('click', () => { if (pin) map.flyTo(pin.getLatLng(), Math.max(map.getZoom(), 9), { duration: .7 }); });
$('mb-locate').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('Location not supported'); return; }
  toast('Finding your location...');
  navigator.geolocation.getCurrentPosition(
    (pos) => selectPlace(pos.coords.latitude, pos.coords.longitude, null, true),
    () => toast('Location permission denied'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
});
$('mb-style').addEventListener('click', () => {
  setBase(styleName === 'dark' ? 'light' : 'dark');
  $('mb-style').classList.toggle('on', styleName === 'light');
});
$('mb-set').addEventListener('click', () => {
  if (!pin) return;
  const ll = pin.getLatLng();
  setPlace({ name: mapName || 'Selected spot', sub: '', lat: ll.lat, lng: ll.lng });
  toast('Set as your location');
  show('home');
});

let radarOn = false;
$('mb-radar').addEventListener('click', async () => {
  const btn = $('mb-radar');
  if (radarOn) {
    if (radarLayer) map.removeLayer(radarLayer);
    radarLayer = null; radarOn = false;
    btn.classList.remove('on'); $('legend').classList.remove('show');
    return;
  }
  try {
    toast('Loading rain radar...');
    const meta = await (await fetch('https://api.rainviewer.com/public/weather-maps.json')).json();
    const frames = (meta.radar && meta.radar.past) || [];
    if (!frames.length) throw new Error('no frames');
    const last = frames[frames.length - 1];
    radarLayer = L.tileLayer(meta.host + last.path + '/256/{z}/{x}/{y}/2/1_1.png', { opacity: .75, maxNativeZoom: 7, maxZoom: 19, zIndex: 5 }).addTo(map);
    radarOn = true;
    btn.classList.add('on'); $('legend').classList.add('show');
  } catch (err) { toast('Radar unavailable right now'); }
});

/* =====================================================================
   Boot
   ===================================================================== */
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 10 * 60 * 1000) loadCurrent();
});
window.addEventListener('online', () => loadCurrent());
window.addEventListener('offline', () => { state.offline = true; renderStatus(); });

(function boot() {
  syncSettings();
  primeFromCache();
  renderAll();
  loadCurrent();
  loadNearby();
  // first ever launch: offer the user's own location
  if (!LS.get('wx_geo_asked', false)) {
    LS.set('wx_geo_asked', true);
    setTimeout(() => useMyLocation(false), 1200);
  }
})();
