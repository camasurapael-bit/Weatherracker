/* =====================================================================
   Weather icons, drawn in inline SVG (no image files).
   Two families, like the design:
     wxIcon3()  glossy 3D clouds / sun / drops (hero, nearby, map card)
     wxIcon()   flat gradient icons (day cards, hourly, lists, stats)
   ===================================================================== */
(function () {
  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <!-- 3D cloud: sphere shading, pearly white with cool blue rim -->
  <radialGradient id="gSph" cx=".36" cy=".26" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f7f9fd"/><stop offset=".78" stop-color="#e7ecf5"/><stop offset="1" stop-color="#c2cee1"/></radialGradient>
  <radialGradient id="gSphD" cx=".36" cy=".26" r=".8"><stop offset="0" stop-color="#d3d9e4"/><stop offset=".55" stop-color="#a3adbf"/><stop offset="1" stop-color="#586277"/></radialGradient>
  <linearGradient id="gBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8fc"/><stop offset=".55" stop-color="#dfe6f1"/><stop offset="1" stop-color="#a6b6cf"/></linearGradient>
  <linearGradient id="gBellyW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#eef2f8" stop-opacity=".55"/><stop offset="1" stop-color="#b4c3da" stop-opacity=".9"/></linearGradient>
  <linearGradient id="gBaseD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b3bbc9"/><stop offset=".55" stop-color="#7f8a9e"/><stop offset="1" stop-color="#465067"/></linearGradient>
  <radialGradient id="gSun3" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff3a8"/><stop offset=".3" stop-color="#ffe03a"/><stop offset=".75" stop-color="#f9b900"/><stop offset="1" stop-color="#e69400"/></radialGradient>
  <linearGradient id="gRay3" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f0a000"/><stop offset="1" stop-color="#ffe866"/></linearGradient>
  <radialGradient id="gMoon3" cx=".3" cy=".3" r=".9"><stop offset="0" stop-color="#fffbe2"/><stop offset=".55" stop-color="#f7e08e"/><stop offset="1" stop-color="#d6a93f"/></radialGradient>
  <linearGradient id="gDrop3" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#d5f1fb"/><stop offset="1" stop-color="#7cc3e4"/></linearGradient>
  <linearGradient id="gBolt3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7a0"/><stop offset="1" stop-color="#ffac1c"/></linearGradient>
  <!-- flat family -->
  <linearGradient id="gFSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe88a"/><stop offset="1" stop-color="#ffb11f"/></linearGradient>
  <linearGradient id="gFCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c7dcf7"/></linearGradient>
  <linearGradient id="gFCloudS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a6d6ff"/></linearGradient>
  <linearGradient id="gFPeach" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4ea"/><stop offset="1" stop-color="#dcbc9f"/></linearGradient>
  <linearGradient id="gFBlueD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ea3f4"/><stop offset="1" stop-color="#2b61bb"/></linearGradient>
  <linearGradient id="gFBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0edfe"/><stop offset="1" stop-color="#86b3ec"/></linearGradient>
  <linearGradient id="gFGray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa6bb"/><stop offset="1" stop-color="#556077"/></linearGradient>
  <linearGradient id="gFDrop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93d6ff"/><stop offset="1" stop-color="#2d8ee8"/></linearGradient>
  <linearGradient id="gFDropBig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4f0ff"/><stop offset="1" stop-color="#4bb2ee"/></linearGradient>
  <linearGradient id="gFMoon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7d2"/><stop offset="1" stop-color="#f0c445"/></linearGradient>
  <linearGradient id="gFWind" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0"><stop offset="0" stop-color="#b4f2ff"/><stop offset="1" stop-color="#27a8ee"/></linearGradient>
  <linearGradient id="gFBolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffec80"/><stop offset="1" stop-color="#ffa41a"/></linearGradient>
  <clipPath id="cDropF"><path d="M50 8 C60 26 78 42 78 62 a28 28 0 1 1 -56 0 C22 42 40 26 50 8z"/></clipPath>
  <filter id="fB1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter>
  </defs></svg>`;
  document.body.insertAdjacentHTML('afterbegin', defs);

  const wrap = (inner) =>
    '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style="display:block;overflow:visible">' + inner + '</svg>';

  /* ---------------------------- 3D pieces ---------------------------- */
  // puffy cloud in a ~100 x 68 box: base capsule + three spheres + soft specular blobs
  const cloud3 = (x, y, s, dark) => {
    const sp = dark ? 'url(#gSphD)' : 'url(#gSph)', bs = dark ? 'url(#gBaseD)' : 'url(#gBase)';
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<rect x="4" y="36" width="94" height="32" rx="16" fill="' + bs + '"/>' +
      '<ellipse cx="27" cy="47" rx="23" ry="20" fill="' + sp + '"/>' +
      '<ellipse cx="76" cy="46" rx="25" ry="22" fill="' + sp + '"/>' +
      '<ellipse cx="50" cy="34" rx="31" ry="27" fill="' + sp + '"/>' +
      '<rect x="14" y="52" width="76" height="16" rx="8" fill="url(#gBellyW)" opacity=".9"/>' +
      '<g fill="#fff" filter="url(#fB1)" opacity="' + (dark ? '.4' : '.95') + '">' +
      '<ellipse cx="40" cy="14" rx="9" ry="4.5" transform="rotate(-28 40 14)"/>' +
      '<ellipse cx="15" cy="40" rx="5" ry="3" transform="rotate(-35 15 40)"/>' +
      '<ellipse cx="68" cy="27" rx="6" ry="3.4" transform="rotate(-30 68 27)"/>' +
      '<ellipse cx="86" cy="38" rx="4" ry="2.4" transform="rotate(-30 86 38)"/></g></g>';
  };
  // glossy sun with tapered petal rays
  const sun3 = (cx, cy, r) => {
    let rays = '';
    for (let i = 0; i < 9; i++) {
      const a = i * 40 + 8;
      rays += '<g transform="translate(' + cx + ',' + cy + ') rotate(' + a + ')"><path d="M0,' + (-(r + 5)) + ' C3.4,' + (-(r + 9)) + ' 3.6,' + (-(r + 17)) +
        ' 0,' + (-(r + 23)) + ' C-3.6,' + (-(r + 17)) + ' -3.4,' + (-(r + 9)) + ' 0,' + (-(r + 5)) + 'Z" fill="url(#gRay3)"/></g>';
    }
    return rays + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#gSun3)"/>' +
      '<g fill="#fff" filter="url(#fB1)" opacity=".7"><ellipse cx="' + (cx - r * .38) + '" cy="' + (cy - r * .5) + '" rx="' + r * .3 + '" ry="' + r * .16 +
      '" transform="rotate(-35 ' + (cx - r * .38) + ' ' + (cy - r * .5) + ')"/></g>';
  };
  const moon3 = (cx, cy, r) =>
    '<g transform="translate(' + cx + ',' + cy + ') scale(' + (r / 30) + ') translate(-50,-50)">' +
    '<path d="M62 14C42 18 28 36 30 56c2 20 20 32 40 30 8-1 14-4 19-8C70 78 56 62 58 42c0-10 3-20 4-28z" fill="url(#gMoon3)" transform="translate(-8,0)"/>' +
    '<g fill="#fff" filter="url(#fB1)" opacity=".65"><ellipse cx="34" cy="38" rx="3.5" ry="9" transform="rotate(18 34 38)"/></g></g>';
  const drop3 = (x, y, s) =>
    '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><path d="M0,-11 C3,-6 7,-2 7,3 a7,7 0 1 1 -14,0 C-7,-2 -3,-6 0,-11Z" fill="url(#gDrop3)"/>' +
    '<ellipse cx="-2.6" cy="2.4" rx="1.5" ry="3.1" fill="#fff" opacity=".8" transform="rotate(14 -2.6 2.4)"/></g>';
  const bolt3 = (x, y, s) =>
    '<polygon transform="translate(' + x + ',' + y + ') scale(' + s + ')" points="8,0 -8,22 1,22 -5,40 16,12 6,12 14,0" fill="url(#gBolt3)" stroke="#ffc04a" stroke-width=".8" stroke-linejoin="round"/>';

  const rainDrops3 = (y) => drop3(30, y, .85) + drop3(60, y, .95) + drop3(46, y + 11, .6) + drop3(77, y + 9, .55);

  const I3 = {
    sun:    () => wrap(sun3(50, 50, 22)),
    moon:   () => wrap(moon3(50, 50, 32)),
    partly: () => wrap(sun3(70, 27, 14) + cloud3(0, 30, .92)),
    partlyN:() => wrap(moon3(70, 30, 24) + cloud3(0, 30, .92)),
    cloudy: () => wrap(cloud3(34, 8, .62, true) + cloud3(2, 24, .95)),
    rainSun:() => wrap(sun3(72, 24, 13) + cloud3(2, 12, .92) + rainDrops3(80)),
    rain:   () => wrap(cloud3(3, 6, .94) + rainDrops3(80)),
    storm:  () => wrap(cloud3(3, 4, .94, true) + bolt3(46, 58, 1.05)),
    snow:   () => wrap(cloud3(3, 6, .94) + [28, 50, 72].map((x, i) => '<g stroke="#e6f6ff" stroke-width="3" stroke-linecap="round"><line x1="' + (x - 5) + '" y1="' + (82 + (i % 2) * 7) + '" x2="' + (x + 5) + '" y2="' + (92 + (i % 2) * 7) + '"/><line x1="' + (x + 5) + '" y1="' + (82 + (i % 2) * 7) + '" x2="' + (x - 5) + '" y2="' + (92 + (i % 2) * 7) + '"/><line x1="' + x + '" y1="' + (80 + (i % 2) * 7) + '" x2="' + x + '" y2="' + (94 + (i % 2) * 7) + '"/></g>').join('')),
    fog:    () => wrap(cloud3(3, 4, .94) + '<g stroke="#c4cfdf" stroke-width="6" stroke-linecap="round"><line x1="18" y1="82" x2="82" y2="82"/><line x1="30" y1="94" x2="92" y2="94"/></g>')
  };
  window.wxIcon3 = function (c, isDay) {
    const day = isDay !== 0;
    if (c === 0) return day ? I3.sun() : I3.moon();
    if (c === 1 || c === 2) return day ? I3.partly() : I3.partlyN();
    if (c === 3) return I3.cloudy();
    if (c === 45 || c === 48) return I3.fog();
    if (c >= 95) return I3.storm();
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return I3.snow();
    if ((c >= 51 && c <= 57) || c === 61 || c === 80 || c === 81) return day ? I3.rainSun() : I3.rain();
    return I3.rain();
  };

  /* ---------------------------- flat pieces ---------------------------- */
  const FC = 'M22 58 H76 C90 58 98 48 98 38 C98 27 88 20 78 21 C74 9 62 3 50 3 C36 3 26 12 24 24 C11 25 2 33 2 43 C2 52 10 58 22 58Z';
  const cloudF = (x, y, s, g) =>
    '<path transform="translate(' + x + ',' + y + ') scale(' + s + ')" d="' + FC + '" fill="url(#' + g + ')" stroke="#fff" stroke-opacity=".35" stroke-width="1.2"/>';
  const sunF = (cx, cy, r, n) => {
    let rays = '';
    n = n || 8;
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, c = Math.cos(a), s = Math.sin(a);
      rays += '<line x1="' + (cx + c * (r + 5)).toFixed(1) + '" y1="' + (cy + s * (r + 5)).toFixed(1) + '" x2="' + (cx + c * (r + 11)).toFixed(1) + '" y2="' + (cy + s * (r + 11)).toFixed(1) + '"/>';
    }
    return '<g stroke="#ffc42e" stroke-width="' + Math.max(3, r / 4.5).toFixed(1) + '" stroke-linecap="round">' + rays + '</g>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#gFSun)"/>';
  };
  const moonF = (cx, cy, r) =>
    '<g transform="translate(' + cx + ',' + cy + ') scale(' + (r / 30) + ') translate(-50,-50)"><path d="M62 14C42 18 28 36 30 56c2 20 20 32 40 30 8-1 14-4 19-8C70 78 56 62 58 42c0-10 3-20 4-28z" fill="url(#gFMoon)" transform="translate(-8,0)"/></g>';
  const dropF = (x, y, s) => '<path transform="translate(' + x + ',' + y + ') scale(' + s + ')" d="M0,-6 C2,-2 4.5,0 4.5,3 a4.5,4.5 0 1 1 -9,0 C-4.5,0 -2,-2 0,-6Z" fill="url(#gFDrop)"/>';
  const dropsF = (y) => dropF(26, y, 1.2) + dropF(42, y + 6, 1.2) + dropF(58, y, 1.2) + dropF(74, y + 6, 1.2) + dropF(34, y + 15, 1) + dropF(50, y + 20, 1) + dropF(66, y + 14, 1);
  const twin = () => cloudF(34, 8, .56, 'gFBlueD') + cloudF(8, 26, .86, 'gFBlue');

  const I = {
    sun:    () => wrap(sunF(50, 50, 22)),
    moon:   () => wrap(moonF(50, 50, 32)),
    partly: () => wrap(sunF(62, 34, 16, 12) + cloudF(4, 34, .9, 'gFPeach')),
    partlyN:() => wrap(moonF(64, 34, 24) + cloudF(4, 34, .9, 'gFBlue')),
    cloudy: () => wrap(twin()),
    rain:   () => wrap(cloudF(34, 4, .56, 'gFBlueD') + cloudF(8, 20, .86, 'gFBlue') + dropsF(76)),
    partlyRain: () => wrap(sunF(66, 28, 14) + cloudF(2, 24, .78, 'gFCloud') + cloudF(54, 46, .4, 'gFCloud') +
      '<g stroke="#3a9bf2" stroke-width="3.4" stroke-linecap="round"><line x1="22" y1="82" x2="18" y2="90"/><line x1="36" y1="82" x2="32" y2="90"/><line x1="50" y1="82" x2="46" y2="90"/></g>'),
    shower: () => wrap(
      '<path d="M46 90 C24 90 10 72 16 50 C28 56 44 62 46 90Z" fill="url(#gFDropBig)"/>' +
      '<path d="M54 90 C54 70 60 52 74 38 C90 54 84 82 54 90Z" fill="url(#gFDropBig)"/>' +
      '<circle cx="18" cy="38" r="7.5" fill="url(#gFDrop)"/><circle cx="34" cy="26" r="5" fill="url(#gFDrop)"/>' +
      '<circle cx="72" cy="18" r="8.5" fill="url(#gFDrop)"/><circle cx="90" cy="30" r="5" fill="url(#gFDrop)"/><circle cx="58" cy="30" r="4" fill="url(#gFDrop)"/>'),
    storm:  () => wrap(cloudF(34, 4, .56, 'gFGray') + cloudF(8, 18, .86, 'gFGray') +
      '<polygon points="52,60 38,82 49,82 43,98 66,72 54,72 62,60" fill="url(#gFBolt)" stroke="#ffbf3c" stroke-width=".8" stroke-linejoin="round"/>'),
    snow:   () => wrap(cloudF(8, 12, .86, 'gFBlue') +
      [26, 48, 70].map((x, i) => '<g stroke="#bfe3ff" stroke-width="3" stroke-linecap="round"><line x1="' + (x - 5) + '" y1="' + (74 + (i % 2) * 8) + '" x2="' + (x + 5) + '" y2="' + (84 + (i % 2) * 8) + '"/><line x1="' + (x + 5) + '" y1="' + (74 + (i % 2) * 8) + '" x2="' + (x - 5) + '" y2="' + (84 + (i % 2) * 8) + '"/><line x1="' + x + '" y1="' + (72 + (i % 2) * 8) + '" x2="' + x + '" y2="' + (86 + (i % 2) * 8) + '"/></g>').join('')),
    fog:    () => wrap(cloudF(8, 8, .86, 'gFBlue') + '<g stroke="#9fb3cf" stroke-width="6" stroke-linecap="round"><line x1="18" y1="76" x2="80" y2="76"/><line x1="30" y1="90" x2="90" y2="90"/></g>'),
    /* stat icons */
    wind:   () => wrap(
      '<g fill="none" stroke="url(#gFWind)" stroke-width="7" stroke-linecap="round">' +
      '<path d="M16 46 C30 36 44 34 52 44 C58 52 50 60 44 54 C40 50 44 44 50 46"/>' +
      '<path d="M8 70 C28 56 52 60 70 66 C82 70 88 60 80 56 C74 53 70 60 76 62"/>' +
      '<path d="M62 40 C70 30 84 36 80 44"/></g>' +
      '<g stroke="#fff" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="30" x2="22" y2="30"/><line x1="30" y1="24" x2="40" y2="24"/><line x1="82" y1="32" x2="94" y2="32"/><line x1="86" y1="78" x2="94" y2="78"/></g>'),
    rainCloud: () => wrap(cloudF(6, 8, .88, 'gFCloudS') + dropF(24, 78, 1.5) + dropF(42, 86, 1.5) + dropF(60, 78, 1.5) + dropF(76, 86, 1.5)),
    drop:   () => wrap(
      '<path d="M50 6 C60 26 80 42 80 63 a30 30 0 1 1 -60 0 C20 42 40 26 50 6z" fill="url(#gFDropBig)"/>' +
      '<g clip-path="url(#cDropF)" fill="#fff" opacity=".4"><path d="M10 58 C24 50 34 56 46 52 C60 48 70 56 90 50 V100 H10Z"/></g>' +
      '<g clip-path="url(#cDropF)" fill="#2fa6ec" opacity=".35"><path d="M10 74 C26 66 38 72 50 68 C64 64 74 72 90 66 V100 H10Z"/></g>')
  };
  I.sun3 = I3.sun; I.cloud = I.cloudy;
  window.ICONS = I;

  /* weather code (WMO) + day/night -> flat icon */
  window.wxIcon = function (c, isDay) {
    const day = isDay !== 0;
    if (c === 0) return day ? I.sun() : I.moon();
    if (c === 1 || c === 2) return day ? I.partly() : I.partlyN();
    if (c === 3) return I.cloudy();
    if (c === 45 || c === 48) return I.fog();
    if (c >= 95) return I.storm();
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return I.snow();
    if (c === 65 || c === 67 || c === 82) return I.shower();
    if ((c >= 51 && c <= 57) || c === 80) return day ? I.partlyRain() : I.rain();
    return I.rain();
  };
})();
