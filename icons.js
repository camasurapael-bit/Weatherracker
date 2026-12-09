/* =====================================================================
   3D-style weather icons (inline SVG, no image files)
   ===================================================================== */
(function () {
  // shared gradients, referenced by url(#id) from every icon
  const defs =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e3e9f3"/><stop offset="1" stop-color="#b4c1d6"/></linearGradient>' +
    '<linearGradient id="gCloudD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3acbb"/><stop offset="1" stop-color="#5b6577"/></linearGradient>' +
    '<radialGradient id="gSun" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#fff3a0"/><stop offset=".45" stop-color="#ffcf2e"/><stop offset="1" stop-color="#f29a0b"/></radialGradient>' +
    '<radialGradient id="gMoon" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fffbd6"/><stop offset=".6" stop-color="#f7dc7a"/><stop offset="1" stop-color="#e2b64a"/></radialGradient>' +
    '<linearGradient id="gDrop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6ecff"/><stop offset="1" stop-color="#2f97ee"/></linearGradient>' +
    '<linearGradient id="gBolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff08a"/><stop offset="1" stop-color="#ff9f1a"/></linearGradient>' +
    '<linearGradient id="gWind" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8f0ff"/><stop offset="1" stop-color="#3a9fe8"/></linearGradient>' +
    '</defs></svg>';
  document.body.insertAdjacentHTML('afterbegin', defs);

  const wrap = (inner) =>
    '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style="display:block;overflow:visible">' + inner + '</svg>';

  /* a cloud drawn in a 100 x 70 box, then moved/scaled */
  const cloud = (x, y, s, dark) => {
    const f = dark ? 'url(#gCloudD)' : 'url(#gCloud)';
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<circle cx="30" cy="44" r="20" fill="' + f + '"/><circle cx="52" cy="32" r="26" fill="' + f + '"/>' +
      '<circle cx="76" cy="46" r="18" fill="' + f + '"/><rect x="12" y="44" width="82" height="22" rx="11" fill="' + f + '"/>' +
      '<rect x="14" y="54" width="78" height="12" rx="6" fill="' + (dark ? '#2e3646' : '#8fa1bc') + '" opacity=".22"/>' +
      '<ellipse cx="46" cy="20" rx="16" ry="7" fill="#fff" opacity="' + (dark ? '.18' : '.55') + '"/></g>';
  };
  const sun = (cx, cy, r) => {
    let rays = '';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
      rays += '<line x1="' + (cx + c * (r + 6)).toFixed(1) + '" y1="' + (cy + s * (r + 6)).toFixed(1) +
        '" x2="' + (cx + c * (r + 13)).toFixed(1) + '" y2="' + (cy + s * (r + 13)).toFixed(1) + '"/>';
    }
    return '<g stroke="#ffb400" stroke-width="' + Math.max(3, r / 4.2).toFixed(1) + '" stroke-linecap="round">' + rays + '</g>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#gSun)"/>' +
      '<ellipse cx="' + (cx - r * .3) + '" cy="' + (cy - r * .4) + '" rx="' + r * .45 + '" ry="' + r * .25 + '" fill="#fff" opacity=".35"/>';
  };
  const moon = (cx, cy, r) =>
    '<g transform="translate(' + cx + ',' + cy + ') scale(' + (r / 30) + ') translate(-50,-50)">' +
    '<path d="M62 14C42 18 28 36 30 56c2 20 20 32 40 30 8-1 14-4 19-8C70 78 56 62 58 42c0-10 3-20 4-28z" fill="url(#gMoon)" transform="translate(-8,0)"/></g>';
  const drop = (x, y, s) =>
    '<g transform="translate(' + x + ',' + y + ') scale(' + s + ') rotate(12)">' +
    '<path d="M0,-10 C4,-4 8,0 8,5 a8,8 0 1 1 -16,0 C-8,0 -4,-4 0,-10z" fill="url(#gDrop)"/>' +
    '<ellipse cx="-3" cy="2" rx="1.8" ry="3.2" fill="#fff" opacity=".7"/></g>';

  const I = {
    sun:   () => wrap(sun(50, 50, 22)),
    moon:  () => wrap(moon(50, 50, 30)),
    partly:() => wrap(sun(64, 36, 15) + cloud(6, 32, .85)),
    partlyN:() => wrap(moon(64, 36, 20) + cloud(6, 32, .85)),
    cloudy:() => wrap(cloud(34, 14, .62, true) + cloud(6, 30, .88)),
    rain:  () => wrap(cloud(8, 8, .88) + drop(30, 80, 1) + drop(52, 88, 1) + drop(73, 80, 1)),
    partlyRain: () => wrap(sun(68, 28, 14) + cloud(8, 20, .82) + drop(32, 80, .95) + drop(52, 88, .95) + drop(72, 80, .95)),
    storm: () => wrap(cloud(8, 6, .88, true) +
      '<polygon points="54,56 40,80 51,80 45,98 68,70 56,70 64,56" fill="url(#gBolt)" stroke="#ffb84a" stroke-width="1" stroke-linejoin="round"/>'),
    snow:  () => wrap(cloud(8, 8, .88) +
      [30, 52, 74].map((x, i) => '<g stroke="#cfeaff" stroke-width="3.2" stroke-linecap="round"><line x1="' + (x - 5) + '" y1="' + (82 + (i % 2) * 6) + '" x2="' + (x + 5) + '" y2="' + (92 + (i % 2) * 6) +
        '"/><line x1="' + (x + 5) + '" y1="' + (82 + (i % 2) * 6) + '" x2="' + (x - 5) + '" y2="' + (92 + (i % 2) * 6) + '"/><line x1="' + x + '" y1="' + (80 + (i % 2) * 6) + '" x2="' + x + '" y2="' + (94 + (i % 2) * 6) + '"/></g>').join('')),
    fog:   () => wrap(cloud(8, 6, .88) +
      '<g stroke="#b9c4d4" stroke-width="6" stroke-linecap="round"><line x1="20" y1="80" x2="80" y2="80"/><line x1="30" y1="92" x2="88" y2="92"/></g>'),
    wind:  () => wrap(
      '<g fill="none" stroke="url(#gWind)" stroke-width="8" stroke-linecap="round">' +
      '<path d="M10 36 H58 C72 36 72 16 58 16 C51 16 47 21 47 26"/>' +
      '<path d="M6 54 H78 C94 54 94 78 78 78 C69 78 65 71 65 66"/>' +
      '<path d="M20 70 H40 C49 70 49 84 40 84"/></g>'),
    drop:  () => wrap(
      '<path d="M50 8 C62 26 78 42 78 62 a28 28 0 1 1 -56 0 C22 42 38 26 50 8z" fill="url(#gDrop)"/>' +
      '<ellipse cx="38" cy="58" rx="5" ry="11" fill="#fff" opacity=".6" transform="rotate(12 38 58)"/>'),
    rainCloud: () => wrap(cloud(6, 6, .9) + drop(32, 82, .8) + drop(50, 90, .8) + drop(70, 82, .8))
  };

  window.ICONS = I;
  /* weather code (WMO) + day/night -> icon */
  window.wxIcon = function (c, isDay) {
    const day = isDay !== 0;
    if (c === 0) return day ? I.sun() : I.moon();
    if (c === 1) return day ? I.partly() : I.partlyN();
    if (c === 2) return day ? I.partly() : I.partlyN();
    if (c === 3) return I.cloudy();
    if (c === 45 || c === 48) return I.fog();
    if ((c >= 51 && c <= 57) || c === 61 || c === 80 || c === 81) return day ? I.partlyRain() : I.rain();
    if (c >= 61 && c <= 67 || c === 82) return I.rain();
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return I.snow();
    if (c >= 95) return I.storm();
    return I.cloudy();
  };
})();
