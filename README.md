# Weather Web App (PWA)

Static web app — pure HTML/CSS/JS, no build step. Installable: once added to the
home screen it opens full-screen like a native app (no browser address bar).

## Deploy to Vercel (2 ways)

**Drag & drop:** go to vercel.com/new → drag this folder in. Done.

**Git:** push this folder to a repo → Import in Vercel → Framework Preset: **Other** → no build command → Deploy.

## Installing on a phone

Must be opened over **HTTPS** (Vercel already is).

- **Android (Chrome):** open the site → tap **Install app** (or ⋮ menu → *Install app*).
- **iPhone (Safari):** Share → **Add to Home Screen**.

> If you previously added the old version to your home screen, **delete that
> shortcut first**, then install again. The old one was a plain browser
> shortcut and will keep opening in the browser.

## Features

- **Live weather** (Open-Meteo, no API key): current conditions, 12-hour strip, 7-day + 16-day ("Month") forecast, interactive hourly temperature chart.
- **Locations:** auto-detects your location on first launch, city search, saved cities, nearby towns. The 📍 button (top-left) opens the locations sheet.
- **Hourly screen** (clock icon in the nav): next 48 hours with rain chance and wind.
- **Animated backgrounds:** ulan, snow, kidlat, fog, ulap, araw at bituin na gumagalaw ayon sa weather (page + hero card). Naka-pause kapag hidden ang tab, sumusunod sa "reduce motion", at pwedeng i-off sa Settings → Animated background.
- **Units:** °C/°F and km/h/mph (tap the big temperature to switch quickly, or use the locations sheet).
- **Weather advisories:** thunderstorm, heavy rain, strong wind, extreme heat, high UV, poor air quality. These are generated from forecast data, not official warnings.
- **Details:** feels-like, UV index, air quality, rain today, sunrise, sunset.
- **Offline:** last loaded weather is cached per place and shown with an "Offline" badge when there is no internet. Viewed map tiles are cached too.
- **Design:** matches the reference mockup: glossy 3D weather icons with a soft halo (hero, nearby, map card), flat gradient icons in the small cards, dark gradient cards, glass nav bar. Icons switch between day and night.
- **Map:** real interactive map (Leaflet + OpenStreetMap/CARTO tiles, bundled locally in `vendor/leaflet`) drawn as a dot-matrix world when zoomed out (real street map appears when you zoom in close), with live wind arrows and the knots legend. Side buttons: back to pin, my location, save (heart), layers menu (wind, rain radar, light map). Tap the map to pick a place, search with the magnifier, tap the weather card to make that place your main location.

## Files
- `index.html` — page markup (4 screens + nav + locations sheet)
- `style.css` — all styling
- `app.js` — all app logic (data, rendering, map, settings)
- `icons.js` — the weather icons (inline SVG, no image files)
- `fx.js` — animated weather backgrounds (canvas)
- `land.png` — world land mask used to draw the dot-matrix map (Natural Earth data via world-atlas, public domain)
- `manifest.webmanifest` — makes it installable (standalone display)
- `sw.js` — service worker (offline shell + cached map tiles)
- `icons/` — app icons (normal + maskable) generated from `app_icon.png`
- `vendor/leaflet/` — map library
- `app_icon.png` — original icon
- `vercel.json` — Vercel config (cache headers for service worker/manifest)
