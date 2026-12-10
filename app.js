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
  fxOn: LS.get('wx_fx', true),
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
function wxEmoji(c, isDay) { return window.wxIcon(c, isDay); }
function wxBig(c, isDay) { return window.wxIcon3(c, isDay); }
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
  if (window.FX) FX.setScreen(name);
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
  const t = state.updated ? new Date(state.updated).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  if (state.failed) setStatus('<span class="pill">Can\'t load weather · tap to retry</span>');
  else if (state.offline && state.updated) setStatus('<span class="pill">Offline · showing data from ' + t + '</span>');
  else setStatus('');
  $('foot-upd').textContent = state.updated ? 'Updated ' + t + ' · tap to refresh' : '';
}
$('foot-upd').addEventListener('click', () => loadCurrent());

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
  if (window.FX) FX.setWeather(code, isDay);
  const temp = isNow ? c.temperature_2m : H.temperature_2m[i];
  const wind = isNow ? c.wind_speed_10m : H.wind_speed_10m[i];
  const hum = isNow ? c.relative_humidity_2m : H.relative_humidity_2m[i];
  const feels = isNow ? c.apparent_temperature : H.apparent_temperature[i];
  const rain = H.precipitation_probability[i];

  $('h-emoji').innerHTML = wxBig(code, isDay);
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
    html += '<button class="hcard' + (k === state.selHour ? ' sel' : '') + '" data-k="' + k + '">' +
      '<div class="t">' + (k === 0 ? 'Now' : hhmm(H.time[j])) + '</div>' +
      '<div class="d">' + tStr(ht) + '</div>' +
      '<div class="e">' + wxEmoji(hc, hd) + '</div></button>';
  }
  $('hourly').innerHTML = html;

  // details
  const uv = H.uv_index[i] || 0;
  const aqi = state.aq && state.aq.current ? state.aq.current.us_aqi : null;
  const cells = [
    ['', 'Feels like', tStr(feels), wxText(code)],
    ['', 'UV index', String(Math.round(uv)), uvLabel(uv)],
    ['', 'Air quality', aqi != null ? String(Math.round(aqi)) : '--', aqi != null ? aqiLabel(aqi) : 'Unavailable'],
    ['', 'Rain today', (d.daily.precipitation_sum[0] || 0).toFixed(1) + ' mm', 'Chance ' + (d.daily.precipitation_probability_max[0] || 0) + '%'],
    ['', 'Sunrise', hhmm(d.daily.sunrise[0]), 'Local time'],
    ['', 'Sunset', hhmm(d.daily.sunset[0]), 'Local time']
  ];
  $('details').innerHTML = cells.map((x) =>
    '<div class="dcell"><div class="dl">' + x[1] + '</div><div class="dv">' + x[2] +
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
  if (st >= 0) out.push({ lvl: 'severe', icon: ICONS.storm(), title: 'Thunderstorm possible',
    text: 'Around ' + hhmm(H.time[st]) + '. Stay indoors, avoid open areas and unplug sensitive electronics.' });
  const hr = first((i) => [65, 67, 82].includes(H.weather_code[i]) || H.precipitation[i] >= 7.5);
  if (hr >= 0) out.push({ lvl: 'warn', icon: ICONS.rain(), title: 'Heavy rain expected',
    text: 'Around ' + hhmm(H.time[hr]) + '. Watch for flooding in low-lying areas and allow extra travel time.' });
  const wd = first((i) => H.wind_gusts_10m[i] >= 60);
  if (wd >= 0) out.push({ lvl: 'warn', icon: ICONS.wind(), title: 'Strong wind gusts',
    text: 'Gusts up to ' + wStr(Math.max.apply(null, H.wind_gusts_10m.slice(i0, end))) + '. Secure loose objects outdoors.' });
  const ht = first((i) => H.apparent_temperature[i] >= 38);
  if (ht >= 0) out.push({ lvl: 'warn', icon: ICONS.sun(), title: 'Very hot conditions',
    text: 'Feels like ' + tStr(Math.max.apply(null, H.apparent_temperature.slice(i0, end))) + '. Drink water and limit midday sun.' });
  const uvI = first((i) => H.uv_index[i] >= 8);
  if (uvI >= 0) out.push({ lvl: 'info', icon: ICONS.sun(), title: 'Very high UV',
    text: 'UV peaks near ' + hhmm(H.time[uvI]) + '. Use sunscreen, a hat, and seek shade.' });
  const aqi = state.aq && state.aq.current ? state.aq.current.us_aqi : null;
  if (aqi != null && aqi > 100) out.push({ lvl: aqi > 150 ? 'warn' : 'info', icon: ICONS.fog(), title: 'Air quality: ' + aqiLabel(aqi),
    text: 'US AQI is ' + Math.round(aqi) + '. Sensitive groups should limit outdoor activity.' });
  return out;
}
let alertsExpanded = false;
function renderAlerts() {
  const all = computeAlerts();
  const list = alertsExpanded ? all : all.slice(0, 2);
  $('alerts-wrap').style.display = all.length ? 'block' : 'none';
  $('alerts').innerHTML = list.map((a) =>
    '<div class="alert sev-' + a.lvl + '"><div class="ai ic">' + a.icon + '</div><div><b>' + a.title + '</b><p>' + a.text + '</p></div></div>').join('') +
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
    '<defs><linearGradient id="cgs" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient></defs>' +
    '<path d="' + line + '" fill="none" stroke="url(#cgs)" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
  window._chartPts = pts; window._chartTemps = temps;
  if (state.selDay === 0 && state.chartIdx === 12 && !state._chartTouched) state.chartIdx = Math.min(23, parseInt(d.current.time.slice(11, 13), 10));
  placeCursor();

  // wind row at 00, 06, 12, 18 + 23
  const wh = [0, 6, 12, 18];
  $('fc-winds').innerHTML = wh.map((h) => '<span data-h="' + h + '">' + wStr(H.wind_speed_10m[base + h]) + '</span>').join('');
  placeCursor();

  // summary line (plain text, no extra chips)
  const sd = state.selDay;
  $('fc-sum').innerHTML =
    wxText(D.weather_code[sd]) + ' · High ' + tStr(D.temperature_2m_max[sd]) + ' · Low ' + tStr(D.temperature_2m_min[sd]) +
    '<br>Rain ' + (D.precipitation_probability_max[sd] || 0) + '% (' + (D.precipitation_sum[sd] || 0).toFixed(1) + ' mm) · Sunrise ' + hhmm(D.sunrise[sd]) + ' · Sunset ' + hhmm(D.sunset[sd]);
}

function placeCursor() {
  const pts = window._chartPts, temps = window._chartTemps;
  if (!pts) return;
  const i = Math.max(0, Math.min(23, state.chartIdx));
  const x = pts[i][0] / 400 * 100, y = pts[i][1] / 190 * 100;
  const dot = $('c-dot'), line = $('c-line'), lab = $('c-label');
  dot.style.left = x + '%'; dot.style.top = y + '%';
  line.style.left = x + '%'; line.style.top = y + '%';
  lab.textContent = tStr(temps[i]);
  // label sits to the lower-right of the dot (flips to the left near the right edge)
  lab.style.top = y + '%';
  if (x > 68) { lab.style.left = x + '%'; lab.style.transform = 'translate(calc(-100% - 16px), 10px)'; }
  else { lab.style.left = x + '%'; lab.style.transform = 'translate(16px, 10px)'; }
  const marks = [0, 6, 12, 18];
  let best = 0;
  marks.forEach((m, k) => { if (Math.abs(m - i) < Math.abs(marks[best] - i)) best = k; });
  document.querySelectorAll('#fc-winds span').forEach((el, k) => el.classList.toggle('on', k === best));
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
  const t = cur ? tNum(cur.temperature_2m) : '--';
  const meta = cur ? '<span>' + wStr(cur.wind_speed_10m) + '</span><span>' + wxText(cur.weather_code) + '</span>' : '<span>Tap to open</span>';
  return '<button class="nearby" ' + attrs + '><div><div class="temp">' + t + '<sup>' + tUnit() +
    '</sup></div><div class="city">' + name + '</div><div class="meta">' + meta + '</div></div><div class="e ic">' +
    (cur ? wxBig(cur.weather_code, cur.is_day) : window.wxIcon3(3, 1)) + '</div></button>';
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
      '<div class="hp">' + (pp != null ? pp + '%' : '') + '</div><div class="hw">' + wStr(H.wind_speed_10m[j]) + '</div>' +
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
  mark('set-temp', state.units.temp); mark('set-wind', state.units.wind); mark('set-alerts', state.alertsOn ? 1 : 0); mark('set-fx', state.fxOn ? 1 : 0);
}
$('set-temp').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.units.temp = b.dataset.v; LS.set('wx_units', state.units); syncSettings(); renderAll(); });
$('set-wind').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.units.wind = b.dataset.v; LS.set('wx_units', state.units); syncSettings(); renderAll(); });
$('set-alerts').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.alertsOn = b.dataset.v === '1'; LS.set('wx_alerts', state.alertsOn); syncSettings(); renderAll(); });
$('set-fx').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.fxOn = b.dataset.v === '1'; LS.set('wx_fx', state.fxOn); if (window.FX) FX.setEnabled(state.fxOn); syncSettings(); });
if (window.FX) FX.setEnabled(state.fxOn);

/* =====================================================================
   Map (Leaflet + OpenStreetMap data) with live wind arrows
   ===================================================================== */
const TILES = {
  dark:  { url: 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png', bg: '#050506', minZoom: 7 },
  light: { url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', bg: '#e9e6df', minZoom: 0 }
};
const DOT_MAX_ZOOM = 6;   // below this the dark map is a dot-matrix world (no tiles needed)
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
let map = null, pin = null, baseLayer = null, radarLayer = null, windGroup = null;
let styleName = 'dark', mapReady = false, mapName = '', windOn = true, radarOn = false, pinWindKt = null;

/* wind legend: 60 40 20 10 5 0 Kt, evenly spaced; colours match the capsule */
const LEG_LABELS = [60, 40, 20, 10, 5, 0];
const LEG_STOPS = [[0, '#b4b4ba'], [2 / 6, '#4fd37a'], [3 / 6, '#46c86a'], [4 / 6, '#8fb85a'], [5 / 6, '#a24cd6'], [1, '#bf5af2']];
function legPos(kt) { // speed -> 0..1 down the capsule
  const v = Math.max(0, Math.min(60, kt));
  const sp = [60, 40, 20, 10, 5, 0], ps = [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6];
  for (let i = 0; i < sp.length - 1; i++) if (v <= sp[i] && v >= sp[i + 1]) return ps[i] + (sp[i] - v) / (sp[i] - sp[i + 1]) * (ps[i + 1] - ps[i]);
  return 5 / 6;
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
function legColor(kt) {
  const p = legPos(kt);
  for (let i = 0; i < LEG_STOPS.length - 1; i++) {
    const [p0, c0] = LEG_STOPS[i], [p1, c1] = LEG_STOPS[i + 1];
    if (p >= p0 && p <= p1) {
      const t = (p - p0) / (p1 - p0 || 1), a = hex(c0), b = hex(c1);
      return 'rgb(' + a.map((x, k) => Math.round(x + (b[k] - x) * t)).join(',') + ')';
    }
  }
  return LEG_STOPS[LEG_STOPS.length - 1][1];
}
const CAP_GRAD = 'linear-gradient(to bottom,#d3d3d8 0%,#8c8c92 11%,#3b3b3f 23%,#24481f 34%,#3f8029 47%,#6e9034 56%,#a26a44 68%,#a3468f 82%,#7a58b9 93%,#4f87ba 100%)';
const CAP_LABEL = ['rgba(255,255,255,.55)', '#ffffff', '#c6efae', '#d3ef9f', '#f4cdb2', '#f3b7e6', '#d8cbf8'];
function buildLegend() {
  const el = $('legend');
  el.style.background = CAP_GRAD;
  el.innerHTML = LEG_LABELS.concat(['Kt']).map((n, i) => '<span style="color:' + CAP_LABEL[i] + '">' + n + '</span>').join('') +
    '<div class="now" id="leg-now" style="display:none"><b id="leg-kt">--</b>Now</div>';
}
function moveLegendNow() {
  const n = $('leg-now'); if (!n) return;
  if (pinWindKt == null || !windOn) { n.style.display = 'none'; return; }
  n.style.display = 'flex';
  $('leg-kt').textContent = Math.round(pinWindKt);
  n.style.top = 'calc(12px + (100% - 24px) * ' + Math.min(0.9, Math.max(0.1, legPos(pinWindKt))).toFixed(3) + ')';
}

function setBase(name) {
  styleName = name;
  if (baseLayer) map.removeLayer(baseLayer);
  baseLayer = L.tileLayer(TILES[name].url, { subdomains: 'abcd', maxZoom: 19, minZoom: TILES[name].minZoom, attribution: ATTR }).addTo(map);
  baseLayer.bringToBack();
  $('map').style.background = TILES[name].bg;
  $('map-area').classList.toggle('dark', name === 'dark');
  updateDots();
}
/* ---- dot-matrix world: land is a dark-grey fill with black dots punched through it ---- */
let landCv = null, landW = 0, landH = 0, dotCanvas = null, landCanvas = null, dotRaf = 0;
function loadLand() {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = landW = img.width; c.height = landH = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const id = x.getImageData(0, 0, landW, landH), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const on = d[i] > 128; d[i] = 36; d[i + 1] = 36; d[i + 2] = 39; d[i + 3] = on ? 255 : 0; }
    x.putImageData(id, 0, 0);
    landCv = c;
    drawDots();
  };
  img.src = 'land.png';
}
function sizeCanvas(cv, sz, dpr) {
  if (cv.width !== sz.x * dpr || cv.height !== sz.y * dpr) {
    cv.width = sz.x * dpr; cv.height = sz.y * dpr;
    cv.style.width = sz.x + 'px'; cv.style.height = sz.y + 'px';
  }
}
function drawDots() {
  if (!map || !dotCanvas) return;
  const show = styleName === 'dark' && map.getZoom() <= DOT_MAX_ZOOM;
  dotCanvas.style.opacity = landCanvas.style.opacity = show ? 1 : 0;
  if (!show || !landCv) return;
  const sz = map.getSize(), dpr = window.devicePixelRatio || 1, W = sz.x, H = sz.y;
  sizeCanvas(dotCanvas, sz, dpr); sizeCanvas(landCanvas, sz, dpr);

  // 1) land: every screen row is a 1px strip of the equirectangular mask (longitude is linear in x)
  const lc = landCanvas.getContext('2d');
  lc.setTransform(dpr, 0, 0, dpr, 0, 0);
  lc.clearRect(0, 0, W, H);
  const l0 = map.containerPointToLatLng([0, 0]).lng, l1 = map.containerPointToLatLng([W, 0]).lng, span = (l1 - l0) || 1;
  const k0 = Math.floor((l0 + 180) / 360), k1 = Math.floor((l1 + 180) / 360);
  for (let y = 0; y < H; y++) {
    const lat = map.containerPointToLatLng([0, y]).lat;
    const sy = Math.max(0, Math.min(landH - 1, Math.floor((90 - lat) / 180 * landH)));
    for (let k = k0; k <= k1; k++) {
      const start = -180 + 360 * k, a = Math.max(l0, start), b = Math.min(l1, start + 360);
      if (b <= a) continue;
      lc.drawImage(landCv, (a - start) / 360 * landW, sy, (b - a) / 360 * landW, 1, (a - l0) / span * W, y, (b - a) / span * W, 1.2);
    }
  }

  // 2) black dots over the whole map (invisible on the black ocean, punch holes in the land)
  const ctx = dotCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const step = 8, o = map.getPixelOrigin(), pan = map._getMapPanePos();
  const ox = ((o.x - pan.x) % step + step) % step, oy = ((o.y - pan.y) % step + step) % step;
  ctx.fillStyle = '#050506';
  ctx.beginPath();
  for (let y = -oy + step / 2; y < H + step; y += step) {
    for (let x = -ox + step / 2; x < W + step; x += step) { ctx.moveTo(x + 1.9, y); ctx.arc(x, y, 1.9, 0, 6.2832); }
  }
  ctx.fill();
}
function queueDots() { if (!dotRaf) dotRaf = requestAnimationFrame(() => { dotRaf = 0; drawDots(); }); }
function updateDots() { drawDots(); }

function initMap() {
  if (mapReady) { setTimeout(() => map.invalidateSize(), 60); return; }
  if (typeof L === 'undefined') { toast('Map failed to load'); return; }
  mapReady = true;
  buildLegend();
  const p = state.place;
  map = L.map('map', { zoomControl: false, attributionControl: true, worldCopyJump: true, minZoom: 2, zoomSnap: 0.5 }).setView([p.lat, p.lng], 4);
  landCanvas = document.createElement('canvas'); landCanvas.className = 'land-canvas';
  dotCanvas = document.createElement('canvas'); dotCanvas.className = 'dot-canvas';
  map.getContainer().insertBefore(landCanvas, map.getPane('mapPane'));
  map.getContainer().insertBefore(dotCanvas, map.getPane('mapPane'));
  loadLand();
  setBase('dark');
  windGroup = L.layerGroup().addTo(map);
  pin = L.marker([p.lat, p.lng], {
    icon: L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000
  }).addTo(map);
  map.on('click', (e) => selectPlace(e.latlng.lat, e.latlng.lng, null, false));
  map.on('zoomend', updateDots);
  map.on('move zoom resize', queueDots);
  let t; map.on('moveend', () => { clearTimeout(t); t = setTimeout(loadWind, 500); });
  setTimeout(() => { map.invalidateSize(); loadWind(); }, 80);
  selectPlace(p.lat, p.lng, p.name, false);
}

/* live wind: one multi-point Open-Meteo request over a grid of the visible area */
const ARROW = '<svg viewBox="0 0 24 24"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="currentColor" stroke="rgba(0,0,0,.45)" stroke-width="1" stroke-linejoin="round"/></svg>';
let windSeq = 0;
async function loadWind() {
  if (!map || !windOn || !windGroup) return;
  const seq = ++windSeq, b = map.getBounds(), cols = 4, rows = 5, lats = [], lngs = [];
  const h = b.getNorth() - b.getSouth(), w = b.getEast() - b.getWest();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    lats.push(+(b.getSouth() + h * (0.14 + 0.72 * r / (rows - 1))).toFixed(3));
    lngs.push(+(b.getWest() + w * (0.18 + 0.7 * c / (cols - 1))).toFixed(3));
  }
  try {
    const j = await fetch(FC_URL + '?latitude=' + lats.join(',') + '&longitude=' + lngs.join(',') +
      '&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kn&timezone=auto').then((r) => r.json());
    if (seq !== windSeq || !windOn) return;
    const arr = Array.isArray(j) ? j : [j];
    windGroup.clearLayers();
    arr.forEach((o, i) => {
      if (!o || !o.current) return;
      const kt = o.current.wind_speed_10m, dir = o.current.wind_direction_10m;
      const html = '<div class="warrow" style="color:' + legColor(kt) + ';transform:rotate(' + (dir + 180) + 'deg)">' + ARROW + '</div>';
      L.marker([lats[i], lngs[i]], { interactive: false, keyboard: false,
        icon: L.divIcon({ className: '', html, iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(windGroup);
    });
  } catch (e) { /* offline: keep whatever arrows are already drawn */ }
}

let selectSeq = 0;
function isSavedAt(lat, lng) { return state.saved.some((s) => distKm(s.lat, s.lng, lat, lng) <= 8); }
function syncHeart() {
  if (!pin) return;
  const ll = pin.getLatLng();
  $('mb-save').classList.toggle('active', isSavedAt(ll.lat, ll.lng));
}
async function selectPlace(lat, lng, name, fly) {
  if (!mapReady) return;
  const seq = ++selectSeq;
  pin.setLatLng([lat, lng]);
  syncHeart();
  if (fly) map.flyTo([lat, lng], Math.max(map.getZoom(), 4), { duration: .9 });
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
    $('ms-emoji').innerHTML = wxBig(c.weather_code, c.is_day);
    $('ms-temp').innerHTML = tNum(c.temperature_2m) + '<sup>' + tUnit() + '</sup>';
    $('ms-wind').textContent = wStr(c.wind_speed_10m);
    $('ms-hum').textContent = Math.round(c.relative_humidity_2m) + '%';
    $('ms-rain').textContent = probs[hr] != null ? probs[hr] + '%' : '--';
    $('ms-date').textContent = 'Today, ' + fmtDM(c.time);
    pinWindKt = c.wind_speed_10m * 0.539957;
    moveLegendNow();
  } else {
    toast('Weather data unavailable');
  }
  sum.classList.remove('loading');
}

/* search */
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

/* side buttons: home / my location / save (heart) / layers menu */
$('mb-home').addEventListener('click', () => {
  if (pin) map.flyTo(pin.getLatLng(), Math.max(map.getZoom(), 4), { duration: .7 });
});
$('mb-locate').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('Location not supported'); return; }
  toast('Finding your location...');
  navigator.geolocation.getCurrentPosition(
    (pos) => selectPlace(pos.coords.latitude, pos.coords.longitude, null, true),
    () => toast('Location permission denied'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
});
$('mb-save').addEventListener('click', () => {
  if (!pin) return;
  const ll = pin.getLatLng();
  if (isSavedAt(ll.lat, ll.lng)) {
    if (state.saved.length <= 1) { toast('Keep at least one saved place'); return; }
    state.saved = state.saved.filter((s) => distKm(s.lat, s.lng, ll.lat, ll.lng) > 8);
    toast('Removed from saved');
  } else {
    state.saved.unshift({ name: mapName || 'Selected spot', sub: '', lat: ll.lat, lng: ll.lng });
    state.saved = state.saved.slice(0, 12);
    toast('Saved ' + (mapName || 'place'));
  }
  LS.set('wx_saved', state.saved);
  syncHeart(); renderSheetLists();
});
/* tap the weather card to make that place your main location */
$('map-summary').addEventListener('click', () => {
  if (!pin || $('map-summary').classList.contains('loading')) return;
  const ll = pin.getLatLng();
  setPlace({ name: mapName || 'Selected spot', sub: '', lat: ll.lat, lng: ll.lng });
  toast('Set as your location');
  show('home');
});

const menu = $('map-menu');
// red badge on the menu button (as in the design) until the menu has been opened once
if (!LS.get('wx_menu_seen', false)) $('menu-dot').classList.add('on');
$('mb-menu').addEventListener('click', (e) => {
  e.stopPropagation(); menu.classList.toggle('open');
  LS.set('wx_menu_seen', true);
  if (!radarOn) $('menu-dot').classList.remove('on');
});
document.addEventListener('click', (e) => { if (!e.target.closest('#map-menu')) menu.classList.remove('open'); });

$('mm-wind').addEventListener('click', (e) => {
  windOn = !windOn;
  e.currentTarget.classList.toggle('on', windOn);
  $('legend').classList.toggle('off', !windOn);
  if (windOn) loadWind(); else if (windGroup) windGroup.clearLayers();
  moveLegendNow();
});
$('mm-style').addEventListener('click', (e) => {
  setBase(styleName === 'dark' ? 'light' : 'dark');
  e.currentTarget.classList.toggle('on', styleName === 'light');
});
$('mm-radar').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (radarOn) {
    if (radarLayer) map.removeLayer(radarLayer);
    radarLayer = null; radarOn = false;
    btn.classList.remove('on'); $('menu-dot').classList.remove('on');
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
    btn.classList.add('on'); $('menu-dot').classList.add('on');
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
  $('i-wind').innerHTML = $('mi-wind').innerHTML = ICONS.wind();
  $('i-rain').innerHTML = $('mi-rain').innerHTML = ICONS.rainCloud();
  $('i-hum').innerHTML = $('mi-hum').innerHTML = ICONS.drop();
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
