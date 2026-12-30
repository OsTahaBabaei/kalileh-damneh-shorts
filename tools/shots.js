/* Shot library: every shot is f(t) -> SVG string for local time t (seconds).
 * T = the shot's duration. Characters come from Art.* so they look the same in every shot.
 */
(function (root) {
  "use strict";
  const A = root.Art;
  const { C, f, clamp, lerp, smooth, easeOut, easeIn, seg, rng, star8, starTile, cloud, curlCloud, cypress, tree, reeds, lotus, lilyPad, farBirds, stick, bubble, bang, haha, drop, star4, zipper, mountain, ripples, glints, birdV, txt, badge, windStreaks, windStreak } = A;
  const TAU = Math.PI * 2;
  const W = 1080, H = 1920;

  // animated flap phase helper: returns -1..1
  const flap = (t, hz, ph) => Math.sin((t * (hz || 1.5) + (ph || 0)) * TAU);

  // small helper: mount svg with camera wrapper. Percentage translate is relative to the cam box (1080 x h).
  function cam(body, camExpr, extraDefs, h) {
    const H2 = h || 1920;
    const expr = (camExpr || "none")
      .replace(/translate\((-?[0-9.]+)%,(-?[0-9.]+)%\)/, function (m, x, y) { return "translate(" + (parseFloat(x) * 10.8) + "px," + (parseFloat(y) * H2 / 100) + "px)"; })
      .replace(/(-?[0-9.]+)%/g, function (m, v) { return (parseFloat(v) * 10.8) + "px"; });
    return `<div class="cam" style="transform:${expr}">${A.svg(body, extraDefs, { h: H2 })}</div>`;
  }
  // soft top scrim to keep captions readable over bright art
  const scrim = (a) => `<div class="scrim" style="opacity:${a === undefined ? 0.5 : a}"></div>`;
  // full-bleed solid/gradient div background
  function divbg(css, inner) { return `<div class="bg" style="${css}">${inner || ""}</div>`; }

  // standard sky + far hills + ground strip used by pond scenes
  function pondBackdrop(t, o) {
    o = o || {};
    const skyH = o.skyH || 980;
    const waterY = o.waterY || 1080;
    const dry = o.dry || 0;           // 0 full .. 1 almost dry
    const hot = o.hot || 0;
    const skyId = o.skyId || "gSky";
    const sunX = o.sunX === undefined ? 820 : o.sunX, sunY = o.sunY === undefined ? 250 : o.sunY, sunR = o.sunR === undefined ? 110 : o.sunR;
    const wTop = lerp(waterY, waterY + 190, dry); // water surface line drops as the pond dries
    let s = "";
    // sky
    s += `<rect x="0" y="0" width="1080" height="1300" fill="url(#${skyId})"/>`;
    if (sunR) {
      s += `<circle cx="${sunX}" cy="${sunY}" r="${sunR * 2.6}" fill="url(#rHalo)" opacity="${f(0.45 + 0.5 * hot)}"/>`;
      s += `<g class="spin" style="transform-origin:${sunX}px ${sunY}px;transform:rotate(${f(t * 6)}deg)">${Array.from({ length: 12 }, (_, i) => `<path d="M ${sunX} ${sunY - sunR * 1.18} L ${sunX + 9} ${sunY - sunR * 1.5} L ${sunX + 26} ${sunY - sunR * 1.5} L ${sunX + 12} ${sunY - sunR * 1.2} Z" fill="${C.goldLight}" opacity="0.9" transform="rotate(${i * 30} ${sunX} ${sunY})"/>`).join("")}</g>`;
      s += `<circle cx="${sunX}" cy="${sunY}" r="${f(sunR * (1 + 0.03 * Math.sin(t * 2)))}" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="4" opacity="0.97"/>`;
    }
    // clouds drift
    if (!o.noClouds) {
      const cx1 = ((t * 14 + 120) % 1500) - 250, cx2 = ((t * 9 + 700) % 1500) - 250;
      s += `<g opacity="0.9">${curlCloud(cx1, 250 + 20 * Math.sin(t * 0.6), 0.95, "#fdf1d6", 0.82)}${curlCloud(cx2, 470 + 16 * Math.sin(t * 0.5 + 1), 0.7, "#f6dcc0", 0.7)}${curlCloud(cx2 + 260, 150, 0.55, "#fdf1d6", 0.6)}</g>`;
    }
    // far mountains
    s += mountain(180, waterY - 250, 560, 330, o.m1 || "#2b57b3", o.m2 || "#f2c56a", o.m3 || "#17337c");
    s += mountain(820, waterY - 210, 620, 400, o.m4 || "#1f4396", o.m2 || "#f2c56a", o.m3 || "#17337c");
    s += mountain(520, waterY - 150, 520, 220, o.m5 || "#3b6cc4", o.m2 || "#f2c56a", o.m3 || "#17337c");
    // treeline on the far bank
    s += `<g>${cypress(80, waterY + 4, 300, C.leafDark, C.leaf)}${cypress(1040, waterY + 4, 340, C.leafDark, C.leaf)}${tree(930, waterY + 6, 240, C.leafDark, C.leaf, 4)}${tree(160, waterY + 8, 190, C.leafDark, C.leaf, 9)}${cypress(320, waterY + 4, 200, "#35603a", "#4f8046")}${cypress(760, waterY + 4, 170, "#35603a", "#4f8046")}</g>`;
    // banks
    s += `<path d="M 0 ${waterY - 6} Q 120 ${waterY - 44} 250 ${waterY - 12} Q 330 ${waterY + 10} 420 ${waterY + 6} L 420 ${waterY + 300} L 0 ${waterY + 300} Z" fill="${C.leafDark}"/>`;
    s += `<path d="M 0 ${waterY + 4} Q 120 ${waterY - 30} 250 ${waterY} Q 300 ${waterY + 16} 330 ${waterY + 30} Q 180 ${waterY + 60} 0 ${waterY + 40} Z" fill="${C.leaf}"/>`;
    s += `<path d="M 1080 ${waterY - 2} Q 960 ${waterY - 40} 840 ${waterY - 14} Q 760 ${waterY + 8} 690 ${waterY + 6} L 690 ${waterY + 300} L 1080 ${waterY + 300} Z" fill="${C.leafDark}"/>`;
    s += `<path d="M 1080 ${waterY + 6} Q 960 ${waterY - 26} 840 ${waterY} Q 800 ${waterY + 14} 770 ${waterY + 30} Q 900 ${waterY + 56} 1080 ${waterY + 40} Z" fill="${C.leaf}"/>`;
    // pond water body (full) & drying
    const pondTop = waterY + 10;
    s += `<rect x="0" y="${pondTop}" width="1080" height="${H - pondTop}" fill="${dry > 0.02 ? "#d9b47a" : "url(#gWater)"}"/>`;
    if (dry > 0.02) {
      // cracked, drying mud bed revealed
      const r = rng(77);
      let cracks = "";
      for (let i = 0; i < 46; i++) {
        const x = r() * 1080, y = pondTop + r() * (H - pondTop);
        const l = 30 + r() * 70, a = (r() - 0.5) * 1.4 + (r() > 0.5 ? 0 : 1.57);
        cracks += `M ${f(x)} ${f(y)} l ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`;
      }
      s += `<g opacity="${f(clamp(dry * 1.3, 0, 1))}"><rect x="0" y="${pondTop}" width="1080" height="${H - pondTop}" fill="url(#gSand)"/><path d="${cracks}" stroke="${C.sandDark}" stroke-width="5" opacity="0.6" fill="none"/></g>`;
      // muddy shore rim
      s += `<path d="M 0 ${pondTop} L 1080 ${pondTop} L 1080 ${pondTop + 70} Q 540 ${pondTop + 130} 0 ${pondTop + 70} Z" fill="${C.sandDark}" opacity="${f(clamp(dry * 1.2, 0, 1))}"/>`;
    }
    return { s, pondTop, wTop, waterY };
  }
  // draw the shrinking water ellipse on top of dry bed
  function pondWater(t, waterY, dry, hot, cx, cy, rxFull, ryFull) {
    const dryE = easeOut(clamp(dry, 0, 1));
    const rx = lerp(rxFull, rxFull * 0.2, dryE), ry = lerp(ryFull, ryFull * 0.16, dryE);
    const cty = lerp(cy, waterY + 470, dryE);
    let s = `<defs><clipPath id="pondClip"><ellipse cx="${f(cx)}" cy="${f(cty)}" rx="${f(rx)}" ry="${f(ry)}"/></clipPath></defs>`;
    s += `<ellipse cx="${f(cx)}" cy="${f(cty + 14)}" rx="${f(rx + 22)}" ry="${f(ry + 18)}" fill="${C.sandDark}" opacity="0.75"/>`;
    s += `<ellipse cx="${f(cx)}" cy="${f(cty)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#gWater)"/>`;
    // reflections + ripples clipped to water
    let inner = `<ellipse cx="${f(cx - rx * 0.3)}" cy="${f(cty - ry * 0.35)}" rx="${f(rx * 0.5)}" ry="${f(ry * 0.3)}" fill="#bff0e4" opacity="0.35"/>`;
    inner += glints(cx, cty, rx * 0.8, ry * 0.65, t, 9, 5);
    inner += `<g>${ripples(cx - rx * 0.2, cty + ry * 0.1, rx * 0.42, ry * 0.3, 3, t)}${ripples(cx + rx * 0.3, cty - ry * 0.05, rx * 0.3, ry * 0.22, 3, t + 0.4)}</g>`;
    if (dry > 0.55) {
      // fish in the last puddle
      const fx = cx + Math.sin(t * 1.3) * rx * 0.22, fy = cty + Math.cos(t * 0.9) * ry * 0.18;
      inner += `<g transform="translate(${f(fx)} ${f(fy)}) rotate(${f(Math.cos(t * 1.3) * 24)} )"><path d="M -26 0 Q 0 -16 26 0 Q 0 16 -26 0 Z" fill="${C.terracotta}" stroke="${C.ink}" stroke-width="4"/><path d="M 24 0 L 42 -14 L 38 0 L 42 14 Z" fill="${C.terracotta}" stroke="${C.ink}" stroke-width="4"/><circle cx="-10" cy="-3" r="3" fill="${C.ink}"/></g>`;
    }
    s += `<g clip-path="url(#pondClip)">${inner}</g>`;
    // lotus pads / lotus near edges (float on water)
    const padY = cty + ry * 0.42;
    s += lilyPad(cx - rx * 0.62, padY, 1.25 + 0.06 * Math.sin(t * 1.4), C.leaf) + lilyPad(cx + rx * 0.6, padY + 20, 1.0 + 0.06 * Math.sin(t * 1.4 + 1.2), "#4f8046");
    s += `<g transform="translate(0 ${f(Math.sin(t * 1.6) * 5)})">${lotus(cx - rx * 0.62 - 6, padY - 10, 0.95, C.rose, "#f3b3a2")}</g>`;
    s += `<g transform="translate(0 ${f(Math.sin(t * 1.6 + 1) * 5)})">${lotus(cx + rx * 0.6 + 10, padY + 12, 0.7, C.goldLight, C.rose)}</g>`;
    return s;
  }

  // =====================================================================
  //  SHOTS
  // =====================================================================
  const SHOTS = {};

  // 01 pond_wide — twilight establishing: sky with big moon-sun, mountains, full pond, tiny three friends, 3 birds pass, slow push-in
  SHOTS.pond_wide = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gDusk)"/>`;
    // big low sun-gold disc
    s += `<circle cx="560" cy="560" r="470" fill="url(#rHalo)" opacity="0.8"/><circle cx="560" cy="560" r="250" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    // layering clouds
    const c1 = 200 + t * 18, c2 = 760 - t * 12;
    s += curlCloud(c1 % 1400, 300 + 10 * Math.sin(t), 1.25, "#17337c", 0.85) + curlCloud(c2, 430 + 8 * Math.sin(t + 1), 1.0, "#2a4a96", 0.85) + curlCloud(930, 250, 0.8, "#f2b45e", 0.75);
    // far mountain ranges (lapis silhouettes)
    s += mountain(180, 1010, 640, 430, "#1a3a86", "#f0a95a", "#12296a") + mountain(820, 1000, 700, 520, "#16337a", "#f0a95a", "#0f2460") + mountain(500, 1000, 620, 300, "#2b57b3", "#f6c97a", "#1a3a86") + mountain(1010, 1010, 420, 330, "#1f4396", "#f0a95a", "#12296a");
    // tiny village on the far bank (distant, right side)
    s += `<g opacity="0.95"><rect x="640" y="988" width="120" height="26" fill="${C.mud}"/><path d="M 660 988 C 660 956 730 956 730 988 Z" fill="${C.turquoise}"/><rect x="760" y="982" width="86" height="32" fill="${C.mudDark}"/><rect x="752" y="972" width="102" height="14" fill="${C.turquoise}"/><rect x="700" y="978" width="16" height="26" fill="${C.mud}"/></g>`;
    // treeline along the bank
    let line = "";
    const r = rng(4);
    for (let i = 0; i < 16; i++) { const x = i * 72 + r() * 20; const h = 110 + r() * 150; line += (i % 3 === 1 ? cypress(x, 1012, h, "#0f2a66", "#1b3f8f") : tree(x, 1012, h, "#0f2a66", "#1b3f8f", i + 2)); }
    s += `<g opacity="0.9">${line}</g>`;
    // pond (fills lower half) with the sun's reflection
    s += `<rect x="0" y="1000" width="1080" height="920" fill="url(#gDeep)"/>`;
    s += `<path d="M 0 1000 L 1080 1000 L 1080 1070 Q 900 1090 760 1060 Q 540 1030 320 1070 Q 140 1090 0 1060 Z" fill="#0f2a66"/>`;
    // sun reflection shimmer
    for (let i = 0; i < 9; i++) {
      const yy = 1030 + i * 42, ww = 300 - i * 22 + Math.sin(t * 2 + i) * 26, xx = 560 + Math.sin(t * 1.4 + i * 0.9) * 22;
      s += `<rect x="${f(xx - ww / 2)}" y="${yy}" width="${f(ww)}" height="${f(14 - i * 0.6)}" rx="7" fill="${i < 4 ? "#f9c35a" : "#e88a45"}" opacity="${f(0.75 - i * 0.06)}"/>`;
    }
    s += glints(540, 1300, 440, 220, t, 12, 9, "#f9db84");
    s += `<g>${ripples(300, 1180, 170, 30, 3, t)}${ripples(800, 1240, 150, 26, 3, t + 0.5)}</g>`;
    // foreground bank silhouette (bottom corners) + reeds swaying
    s += `<path d="M 0 1520 Q 70 1360 150 1500 Q 210 1610 250 1920 L 0 1920 Z" fill="#0a1d52"/><path d="M 1080 1560 Q 1010 1400 930 1520 Q 880 1640 840 1920 L 1080 1920 Z" fill="#0a1d52"/>`;
    const sway = `<g transform="rotate(${f(Math.sin(t * 1.5) * 4)} 110 1560)">${reeds(110, 1560, 330, 6, 3, "#0a1d52")}</g><g transform="rotate(${f(Math.sin(t * 1.4 + 1) * 4)} 960 1600)">${reeds(960, 1600, 360, 6, 8, "#0a1d52")}</g>`;
    s += sway;
    s += `<g transform="translate(${f(Math.sin(t * 1.6) * 6)} 0)">${lotus(250, 1700, 2.1, C.rose, "#f3b3a2")}</g>${lilyPad(220, 1740, 2.2, "#2e6a5a")}${lilyPad(330, 1780, 1.5, "#2e6a5a")}`;
    // three friends on the foreground-left bank, small, facing the pond (right)
    s += `<g transform="rotate(${f(Math.sin(t * 1.5) * 3)} 110 1560)">${reeds(176, 1760, 210, 4, 5, "#0a1d52")}</g>`;
    s += A.turtleAt(300, 1640, 0.36, 0, { eyes: "happy" });
    s += A.duckAt(430, 1560, 0.34, -8, { wing: 0.5 + 0.1 * flap(t, 0.9), eyes: "open", drake: 1 }, false);
    s += A.duckAt(560, 1500, 0.3, -12, { wing: 0.4 + 0.1 * flap(t, 0.9, 0.4), eyes: "open" }, false);
    // far birds crossing the sky
    let bs = "";
    for (let i = 0; i < 4; i++) { const bx = ((t * 150 + i * 46 + 80) % 1500) - 200; bs += birdV(bx, 620 + i * 24 - (i % 2) * 18, 1.3 - i * 0.12, Math.sin(t * 6 + i), "#0c1c4d"); }
    s += bs;
    const camS = 1.06 + 0.1 * smooth(t / T);
    return cam(s, `translate(-50%,-54%) scale(${f(camS * 100) / 100})`, `<linearGradient id="gDusk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#13266a"/><stop offset="0.5" stop-color="#3b3f8f"/><stop offset="1" stop-color="#e08a48"/></linearGradient>`);
  };

  // 02 pond_intro — mid shot: big turtle on the bank + two ducks, lotus, ripples, soft pan
  SHOTS.pond_intro = function (t, T) {
    const bd = pondBackdrop(t, { waterY: 900, sunX: 190, sunY: 230, sunR: 96 });
    let s = bd.s;
    s += pondWater(t, 900, 0, 0, 560, 1400, 560, 300);
    // stone seat on the right bank for the turtle
    s += `<path d="M 600 1180 Q 700 1100 860 1110 Q 1000 1120 1080 1180 L 1080 1420 L 600 1420 Z" fill="${C.leafDark}"/><path d="M 600 1180 Q 700 1100 860 1110 Q 1000 1120 1080 1180 Q 980 1210 840 1200 Q 700 1190 600 1180 Z" fill="${C.leaf}"/>`;
    s += `<g transform="translate(0 ${f(Math.sin(t * 1.7) * 4)})">${A.turtleAt(790, 1005, 0.98, 0, { eyes: "happy", mouth: 0.12 + 0.1 * Math.sin(t * 2.2), smile: 1 })}</g>`;
    // the two ducks standing at the water edge facing the turtle
    const nod = Math.sin(t * 2.4) * 5;
    s += A.duckAt(250, 1320, 1.0, nod * 0.3, { wing: 0.6 + 0.15 * flap(t, 0.8), eyes: "happy", drake: 1 }, false);
    s += A.duckAt(470, 1470, 0.95, nod * 0.25, { wing: 0.5 + 0.15 * flap(t, 0.8, 0.5), eyes: "open" }, false);
    // reeds foreground corners
    s += `<g transform="rotate(${f(Math.sin(t * 1.4) * 3)} 40 1920)">${reeds(40, 1920, 300, 5, 2, "#123a3a")}</g>`;
    s += lotus(130, 1770, 1.3) + lilyPad(190, 1800, 1.5, "#2e7a70");
    const camS = 1.0 + 0.06 * smooth(t / T);
    return cam(s, `translate(calc(-540px + ${f(16 * t)}px),-1075.2px) scale(${f(camS * 100) / 100})`);
  };

  // 03 years_friends — hopscotch through the seasons: "years" ribbon + 4 season vignettes (spring/summer/autumn/winter) sliding past
  SHOTS.years_friends = function (t, T) {
    // continuous ribbon of the pond across years. We sweep 4 seasons in 4 quarters.
    const seasons = [
      { name: "بهار", sky: ["#2f63bd", "#8fc3e6"], leaf: ["#5f8a4a", "#86b05f"], hill: "#7fae5c", petal: C.rose },
      { name: "تابستان", sky: ["#17337c", "#e3904a"], leaf: ["#3d6535", "#86b05f"], hill: "#c9a24a", petal: C.gold },
      { name: "پاییز", sky: ["#3a3f8f", "#f2a35c"], leaf: ["#b2531f", "#e8ad35"], hill: "#b56a2a", petal: C.terracotta },
      { name: "زمستان", sky: ["#1c2c66", "#8fa6d9"], leaf: ["#6b82a8", "#c9d8f0"], hill: "#e4ecf8", petal: "#ffffff" },
    ];
    const q = clamp(t / T, 0, 0.9999) * 4;
    const i = Math.floor(q), fr = q - i;
    const a = seasons[i], b = seasons[(i + 1) % 4];
    const mix = (c1, c2) => c1; // keep flat colors; do a wipe instead
    const wipeX = easeIn(clamp((fr - 0.62) / 0.38, 0, 1)) * 1080; // next season wipes in from the left late in each quarter
    function sceneOf(se, idx) {
      const w = (seasons && idx) || 0;
      let s = `<rect width="1080" height="1920" fill="url(#gSeason${idx})"/>`;
      s += `<circle cx="820" cy="260" r="230" fill="url(#rHalo)" opacity="${idx === 3 ? 0.35 : 0.85}"/><circle cx="820" cy="260" r="${idx === 2 ? 96 : 88}" fill="${idx === 3 ? "#e8eefc" : "url(#rSun)"}" stroke="${idx === 3 ? "#8fa6d9" : C.goldDeep}" stroke-width="5"/>`;
      s += mountain(200, 1120, 640, 420, idx === 3 ? "#5d77b0" : (idx === 2 ? "#7a3f5c" : "#1f4396"), idx === 3 ? "#e8eefc" : "#f2c56a", idx === 3 ? "#3d5a99" : "#17337c");
      s += mountain(840, 1120, 680, 500, idx === 3 ? "#4a669f" : (idx === 2 ? "#8a3f3f" : "#2b57b3"), idx === 3 ? "#f4f7ff" : "#f6c97a", idx === 3 ? "#34508f" : "#1a3a86");
      const tl = idx === 3 ? ["#6b82a8", "#c9d8f0"] : se.leaf;
      s += cypress(90, 1150, 330, tl[0], tl[1]) + cypress(1010, 1150, 360, tl[0], tl[1]) + tree(940, 1140, 260, tl[0], tl[1], 3) + tree(170, 1150, 200, tl[0], tl[1], 7);
      if (idx === 3) { s += `<path d="M 0 1150 Q 540 1080 1080 1150 L 1080 1920 L 0 1920 Z" fill="#eef3fc"/><path d="M 0 1420 Q 400 1360 1080 1480 L 1080 1920 L 0 1920 Z" fill="#dfe8f7"/>`; }
      else { s += `<path d="M 0 1150 Q 540 1080 1080 1150 L 1080 1920 L 0 1920 Z" fill="${se.hill}"/>`; s += `<ellipse cx="540" cy="1430" rx="470" ry="130" fill="url(#gWater)" opacity="${idx === 2 ? 0.85 : 1}"/>`; s += glints(540, 1430, 380, 100, t + idx * 3, 8, 5 + idx); }
      return s;
    }
    // defs for each season's sky
    const defs = `<linearGradient id="gSeason0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f63bd"/><stop offset="1" stop-color="#9fd0e8"/></linearGradient>
      <linearGradient id="gSeason1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17337c"/><stop offset="1" stop-color="#f0a04a"/></linearGradient>
      <linearGradient id="gSeason2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f8f"/><stop offset="1" stop-color="#f2a35c"/></linearGradient>
      <linearGradient id="gSeason3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2c66"/><stop offset="1" stop-color="#a9bde6"/></linearGradient>`;
    let s = sceneOf(a, i);
    // falling petals/leaves/snow
    const rr = rng(31 + i);
    for (let k = 0; k < 16; k++) {
      const px = (rr() * 1080 + t * (40 + rr() * 60)) % 1080, py = (rr() * 1300 + t * (70 + rr() * 80)) % 1150;
      if (i === 3) s += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(5 + rr() * 6)}" fill="#fff" opacity="0.85"/>`;
      else s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="11" ry="6" fill="${a.petal}" opacity="0.8" transform="rotate(${f(t * 90 + k * 40)} ${f(px)} ${f(py)})"/>`;
    }
    // the three friends in the middle (always together)
    const hop = Math.abs(Math.sin(t * 3.2)) * 26;
    const trio = `<g transform="translate(0 ${f(-hop)})">${A.duckAt(318, 1390, 0.66, -6, { wing: 0.3 + 0.5 * flap(t, 1.4), eyes: "happy", drake: 1 }, false)}${A.turtleAt(540, 1440, 0.64, 0, { eyes: "happy", smile: 1 })}${A.duckAt(762, 1390, 0.66, 6, { wing: 0.3 + 0.5 * flap(t, 1.4, 0.5), eyes: "happy" }, true)}</g>`;
    s += trio;
    // season name seal (top centre)
    const names = ["بهار", "تابستان", "پاییز", "زمستان"];
    s += `<g transform="translate(540 330)"><rect x="-190" y="-76" width="380" height="140" rx="70" fill="${C.lapisDeep}" stroke="${C.gold}" stroke-width="6" opacity="0.92"/>${txt(0, 26, names[i], 82, C.goldLight)}</g>`;
    // next season wipes in
    if (wipeX > 1) {
      s += `<defs><clipPath id="wipeClip"><rect x="0" y="0" width="${f(wipeX)}" height="1920"/></clipPath></defs><g clip-path="url(#wipeClip)">${sceneOf(b, (i + 1) % 4)}${trio}<g transform="translate(540 330)"><rect x="-190" y="-76" width="380" height="140" rx="70" fill="${C.lapisDeep}" stroke="${C.gold}" stroke-width="6" opacity="0.92"/>${txt(0, 26, names[(i + 1) % 4], 80, C.goldLight)}</g></g>`;
    }
    // weaving "years" dots along the bottom
    let dots = "";
    for (let k = 0; k < 9; k++) { const on = k <= Math.floor(t / T * 8.99) ? 1 : 0.25; dots += `<circle cx="${180 + k * 90}" cy="1640" r="13" fill="${on === 1 ? C.gold : "#000"}" opacity="${on}" stroke="${C.ink}" stroke-width="4"/>`; }
    s += `<g>${dots}</g>`;
    return cam(s, `translate(-50%,-50%) scale(${f((1.04 + 0.03 * Math.sin(t * 0.8)) * 100) / 100})`, defs);
  };

  // 04 drought_sun — harsh summer: sun blazes, heat haze, no rain, ducks look up, water recedes visibly; slow zoom out
  SHOTS.drought_sun = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gHot)"/>`;
    const sunY = 500;
    s += `<circle cx="540" cy="${sunY}" r="560" fill="url(#rHalo)" opacity="${f(0.65 + 0.25 * Math.sin(t * 3))}"/>`;
    s += `<g class="spin" style="transform-origin:540px ${sunY}px;transform:rotate(${f(t * 14)}deg)">${Array.from({ length: 16 }, (_, i) => `<path d="M 540 ${sunY - 250} L 556 ${sunY - 350} L 580 ${sunY - 350} L 560 ${sunY - 252} Z" fill="${C.goldLight}" opacity="0.95" transform="rotate(${i * 22.5} 540 ${sunY})"/>`).join("")}</g>`;
    s += `<circle cx="540" cy="${sunY}" r="${f(212 + 6 * Math.sin(t * 3))}" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="6"/>`;
    // wavy heat lines rising
    for (let i = 0; i < 5; i++) { const x = 180 + i * 180, ph = (t * 0.9 + i * 0.2) % 1; s += `<path d="M ${x} ${f(820 - ph * 220)} q 18 -24 0 -48 q -18 -24 0 -48 q 18 -24 0 -48" stroke="#fff3c4" stroke-width="7" fill="none" opacity="${f((1 - ph) * 0.55)}" stroke-linecap="round"/>`; }
    // clouds refusing to rain: 3 hot clouds drifting away, dry with little suns
    const cxx = 120 + t * 22;
    s += `<g opacity="0.95">${cloud(cxx, 760, 0.9, "#f6d9a8", 0.95)}${cloud(cxx + 420, 840, 0.7, "#f2c98c", 0.9)}</g>`;
    s += `<g transform="translate(${f(cxx)} 760)">${Array.from({ length: 3 }, (_, i) => `<circle cx="${-50 + i * 50}" cy="6" r="14" fill="${C.gold}" stroke="${C.goldDeep}" stroke-width="4"/>`).join("")}</g>`;
    // far hills (parched)
    s += mountain(200, 1230, 620, 300, "#b8743a", "#f2c56a", "#8f4f2a") + mountain(860, 1230, 680, 360, "#c2532f", "#f6c97a", "#8f3f22") + mountain(540, 1220, 520, 190, "#d98e3a", "#f9db84", "#a8672a");
    // tree line, some leaves falling
    s += tree(120, 1250, 250, "#6f5a2a", "#c9a24a", 3) + tree(980, 1250, 230, "#6f5a2a", "#c9a24a", 8);
    for (let k = 0; k < 5; k++) { const ph = (t * 0.5 + k * 0.21) % 1; s += `<ellipse cx="${f(120 + 60 + ph * 90 + Math.sin(ph * 9) * 30)}" cy="${f(1050 + ph * 380)}" rx="11" ry="6" fill="${C.ochre}" transform="rotate(${f(ph * 600)} ${f(120 + 60 + ph * 90 + Math.sin(ph * 9) * 30)} ${f(1050 + ph * 380)})"/>`; }
    // ground & shrinking pond seen from the bank
    s += `<path d="M 0 1250 L 1080 1250 L 1080 1920 L 0 1920 Z" fill="url(#gSand)"/>`;
    const dry = 0.25 + 0.5 * smooth(t / T);
    const wTop = lerp(1330, 1560, dry), rx = lerp(520, 330, dry), ry = lerp(150, 60, dry);
    const r = rng(12); let cracks = "";
    for (let i = 0; i < 34; i++) { const x = r() * 1080, y = 1280 + r() * 560, l = 30 + r() * 70, a = (r() - 0.5) * 1.5 + (r() > 0.5 ? 0 : 1.57); cracks += `M ${f(x)} ${f(y)} l ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`; }
    s += `<path d="${cracks}" stroke="${C.sandDark}" stroke-width="6" opacity="0.7" fill="none"/>`;
    s += `<ellipse cx="540" cy="${f(wTop + 8)}" rx="${f(rx + 40)}" ry="${f(ry + 26)}" fill="${C.sandDark}"/>`;
    s += `<defs><clipPath id="dwP"><ellipse cx="540" cy="${f(wTop)}" rx="${f(rx)}" ry="${f(ry)}"/></clipPath></defs><ellipse cx="540" cy="${f(wTop)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#gWater)"/><g clip-path="url(#dwP)">${glints(540, wTop, rx * 0.8, ry * 0.6, t, 6, 3)}</g>`;
    // gasping ducks near the puddle, looking up at the sky
    const bob = Math.sin(t * 3) * 5;
    s += A.duckAt(210, 1500 + bob * 0.4, 0.95, -10, { wing: 0.1, eyes: "sad", mouth: 0.5 + 0.2 * Math.sin(t * 5), drake: 1 }, false);
    s += A.duckAt(870, 1520 - bob * 0.4, 0.95, 10, { wing: 0.0, eyes: "sad", mouth: 0.4 + 0.2 * Math.sin(t * 5 + 1) }, true);
    // sweat drops
    s += `<g>${drop(250, 1300 + ((t * 60) % 60), 0.8, C.turquoiseLight)}${drop(810, 1310 + ((t * 60 + 30) % 60), 0.8, C.turquoiseLight)}</g>`;
    return cam(s, `translate(-50%,-50%) scale(${f((1.12 - 0.07 * smooth(t / T)) * 100) / 100})`);
  };

  // 05 dry_pond_top — TOP shot: cracked pond bed, tiny puddle with a fish, turtle walking around it, cracks spreading, shadow creep
  SHOTS.dry_pond_top = function (t, T) {
    const k = smooth(t / T);
    let s = `<rect width="1080" height="1920" fill="url(#gSand)"/>`;
    // concentric strata rings of the old pond
    for (let i = 0; i < 5; i++) s += `<circle cx="540" cy="1000" r="${f(880 - i * 150 - 50 * k)}" fill="none" stroke="${C.sandDark}" stroke-width="10" opacity="${f(0.25 + i * 0.06)}"/>`;
    s += `<circle cx="540" cy="1000" r="${f(460)}" fill="#d2a868" opacity="0.55"/>`;
    // drying puddle
    const pr = lerp(250, 150, k);
    s += `<ellipse cx="540" cy="1010" rx="${f(pr + 30)}" ry="${f(pr * 0.86 + 30)}" fill="${C.sandDark}"/>`;
    s += `<defs><clipPath id="topP"><ellipse cx="540" cy="1010" rx="${f(pr)}" ry="${f(pr * 0.86)}"/></clipPath></defs><ellipse cx="540" cy="1010" rx="${f(pr)}" ry="${f(pr * 0.86)}" fill="url(#gWater)"/>`;
    s += `<g clip-path="url(#topP)">${glints(540, 1010, pr * 0.8, pr * 0.7, t, 7, 4)}${ripples(540, 1010, pr * 0.7, pr * 0.6, 2, t)}<g transform="translate(${f(540 + Math.sin(t * 2.2) * pr * 0.4)} ${f(1010 + Math.cos(t * 2.2) * pr * 0.3)}) rotate(${f(Math.cos(t * 2.2) * 50)})"><path d="M -34 0 Q 0 -20 34 0 Q 0 20 -34 0 Z" fill="${C.terracotta}" stroke="${C.ink}" stroke-width="5"/><path d="M 32 0 L 56 -18 L 50 0 L 56 18 Z" fill="${C.terracotta}" stroke="${C.ink}" stroke-width="5"/><circle cx="-12" cy="-4" r="4" fill="${C.ink}"/></g></g>`;
    // cracks radiating outward, growing with t
    const r = rng(9);
    let cr = "";
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU, r0 = pr + 40 + r() * 60, len = (120 + r() * 280) * (0.35 + 0.65 * k);
      const x0 = 540 + Math.cos(a) * r0, y0 = 1010 + Math.sin(a) * r0 * 0.86;
      const x1 = 540 + Math.cos(a) * (r0 + len), y1 = 1010 + Math.sin(a) * (r0 + len) * 0.86;
      const mx = (x0 + x1) / 2 + (r() - 0.5) * 40, my = (y0 + y1) / 2 + (r() - 0.5) * 40;
      cr += `M ${f(x0)} ${f(y0)} L ${f(mx)} ${f(my)} L ${f(x1)} ${f(y1)}`;
    }
    s += `<path d="${cr}" stroke="${C.mudDark}" stroke-width="8" fill="none" stroke-linejoin="round" opacity="0.8"/>`;
    // scatter of dry leaves & pebbles
    const r2 = rng(4);
    for (let i = 0; i < 14; i++) { const a = r2() * TAU, d = 420 + r2() * 380; s += `<ellipse cx="${f(540 + Math.cos(a) * d)}" cy="${f(1010 + Math.sin(a) * d * 0.86)}" rx="12" ry="7" fill="${i % 2 ? C.ochre : C.sandDark}" opacity="0.8" transform="rotate(${f(a * 57)} ${f(540 + Math.cos(a) * d)} ${f(1010 + Math.sin(a) * d * 0.86)})"/>`; }
    // turtle walking a slow circle (top view)
    const ang = -0.6 + t * 0.85;
    const tx = 540 + Math.cos(ang) * 330, ty = 1010 + Math.sin(ang) * 250;
    const rot = (Math.atan2(Math.cos(ang) * 250, -Math.sin(ang) * 330) * 180 / Math.PI) + 90 + 180 - 180;
    s += `<ellipse cx="${f(tx + 16)}" cy="${f(ty + 22)}" rx="150" ry="170" fill="#000" opacity="0.18" transform="rotate(${f(rot)} ${f(tx + 16)} ${f(ty + 22)})"/>`;
    s += A.turtleTop(tx, ty, 1.0, rot);
    // long hot shadow band sweeping slowly across the bed
    const shx = lerp(-500, 800, (t / T));
    s += `<path d="M ${f(shx)} 0 L ${f(shx + 260)} 0 L ${f(shx + 80)} 1920 L ${f(shx - 180)} 1920 Z" fill="${C.lapisDeep}" opacity="0.10"/>`;
    // heat shimmer on top corner
    s += `<circle cx="980" cy="120" r="330" fill="url(#rHalo)" opacity="0.45"/>${cloud(940 - t * 30, 120, 0.55, "#f6d9a8", 0.8)}`;
    const camS = 1.0 + 0.08 * k;
    return cam(s, `translate(-50%,-52%) rotate(${f(lerp(-4, 3, k))}deg) scale(${f(camS * 100) / 100})`);
  };

  // 06 ducks_decide — medium close: the two ducks look sad, look at each other, nod; a small cloud puff
  SHOTS.ducks_decide = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gGreyBlue)"/>`;
    s += `<circle cx="540" cy="560" r="640" fill="url(#rHalo)" opacity="0.25"/>`;
    s += mountain(160, 1330, 700, 430, "#2b4a8c", "#e0b07a", "#1b3470") + mountain(900, 1330, 760, 500, "#24407e", "#e0b07a", "#16295e") + mountain(520, 1320, 600, 250, "#3b5ea6", "#e6bd8a", "#24407e");
    s += `<rect x="0" y="1320" width="1080" height="600" fill="url(#gSand)"/>`;
    s += tree(110, 1340, 280, "#5a6a3a", "#9a8a4a", 3) + cypress(990, 1340, 330, "#4a5a3a", "#7a7a44");
    // little dry pond bottom
    s += `<ellipse cx="560" cy="1700" rx="420" ry="90" fill="${C.sandDark}" opacity="0.8"/>`;
    // two ducks, big, facing each other slightly; nodding & gesturing towards the sky
    const look = smooth(seg(t, 0.15 * T, 0.35 * T));
    const nod1 = Math.sin(t * 2.6) * 6 * look;
    const go = smooth(seg(t, 0.42 * T, 0.6 * T)); // "we must go" lift-off gesture
    const hov = easeOut(go) * 34 + Math.sin(t * 9) * 6 * go;
    s += `<ellipse cx="320" cy="1560" rx="210" ry="34" fill="#000" opacity="${f(0.2 * (1 - hov / 60))}"/>`;
    s += A.duckAt(290, 1450 - hov, 1.5, -6 * go + nod1 * 0.3, { wing: 0.15 + 0.7 * go * flap(t, 2.2), eyes: go > 0.3 ? "open" : "sad", mouth: 0.25 * (0.5 + 0.5 * Math.sin(t * 5)), drake: 1 }, false);
    s += `<ellipse cx="760" cy="1590" rx="200" ry="32" fill="#000" opacity="${f(0.2 * (1 - hov / 70))}"/>`;
    s += A.duckAt(790, 1490 - hov * 0.8, 1.42, 8 * go - nod1 * 0.25, { wing: 0.1 + 0.65 * go * flap(t, 2.2, 0.4), eyes: go > 0.3 ? "open" : "sad", mouth: 0.2 * (0.5 + 0.5 * Math.cos(t * 5)) }, true);
    // tears welling on drake
    s += `<g opacity="${f(0.8 * (1 - go))}">${drop(430, 1230 + ((t * 50) % 70), 1.0, C.turquoiseLight)}${drop(650, 1280 + ((t * 50 + 30) % 70), 0.9, C.turquoiseLight)}</g>`;
    // tiny dust puff rising behind them ("فکری کردند")
    const ph = (t * 1.4) % 1;
    s += `<g opacity="${f((1 - ph) * 0.7 * look)}">${cloud(540 + Math.sin(t * 2) * 30, 1100 - ph * 60, 0.45, "#f6dcc0", 0.8)}</g>`;
    return cam(s, `translate(calc(-540px + ${f(13 * t)}px),-960px) scale(${f((1.02 + 0.06 * smooth(t / T)) * 100) / 100})`);
  };

  // 07 farewell — the two ducks fly off left rising; turtle on the bank reaches out, tears; wind; long shot
  SHOTS.farewell = function (t, T) {
    const bd = pondBackdrop(t, { waterY: 1020, sunX: 860, sunY: 300, sunR: 86, skyId: "gDusk", hot: 0.2 });
    let s = bd.s;
    s += pondWater(t, 1020, 0.35, 0.3, 560, 1470, 540, 270);
    // bank foreground
    s += `<path d="M 0 1320 Q 260 1250 540 1300 Q 820 1250 1080 1330 L 1080 1920 L 0 1920 Z" fill="${C.leafDark}"/><path d="M 0 1320 Q 260 1250 540 1300 Q 820 1250 1080 1330 Q 820 1300 540 1350 Q 260 1300 0 1362 Z" fill="${C.leaf}"/>`;
    // wispy wind
    s += windStreak(t, 5, 240, 900, "#fff6dc", 5, 0.55, -1);
    // ducks flying away toward upper-left, getting smaller; wing flap
    for (let i = 0; i < 2; i++) {
      const p = easeOut(clamp(t / T + i * 0.03, 0, 1));
      const dx = lerp(470 + i * 120, -120 - i * 130, p), dy = lerp(1120 - i * 30, 430 - i * 90, p) - Math.sin(p * Math.PI) * 120;
      const sc = lerp(1.05, 0.5, p);
      s += A.duckAt(dx, dy, sc, lerp(-14, -38, p), { wing: flap(t, 3.2, i * 0.45), eyes: "sad", mouth: 0.25 * (i === 0 ? 1 : 0), drake: i === 0 }, true);
    }
    // turtle below reaching up with one flipper, sad, tears
    const reach = 0.5 + 0.5 * Math.sin(t * 3.2);
    s += `<g transform="rotate(${f(-6 - 5 * Math.sin(t * 2.2))} 760 1380)">${A.turtleAt(760, 1310, 0.9, 0, { eyes: "sad", tears: 1, mouth: 0.25 + 0.15 * reach })}</g>`;
    for (let i = 0; i < 3; i++) { const ph = (t * 0.9 + i * 0.33) % 1; s += drop(820 + i * 22, 1190 + ph * 110, 0.9 * (1 - ph * 0.3), C.turquoiseLight, -20); }
    s += `<g opacity="0.7">${windStreak(t + 2, 3, 1200, 1700, "#fff6dc", 8, 0.4, -1)}</g>`;
    return cam(s, `translate(calc(-540px - ${f(20 * t)}px),-998px) scale(${f((1.04 + 0.05 * smooth(t / T)) * 100) / 100})`);
  };

  // 08 turtle_plea — close on the turtle, pleading; speech cloud "تنها نگذارید!"; tears; slow push in
  SHOTS.turtle_plea = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gGreyBlue)"/>`;
    s += `<circle cx="540" cy="900" r="620" fill="url(#rHalo)" opacity="0.22"/>`;
    s += mountain(140, 1180, 640, 330, "#2b4a8c", "#e0b07a", "#1b3470") + mountain(940, 1180, 720, 400, "#24407e", "#e0b07a", "#16295e");
    s += cypress(110, 1200, 300, "#3d4f8a", "#5870b0") + cypress(985, 1200, 320, "#3d4f8a", "#5870b0");
    s += `<rect x="0" y="1180" width="1080" height="740" fill="url(#gSand)"/>`;
    s += `<ellipse cx="540" cy="1700" rx="520" ry="120" fill="${C.sandDark}" opacity="0.7"/>`;
    const sob = Math.sin(t * 7) * 4;
    const plea = 0.45 + 0.4 * Math.max(0, Math.sin(t * 4.2));
    s += `<g transform="translate(0 ${f(sob)})">${A.turtleAt(540, 1380, 2.25, 0, { eyes: "sad", tears: 1, mouth: plea, smile: 0 })}</g>`;
    // tear streams
    for (let i = 0; i < 2; i++) { for (let k = 0; k < 3; k++) { const ph = (t * 0.85 + k * 0.33 + i * 0.15) % 1; s += drop(540 - 175 + i * 350 * 0.0 + (i === 0 ? -175 : 175) * 0.95, 1240 + ph * 240, 1.25 * (1 - ph * 0.25), C.turquoiseLight); } }
    // pleading flippers wiggle: little motion lines near flippers
    for (let i = 0; i < 2; i++) { const sx = i === 0 ? 330 : 750; const o = 0.5 + 0.5 * Math.sin(t * 9 + i); s += `<path d="M ${sx - 40} 1560 q -14 30 0 60 M ${sx + 40} 1560 q 14 30 0 60" stroke="${C.cream}" stroke-width="7" fill="none" stroke-linecap="round" opacity="${f(0.35 + 0.5 * o)}"/>`; }
    // speech bubble appears with "تنها نگذارید!"
    const pop = easeOut(seg(t, 0.34 * T, 0.44 * T));
    if (pop > 0.01) {
      const sx = 0.5 + 0.5 * Math.sin(t * 5) * 0.06;
      s += `<g transform="translate(540 ${f(360 - 30 * Math.sin(t * 3))}) scale(${f((0.6 + 0.4 * pop) * sx * 100) / 100})" opacity="${f(pop)}">${bubble(0, 0, 1.2, C.cream, C.ink, "تنها نگذارید!", C.ink, 60)}</g>`;
    }
    return cam(s, `translate(-50%,-54%) scale(${f((1.0 + 0.09 * smooth(t / T)) * 100) / 100})`);
  };

  // 09 turtle_alone — wide: tiny turtle on the cracked empty pond bed, long shadow, wind, sad; slow zoom out
  SHOTS.turtle_alone = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gGreyBlue)"/>`;
    s += `<circle cx="820" cy="330" r="300" fill="url(#rHalo)" opacity="0.35"/><circle cx="820" cy="330" r="80" fill="#f3d9a0" opacity="0.9"/>`;
    s += curlCloud(((t * 16) + 300) % 1500 - 200, 300, 0.9, "#2a3a78", 0.8) + curlCloud(((t * 10) + 900) % 1500 - 200, 470, 0.7, "#3a4a88", 0.75);
    s += mountain(180, 1120, 700, 420, "#2b4a8c", "#d9a97a", "#1b3470") + mountain(860, 1120, 760, 500, "#24407e", "#d9a97a", "#16295e") + mountain(520, 1110, 560, 200, "#3b5ea6", "#e0b488", "#24407e");
    s += tree(110, 1140, 250, "#5a5a3a", "#a08a4a", 3) + cypress(990, 1140, 320, "#4a5a3a", "#7a7a44");
    // dried pond bed as huge cracked bowl seen from above-front
    s += `<rect x="0" y="1110" width="1080" height="810" fill="url(#gSand)"/>`;
    s += `<ellipse cx="540" cy="1500" rx="520" ry="330" fill="#d2a868"/>`;
    s += `<ellipse cx="540" cy="1500" rx="520" ry="330" fill="none" stroke="${C.sandDark}" stroke-width="16"/>`;
    const r = rng(15); let cr = "";
    for (let i = 0; i < 60; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.9; const x = 540 + Math.cos(a) * 500 * d, y = 1500 + Math.sin(a) * 310 * d; const l = 36 + r() * 80, aa = r() * TAU; cr += `M ${f(x)} ${f(y)} l ${f(Math.cos(aa) * l)} ${f(Math.sin(aa) * l * 0.6)}`; }
    s += `<path d="${cr}" stroke="${C.mudDark}" stroke-width="7" opacity="0.6" fill="none"/>`;
    // a last tiny puddle with the fish
    s += `<ellipse cx="640" cy="1630" rx="66" ry="24" fill="${C.sandDark}"/><ellipse cx="640" cy="1628" rx="54" ry="18" fill="url(#gWater)"/>`;
    // long lonely shadow from turtle to the left
    s += `<path d="M 520 1500 L 100 1640 L 90 1690 L 540 1560 Z" fill="#000" opacity="0.22"/>`;
    const sob = Math.sin(t * 5) * 3;
    s += `<g transform="translate(0 ${f(sob)})">${A.turtleAt(560, 1450, 0.62, 0, { eyes: "sad", tears: 1, mouth: 0.1 + 0.1 * Math.sin(t * 3) })}</g>`;
    // drifting lone feather
    const fp = (t * 0.22) % 1;
    s += `<g transform="translate(${f(860 - fp * 420 + Math.sin(fp * 14) * 40)} ${f(900 + fp * 520)}) rotate(${f(fp * 500)})"><path d="M 0 0 q 22 -18 60 -8 q -30 26 -60 8 z" fill="#fffaf0" stroke="${C.ink}" stroke-width="4"/><path d="M 4 2 L 54 -6" stroke="${C.ink}" stroke-width="3"/></g>`;
    s += `<g opacity="0.75">${windStreak(t, 5, 1180, 1800, "#fff6dc", 4, 0.5, 1)}</g>`;
    return cam(s, `translate(-50%,-52%) scale(${f((1.12 - 0.08 * smooth(t / T)) * 100) / 100})`);
  };

  // 10 ducks_think — side view: two ducks huddled, gear/idea spark pops, lightbulb-ish gold star; then they perk up
  SHOTS.ducks_think = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gGreyBlue)"/>`;
    s += `<circle cx="540" cy="700" r="640" fill="url(#rHalo)" opacity="0.25"/>`;
    s += mountain(160, 1360, 700, 400, "#2b4a8c", "#e0b07a", "#1b3470") + mountain(900, 1360, 760, 470, "#24407e", "#e0b07a", "#16295e");
    s += tree(100, 1370, 260, "#5a6a3a", "#9a8a4a", 3) + cypress(995, 1370, 320, "#4a5a3a", "#7a7a44");
    s += `<rect x="0" y="1360" width="1080" height="560" fill="url(#gSand)"/>`;
    s += `<ellipse cx="540" cy="1640" rx="480" ry="100" fill="${C.leaf}" opacity="0.85"/>`;
    const perk = smooth(seg(t, 0.55 * T, 0.85 * T));
    const tilt = Math.sin(t * 2.2) * 5 * (1 - perk);
    // two ducks facing each other, tilted heads (thinking)
    s += A.duckAt(330, 1310 - 20 * perk, 1.85, -8 * perk, { wing: 0.2 + 0.5 * perk * flap(t, 2.5), eyes: perk > 0.5 ? "happy" : "open", mouth: 0.2 * (1 - perk), drake: 1 }, false);
    s += A.duckAt(760, 1340 - 16 * perk, 1.8, -6 + 8 * perk, { wing: 0.15 + 0.5 * perk * flap(t, 2.5, 0.4), eyes: perk > 0.5 ? "happy" : "open", mouth: 0.15 * (1 - perk) }, true);
    s += `<g transform="rotate(${f(tilt)} 330 1250)"></g>`;
    // thought dots leading to an idea cloud with a glowing stick + gear
    const dots = [[475, 1130, 12, 0.2], [520, 1070, 18, 0.35], [575, 1000, 25, 0.5]];
    for (const d of dots) { const a = easeOut(seg(t, d[3] * T * 0.4, d[3] * T * 0.6 + 0.1)); if (a > 0.01) s += `<circle cx="${d[0]}" cy="${d[1]}" r="${f(d[2] * a)}" fill="${C.cream}" stroke="${C.ink}" stroke-width="6"/>`; }
    const pop = easeOut(seg(t, 0.42 * T, 0.55 * T));
    if (pop > 0.01) {
      const sc = pop * (1 + 0.04 * Math.sin(t * 6));
      s += `<g transform="translate(640 820) scale(${f(sc * 100) / 100}) rotate(${f(Math.sin(t * 2) * 2)})">${cloud(0, 0, 2.3, C.cream, 1)}<g transform="rotate(-18)">${stick(330)}</g>${star4(-150, -150, 1.6 * (0.7 + 0.3 * Math.sin(t * 8)), C.gold, 1, t * 40)}${star4(140, -180, 1.1 * (0.7 + 0.3 * Math.cos(t * 8)), C.goldLight, 1, 20 - t * 30)}${star4(180, -40, 0.8, C.goldLight, 0.9, t * 50)}</g>`;
    }
    return cam(s, `translate(calc(-540px + ${f(10 * t)}px),-960px) scale(${f((1.02 + 0.07 * smooth(t / T)) * 100) / 100})`);
  };

  // 11 bring_stick — the two ducks fly in from the right carrying a long stick between them; big foreground swoop; wind
  SHOTS.bring_stick = function (t, T) {
    const bd = pondBackdrop(t, { waterY: 1080, sunX: 880, sunY: 280, sunR: 90 });
    let s = bd.s;
    s += pondWater(t, 1080, 0.5, 0.2, 540, 1520, 500, 230);
    s += windStreak(t, 5, 300, 1000, "#fff6dc", 4, 0.6, -1);
    // path: enter from top-right, swoop across to hover over the pond centre
    const p = easeOut(clamp(t / T, 0, 1));
    const cx = lerp(1460, 560, p) + Math.sin(t * 2.2) * 16;
    const cy = lerp(300, 900, p) - Math.sin(p * Math.PI) * 160 + Math.sin(t * 3.1) * 14;
    const tilt = lerp(14, -4, p);
    const L = 640 * lerp(0.8, 1.0, p);
    const w1 = flap(t, 3.0, 0), w2 = flap(t, 3.0, 0.5);
    // stick sways slightly around centre
    const sway = Math.sin(t * 2.4) * 4;
    s += `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(tilt)})">
      <g transform="rotate(${f(sway)})">${stick(L)}</g>
      ${A.duckAt(-L / 2 + 30, -26 + Math.sin(sway * 0.3 + t * 9) * 8, 1.05, -8, { wing: w1, eyes: "open", drake: 1 }, false)}
      ${A.duckAt(L / 2 - 30, -26 - Math.sin(sway * 0.3 + t * 9) * 8, 1.05, 8, { wing: w2, eyes: "open" }, true)}
    </g>`;
    // dust sparkles as they arrive
    s += `<g opacity="${f(p > 0.75 ? (p - 0.75) * 4 : 0)}">${star4(cx - 320, cy + 90, 1.0, C.goldLight, 0.9, t * 60)}${star4(cx + 330, cy + 60, 0.8, C.goldLight, 0.9, -t * 60)}</g>`;
    return cam(s, `translate(-50%,-54%) scale(${f((1.05 + 0.04 * t) * 100) / 100})`);
  };

  // 12 plan_top — TOP view: both ducks at stick ends, turtle below grabbing the middle with its mouth; diagram styled
  SHOTS.plan_top = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="#dcc08a"/>`;
    // pond from top (stylised)
    s += `<circle cx="540" cy="1000" r="470" fill="#c9a86a"/><circle cx="540" cy="1000" r="440" fill="url(#gWater)"/>`;
    s += glints(540, 1000, 340, 340, t, 12, 7);
    s += `<g>${ripples(540, 1000, 380, 380, 3, t)}</g>`;
    // sandy ground frame corners
    s += `<path d="M 0 0 H 1080 V 1920 H 0 Z M 540 1000 m -470 0 a 470 470 0 1 0 940 0 a 470 470 0 1 0 -940 0" fill="#dcc08a" fill-rule="evenodd" opacity="0"/>`;
    const bob = Math.sin(t * 2.6) * 8;
    // stick horizontal across the middle
    const stickY = 960 + bob;
    s += `<g transform="translate(540 ${f(stickY)})">${stick(780)}</g>`;
    // ducks top view at each end, flapping (they hold the ends) — rotate so they face outward/left-right
    s += A.duckTop(540 - 400, stickY - 10 + bob * 0.2, 0.9, -90, flap(t, 2.2, 0), true);
    s += A.duckTop(540 + 400, stickY - 10 - bob * 0.2, 0.9, 90, flap(t, 2.2, 0.5), false);
    // turtle top view just below the stick, head toward the stick (facing up)
    s += A.turtleTop(540, 1260 + bob * 0.6, 0.86, 0);
    // beak-grip highlight: pulsing gold ring at stick centre where the mouth holds
    s += `<g transform="translate(540 ${f(stickY - 4)})" opacity="${f(0.7 + 0.3 * Math.sin(t * 6))}">${[0, 1, 2].map((i) => `<path d="M ${-60 - i * 22} 0 L ${-60 - i * 22} -34 M ${60 + i * 22} 0 L ${60 + i * 22} -34" stroke="${C.gold}" stroke-width="10" stroke-linecap="round" fill="none" transform="rotate(${(i - 1) * 12})"/>`).join("")}${star8(0, -96, 34, 15, C.gold, 1, C.ink)}</g>`;
    // dashed lines linking duck↔stick ends (who holds what)
    s += `<path d="M 140 ${f(stickY)} L 140 ${f(stickY + 160)}" stroke="${C.lapisDeep}" stroke-width="6" stroke-dasharray="14 12" stroke-linecap="round" fill="none" opacity="0.7"/>`;
    // captions-style labels: 1 (stick centre, turtle), 2/3 (ends)
    s += A.badge(300, 1440, 56, "۱", 1) + A.badge(780, 1440, 56, "۲", 1);
    // little arrows from badges toward hands
    s += `<path d="M 320 1392 Q 360 1300 420 1300" stroke="${C.ink}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="4 16"/><path d="M 760 1392 Q 720 1300 660 1300" stroke="${C.ink}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="4 16"/>`;
    // ring highlight on badges popping sequentially
    const p1 = easeOut(seg(t, 0.0, 0.08)), p2 = easeOut(seg(t, 0.5 * T, 0.5 * T + 0.08));
    if (p1 > 0) s += `<circle cx="300" cy="1440" r="${f(56 + 26 * (1 - p1))}" fill="none" stroke="${C.gold}" stroke-width="8" opacity="${f(1 - p1 + 0.3)}"/>`;
    if (p2 > 0) s += `<circle cx="780" cy="1440" r="${f(56 + 26 * (1 - p2))}" fill="none" stroke="${C.gold}" stroke-width="8" opacity="${f(1 - p2 + 0.3)}"/>`;
    const camS = 1.0 + 0.07 * smooth(t / T);
    return cam(s, `translate(-50%,-50%) scale(${f(camS * 100) / 100})`);
  };

  // 13 rule — medium close on the turtle: a big zipper closes over its mouth with a "zip!"; exclamation bubble "دهان باز نکن!"
  SHOTS.rule = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="540" cy="760" r="640" fill="url(#rHalo)" opacity="0.4"/>`;
    s += curlCloud(((t * 18) + 100) % 1500 - 200, 300, 1.1, "#fdf1d6", 0.8) + curlCloud(((t * 12) + 800) % 1500 - 200, 520, 0.8, "#f6dcc0", 0.7);
    s += mountain(160, 1420, 700, 420, "#2b57b3", "#f2c56a", "#17337c") + mountain(900, 1420, 760, 480, "#1f4396", "#f2c56a", "#17337c");
    s += `<rect x="0" y="1410" width="1080" height="510" fill="url(#gSand)"/>`;
    s += `<ellipse cx="540" cy="1700" rx="520" ry="110" fill="${C.sandDark}" opacity="0.7"/>`;
    // turtle big, mouth slightly open then closing
    const closing = smooth(seg(t, 0.30 * T, 0.60 * T));
    const mouth = lerp(0.55, 0.0, closing);
    const shut = smooth(seg(t, 0.56 * T, 0.66 * T)); // zipper closed
    s += A.turtleAt(540, 1420, 2.35, 0, { eyes: closing > 0.7 ? "happy" : "open", mouth: mouth, smile: shut });
    // zipper over mouth (scaled), closing progress
    const zipY = 1420 + 2.35 * (104 - 199);
    const zOpen = 1 - closing;
    // zipper grows from top as it closes
    const zlen = 300;
    s += `<g transform="translate(540 ${f(zipY + 8)}) scale(1.25)">`;
    // the zipper body appears from top to bottom as 'closing' grows
    s += `<clipPath id="zipClip"><rect x="-60" y="${f(-zlen / 2 - 40)}" width="120" height="${f((zlen + 80) * clamp(closing * 1.25, 0, 1))}"/></clipPath>`;
    s += `<g clip-path="url(#zipClip)">${zipper(zlen, 1 - zOpen * 0.4)}</g></g>`;
    // zip! burst
    const zp = (t * 1.0) % 1;
    if (t > 0.3 * T) s += `<g transform="translate(760 ${f(zipY - 150)}) rotate(${f(-12 + 20 * (t - 0.3 * T))}) scale(${f(0.7 + 0.5 * easeOut(seg(t, 0.3 * T, 0.42 * T)))})">${txt(0, 0, "زیپ!", 76, C.gold, C.ink, 16)}</g>`;
    // instruction bubble: "دهان باز نکن!"
    const pop = easeOut(seg(t, 0.52 * T, 0.64 * T));
    if (pop > 0.01) s += `<g transform="translate(540 ${f(330 - 16 * Math.sin(t * 3))}) scale(${f((0.6 + 0.4 * pop) * 100) / 100})" opacity="${f(pop)}">${bubble(0, 0, 1.3, C.cream, C.ink, "دهان باز نکن!", C.terracotta, 58)}</g>`;
    // sparkles around when closed
    if (shut > 0.2) s += `<g opacity="${f(shut)}">${star4(220, 1250, 1.3 * (0.7 + 0.3 * Math.sin(t * 9)), C.goldLight, 1, t * 50)}${star4(860, 1210, 1.1 * (0.7 + 0.3 * Math.cos(t * 9)), C.goldLight, 1, -t * 40)}${star4(880, 1500, 0.9, C.gold, 0.9, t * 30)}</g>`;
    return cam(s, `translate(-50%,-52%) scale(${f((1.0 + 0.08 * smooth(t / T)) * 100) / 100})`);
  };

  root.SHOTS = SHOTS;
  root.SHOT_HELPERS = { pondBackdrop, pondWater, cam, scrim, divbg, flap, TAU, W, H };
})(typeof window !== "undefined" ? window : globalThis);
