/* Shot library part 2: flight, village, laughter, fall, landing, regret, message, hook,
 * plus the shared trio() (two ducks + turtle hanging from the stick) used by flight shots.
 */
(function (root) {
  "use strict";
  const A = root.Art;
  const S = root.SHOTS;
  const { C, f, clamp, lerp, smooth, easeOut, easeIn, seg, rng, curlCloud, cloud, cypress, tree, reeds, lotus, lilyPad, stick, bubble, bang, haha, drop, star4, star8, starTile, mountain, ripples, glints, birdV, txt, badge, house, houseTop, windStreaks, windStreak, turtleTop, duckTop } = A;
  const { pondBackdrop, pondWater, cam, flap, TAU, W, H } = root.SHOT_HELPERS;

  // hanging trio: stick horizontal at (cx, stickY), length L, ducks at ends holding with beaks, turtle at centre holding with mouth.
  // opts: {duckS, turtleS, flapHz, t, mouth (turtle), eyes, tilt, wingPhase, stickRot, duckEyes}
  function trio(cx, stickY, L, t, o) {
    o = o || {};
    const ds = o.duckS || 0.78, ts = o.turtleS || 0.82;
    const rot = o.tilt || 0;
    const bx = (o.compact ? 282 : 340) * ds, by = (o.compact ? 48 : 62) * ds + 6; // beak offset from duck anchor
    const hz = o.flapHz || 2.6;
    const w1 = flap(t, hz, o.wingPhase || 0), w2 = flap(t, hz, (o.wingPhase || 0) + 0.42);
    const srot = (o.stickRot || 0) + Math.sin(t * 2.3) * 2.5;
    let g = `<g transform="translate(${f(cx)} ${f(stickY)}) rotate(${f(rot)})">`;
    g += `<g transform="rotate(${f(srot)})">`;
    // stick first (behind beaks? draw stick, then ducks so beaks overlap ends)
    g += stick(L);
    g += A.duckAt(-L / 2 + 26 - bx, by - 2, ds, -4, { wing: w1, eyes: o.duckEyes || "open", drake: true }, false);
    g += A.duckAt(L / 2 - 26 + bx, by - 2, ds, 4, { wing: w2, eyes: o.duckEyes || "open" }, true);
    // turtle hanging below, mouth at stick centre
    if (o.turtle !== false) {
      g += A.turtleAt(0, 93 * ts + 4, ts, o.turtleRot || 0, { eyes: o.eyes || "happy", mouth: o.mouth === undefined ? 0.22 : o.mouth, lookY: -2, smile: o.smile });
    }
    g += `</g></g>`;
    return g;
  }
  root.TRIO = trio;

  // ---------- bring_stick (override with exact beak contact) ----------
  S.bring_stick = function (t, T) {
    const bd = pondBackdrop(t, { waterY: 1080, sunX: 880, sunY: 280, sunR: 90, dry: 0.45, hot: 0.2 });
    let s = bd.s;
    s += pondWater(t, 1080, 0.45, 0.2, 540, 1500, 420, 200);
    s += windStreak(t, 5, 300, 1000, "#fff6dc", 4, 0.6, -1);
    const p = easeOut(clamp(t / T, 0, 1));
    const cx = lerp(640, 540, p) + Math.sin(t * 2.2) * 8;
    const cy = lerp(430, 800, p) - Math.sin(p * Math.PI) * 90 + Math.sin(t * 3.1) * 10;
    const L = 390 * lerp(0.82, 1.0, p);
    s += trio(cx, cy, L, t, { duckS: 0.62, turtleS: 0.56, flapHz: 3.0, tilt: lerp(10, -3, p), eyes: "open", duckEyes: "open", mouth: 0.08, compact: true });
    s += `<g opacity="${f(p > 0.72 ? clamp((p - 0.72) * 4, 0, 1) : 0)}">${star4(cx - 300, cy + 80, 1.1, C.goldLight, 0.9, t * 60)}${star4(cx + 310, cy + 50, 0.9, C.goldLight, 0.9, -t * 60)}${star4(cx - 60, cy - 190, 0.8, C.gold, 0.9, t * 45)}</g>`;
    return cam(s, `translate(-50%,-54%) scale(${f((1.04 + 0.05 * clamp(t / T, 0, 1)) * 100) / 100})`);
  };

  // ---------- promise: close on turtle nodding firmly, flipper on heart, sparkle ----------
  S.promise = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="200" cy="330" r="300" fill="url(#rHalo)" opacity="0.7"/><circle cx="200" cy="330" r="84" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    s += curlCloud(((t * 20) + 500) % 1500 - 200, 520, 1.0, "#fdf1d6", 0.85) + curlCloud(((t * 13) + 1100) % 1500 - 200, 260, 0.75, "#f6dcc0", 0.8);
    s += mountain(180, 1400, 700, 420, "#2b57b3", "#f2c56a", "#17337c") + mountain(900, 1400, 760, 500, "#1f4396", "#f2c56a", "#17337c");
    s += `<rect x="0" y="1390" width="1080" height="530" fill="url(#gSand)"/>`;
    s += `<ellipse cx="540" cy="1720" rx="500" ry="110" fill="${C.sandDark}" opacity="0.65"/>`;
    // nod: 2 quick nods then settle
    const nod = Math.sin(clamp(t / (0.55 * T), 0, 1) * Math.PI * 3) * (1 - smooth(seg(t, 0.55 * T, 0.7 * T)));
    s += `<g transform="translate(0 ${f(Math.abs(nod) * 16)}) rotate(${f(nod * 4)} 540 1500)">${A.turtleAt(540, 1420, 2.3, 0, { eyes: "happy", mouth: 0, smile: 1 })}</g>`;
    // sparkle seal + check mark badge in the corner
    const pop = easeOut(seg(t, 0.12 * T, 0.3 * T));
    if (pop > 0.01) {
      s += `<g transform="translate(850 560) scale(${f((0.5 + 0.5 * pop) * 100) / 100}) rotate(${f(8 + 4 * Math.sin(t * 4))})"><circle r="118" fill="${C.gold}" stroke="${C.ink}" stroke-width="9"/><circle r="96" fill="none" stroke="${C.goldLight}" stroke-width="7"/><path d="M -46 4 L -12 40 L 52 -36" fill="none" stroke="${C.ink}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      s += star4(700, 420, 1.2 * pop, C.goldLight, 0.95, t * 50) + star4(1000, 720, 0.9 * pop, C.goldLight, 0.95, -t * 60) + star4(700, 740, 0.8 * pop, C.gold, 0.9, t * 40);
    }
    return cam(s, `translate(-50%,-52%) scale(${f((1.0 + 0.07 * smooth(t / T)) * 100) / 100})`);
  };

  // ---------- takeoff: wide, the trio rises from the pond into the sky; camera pans up with them ----------
  S.takeoff = function (t, T) {
    const p = smooth(clamp(t / T, 0, 1));
    // tall sky canvas 1080x2600, camera translates up
    let s = `<rect x="0" y="0" width="1080" height="2700" fill="url(#gSky)"/>`;
    s += `<circle cx="860" cy="520" r="330" fill="url(#rHalo)" opacity="0.75"/><circle cx="860" cy="520" r="100" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    s += curlCloud(180 + t * 12, 320, 1.2, "#fdf1d6", 0.85) + curlCloud(640 - t * 10, 150 + 0, 0.9, "#f6dcc0", 0.8) + curlCloud(260 + t * 16, 1100, 1.0, "#fdf1d6", 0.8) + curlCloud(760, 1700 + t * 8, 0.9, "#f6dcc0", 0.75) + curlCloud(160, 2100, 1.1, "#fdf1d6", 0.7);
    // pond world at the bottom (y ~ 2350..2700)
    s += mountain(140, 2420, 640, 420, "#1f4396", "#f2c56a", "#17337c") + mountain(880, 2420, 720, 480, "#2b57b3", "#f2c56a", "#17337c") + mountain(520, 2430, 560, 240, "#3b6cc4", "#f2c56a", "#1f4396");
    s += `<rect x="0" y="2420" width="1080" height="280" fill="url(#gGreen)"/>`;
    s += `<ellipse cx="540" cy="2600" rx="520" ry="120" fill="url(#gWater)"/>${glints(540, 2600, 420, 80, t, 8, 3)}`;
    s += cypress(90, 2450, 300, "#2f5a3a", "#4f8046") + cypress(1000, 2450, 330, "#2f5a3a", "#4f8046") + tree(200, 2460, 200, "#2f5a3a", "#4f8046", 5);
    // the trio: from just above the pond upward
    const ty = lerp(2300, 560, p) + Math.sin(t * 3) * 10;
    const tx = 540 + Math.sin(p * Math.PI * 1.2) * 70;
    // dust/jump sparkle at the departure point
    if (t < 0.45 * T) { const q = clamp(t / (0.45 * T), 0, 1); s += `<g opacity="${f(1 - q)}">${Array.from({ length: 6 }, (_, i) => `<circle cx="${f(tx - 160 + i * 64)}" cy="${f(2440 - q * 30)}" r="${f(22 * (1 - q * 0.4))}" fill="${C.cream}" opacity="0.8"/>`).join("")}</g>`; }
    s += trio(tx, ty, 470, t, { duckS: 0.8, turtleS: 0.7, flapHz: 3.2, tilt: lerp(0, -3, p), eyes: "happy", mouth: 0.24, duckEyes: "open" });
    // wind streaks rising
    for (let i = 0; i < 6; i++) { const ph = (t * 1.1 + i * 0.17) % 1; s += `<path d="M ${90 + i * 170} ${f(ty + 160 + (1 - ph) * 500)} q 20 ${f(100 + 30 * Math.sin(t * 5 + i))} 0 ${f(180 + 40 * i % 90)}" stroke="#fff6dc" stroke-width="6" fill="none" opacity="${f(ph * 0.6)}" stroke-linecap="round"/>`; }
    const camY = lerp(0, -760, p);
    return `<div class="cam" style="transform:translate(-540px,-1350px)"><div class="tall" style="height:2700px;transform:translateY(${f(camY)}px)">${A.svg(s, "", { noVig: false, h: 2700 })}</div></div>`;
  };

  // ---------- flight_village: AERIAL view, village & fields scroll beneath, the trio flies across above ----------
  S.flight_village = function (t, T) {
    const scroll = t * 110; // ground scrolls downward (we fly forward/up-screen)
    let s = `<rect width="1080" height="1920" fill="#7a9a4a"/>`;
    // patchwork fields scrolling
    const r = rng(21);
    const cols = ["#8fae52", "#c9a24a", "#6f9a4a", "#d9b05a", "#5f8a4a", "#b98a44"];
    for (let i = 0; i < 14; i++) {
      const y = ((i * 170 - scroll) % 2380 + 2380) % 2380 - 230;
      const x = (i % 2) * -120 + (i % 3) * 90 - 60;
      s += `<rect x="${x}" y="${f(y)}" width="${520 + (i % 3) * 90}" height="190" fill="${cols[i % cols.length]}" stroke="#5a7a3a" stroke-width="8"/>`;
      s += `<rect x="${x + 560 + (i % 2) * 60}" y="${f(y + 40)}" width="${520 - (i % 3) * 80}" height="170" fill="${cols[(i + 3) % cols.length]}" stroke="#5a7a3a" stroke-width="8"/>`;
      // crop rows
      for (let k = 0; k < 4; k++) s += `<path d="M ${x + 30} ${f(y + 30 + k * 38)} L ${x + 480} ${f(y + 30 + k * 38)}" stroke="#000" opacity="0.12" stroke-width="8"/>`;
    }
    // winding river (turquoise ribbon) static across the frame, with sparkles
    s += `<path d="M -60 700 C 260 640 420 900 560 1000 C 720 1120 860 1150 1140 1110 L 1140 1290 C 820 1330 640 1270 500 1150 C 380 1050 220 860 -60 900 Z" fill="url(#gWater)" stroke="${C.turquoiseDeep}" stroke-width="10"/>`;
    s += glints(540, 1010, 420, 120, t, 10, 4, "#eafff8");
    // bridge
    s += `<g transform="translate(330 800) rotate(14)"><rect x="-84" y="-22" width="168" height="44" rx="10" fill="${C.wood}" stroke="${C.ink}" stroke-width="8"/><rect x="-70" y="-34" width="140" height="14" rx="6" fill="${C.woodLight}" stroke="${C.ink}" stroke-width="6"/></g>`;
    // roads
    s += `<path d="M 120 0 L 600 1920" stroke="#d9c08a" stroke-width="46" opacity="0.9"/><path d="M 120 0 L 600 1920" stroke="#c2a66a" stroke-width="6" stroke-dasharray="22 26" opacity="0.9"/>`;
    s += `<path d="M 900 0 L 300 1920" stroke="#d9c08a" stroke-width="34" opacity="0.9"/>`;
    // houses (top view) scrolling with parallax, clustered near the road
    const hs = [[180, 240, 150, 120, 12, "#1e8f8b"], [420, 360, 130, 110, -8, "#c2532f"], [760, 210, 160, 126, 20, "#e8ad35"], [880, 520, 130, 110, -14, "#1e8f8b"], [300, 640, 150, 120, 6, "#b2761b"], [700, 760, 140, 116, 18, "#c2532f"], [160, 900, 150, 120, -10, "#1e8f8b"], [1000, 900, 140, 110, 8, "#e8ad35"], [560, 560, 120, 100, 24, "#7a2e4e"], [820, 1180, 150, 120, -6, "#c2532f"], [240, 1260, 130, 110, 14, "#e8ad35"]];
    for (const h of hs) {
      const y = ((h[1] - scroll * 1.25) % 2200 + 2200) % 2200 - 140;
      s += `<ellipse cx="${h[0] + 20}" cy="${f(y + 24)}" rx="${h[2] * 0.6}" ry="${h[3] * 0.5}" fill="#000" opacity="0.2"/>`;
      s += houseTop(h[0], y, h[2], h[3], h[4], h[5], C.cream);
    }
    // trees top view scrolling
    const r3 = rng(8);
    for (let i = 0; i < 18; i++) {
      const y = ((r3() * 2200 - scroll * 1.1) % 2200 + 2200) % 2200 - 140, x = r3() * 1080, rad = 30 + r3() * 22;
      s += `<circle cx="${f(x + 10)}" cy="${f(y + 12)}" r="${f(rad)}" fill="#000" opacity="0.18"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${i % 3 ? "#3d6535" : "#5f8a4a"}" stroke="#24421f" stroke-width="5"/><circle cx="${f(x - rad * 0.3)}" cy="${f(y - rad * 0.3)}" r="${f(rad * 0.4)}" fill="#86b05f" opacity="0.6"/>`;
    }
    // birds-eye shadow of trio on the ground moving with them
    const tx = lerp(-160, 1240, clamp(t / T, 0, 1));
    s += `<ellipse cx="${f(tx + 60)}" cy="640" rx="150" ry="46" fill="#000" opacity="0.22"/>`;
    // the trio crossing the upper third left→right
    const ty = 380 + Math.sin(t * 3.2) * 16;
    s += trio(tx, ty, 440, t, { duckS: 0.78, turtleS: 0.66, flapHz: 3.0, tilt: 4, eyes: "happy", mouth: 0.24, duckEyes: "open" });
    // high clouds drifting past at speed (we're flying)
    const cl1 = ((t * 260 + 300) % 1700) - 300, cl2 = ((t * 200 + 1000) % 1700) - 300;
    s += `<g opacity="0.55">${curlCloud(cl1, 120, 1.2, "#ffffff")}${curlCloud(cl2, 820, 0.9, "#ffffff")}${curlCloud(((t * 300 + 1400) % 1700) - 300, 1500, 1.1, "#ffffff")}</g>`;
    return cam(s, `translate(-50%,-50%) rotate(${f(lerp(2, -2, t / T))}deg) scale(${f((1.06 + 0.04 * Math.sin(t * 2)) * 100) / 100})`);
  };

  // ---------- villagers_shout: low angle, three villagers look up, point, mouths open; tiny trio in the sky ----------
  S.villagers_shout = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="820" cy="300" r="320" fill="url(#rHalo)" opacity="0.6"/><circle cx="820" cy="300" r="92" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    s += curlCloud(((t * 24) + 200) % 1500 - 200, 480, 1.05, "#fdf1d6", 0.85) + curlCloud(((t * 16) + 900) % 1500 - 200, 700, 0.8, "#f6dcc0", 0.8);
    // the trio tiny overhead crossing the sky
    const fx = lerp(140, 860, clamp(t / T, 0, 1)), fy = 520 + Math.sin(t * 4) * 8;
    s += `<g transform="scale(1)">${trio(fx, fy, 230, t, { duckS: 0.42, turtleS: 0.34, flapHz: 3.2, eyes: "happy", mouth: 0.2, duckEyes: "open" })}</g>`;
    // rooftops silhouettes at bottom
    s += `<path d="M 0 1500 L 1080 1500 L 1080 1920 L 0 1920 Z" fill="${C.mudDark}"/>`;
    s += `<path d="M -20 1520 Q 160 1440 340 1520 L 340 1920 L -20 1920 Z" fill="${C.mud}"/><path d="M 740 1530 Q 900 1450 1100 1520 L 1100 1920 L 740 1920 Z" fill="${C.mud}"/>`;
    s += `<path d="M 100 1440 L 120 1440 L 120 1250 L 100 1250 Z" fill="${C.woodDark}"/><rect x="104" y="1330" width="12" height="60" fill="${C.gold}"/>`;
    const up = 0.85 + 0.1 * Math.sin(t * 5);
    // three villagers: pointing up, shouting; staggered bounce
    const j1 = Math.abs(Math.sin(t * 5.2)) * 14, j2 = Math.abs(Math.sin(t * 5.2 + 1.1)) * 14, j3 = Math.abs(Math.sin(t * 5.2 + 2.2)) * 12;
    s += A.personAt(200, 1560 - j1, 1.5, { armsUp: up, point: 1, mouth: 1, eyes: "wide", robe: C.terracotta, turban: C.cream, tilt: -8, beard: C.cream });
    s += A.personAt(540, 1640 - j2, 1.62, { armsUp: up, point: 1, mouth: 1, eyes: "wide", robe: C.turquoise, turban: C.gold, tilt: 6, skin: C.skinDark, beard: "#4a3020" });
    s += A.personAt(880, 1570 - j3, 1.48, { armsUp: up, point: 1, mouth: 1, eyes: "wide", robe: C.leaf, turban: C.terracotta, tilt: -4, skin: "#d9a070", beard: C.cream });
    // shout marks near each head
    s += bang(330, 1150 - j1, 1.1 + 0.15 * Math.sin(t * 9), 14 - 6 * Math.sin(t * 7), C.gold);
    s += bang(690, 1180 - j2, 1.3 + 0.15 * Math.sin(t * 9 + 1), -12 + 6 * Math.sin(t * 7 + 1), C.gold);
    // shout bubble with "ببینید!"
    const pop = easeOut(seg(t, 0.05 * T, 0.2 * T));
    if (pop > 0.01) s += `<g transform="translate(540 ${f(920 - 14 * Math.sin(t * 6))}) scale(${f((0.6 + 0.4 * pop) * 100) / 100})" opacity="${f(pop)}">${bubble(0, 0, 1.55, C.cream, C.ink, "ببینید!", C.terracotta, 62)}</g>`;
    // small record-style ring
    s += `<ellipse cx="${f(fx)}" cy="${f(fy)}" rx="${f(150 + 20 * Math.sin(t * 6))}" ry="${f(100 + 14 * Math.sin(t * 6))}" fill="none" stroke="${C.goldLight}" stroke-width="6" opacity="${f(0.5 + 0.3 * Math.sin(t * 6))}"/>`;
    return cam(s, `translate(-50%,-50%) scale(${f((1.0 + 0.06 * smooth(t / T)) * 100) / 100})`);
  };

  // ---------- turtle_flying_close: profile close-up of the turtle gliding, content eyes, wind in face ----------
  S.turtle_flying_close = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    // speed clouds streaking downward (we move forward)
    for (let i = 0; i < 7; i++) { const ph = ((t * 0.9 + i * 0.143) % 1); const y = ph * 2200 - 150; const x = (i * 173 + 90) % 1080; s += `<g opacity="${f(0.55 * Math.sin(ph * Math.PI))}">${curlCloud(x, y, 0.7 + (i % 3) * 0.2, "#fdf1d6", 0.9)}</g>`; }
    s += `<circle cx="880" cy="360" r="300" fill="url(#rHalo)" opacity="0.7"/><circle cx="880" cy="360" r="90" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    // the stick crossing near the top with both duck silhouettes at the edges (cropped)
    const by = 560 + Math.sin(t * 3) * 8;
    s += `<g transform="rotate(${f(-4 + Math.sin(t * 2.4) * 1.6)} 540 ${f(by)})">${stick(1500)}</g>`;
    // big turtle hanging below, slightly swinging
    const sw = Math.sin(t * 2.6) * 4;
    s += `<g transform="rotate(${f(sw)} 540 ${f(by + 40)})">${A.turtleAt(540, 1130 + Math.sin(t * 3) * 8, 2.5, 0, { eyes: "happy", mouth: 0.26, smile: 0 })}</g>`;
    // wind streaks across the face
    s += `<g opacity="0.7">${windStreak(t * 2.2, 6, 700, 1600, "#ffffff", 3, 0.9, 1)}</g>`;
    // small "ها ها" drifting up from below right (faint laughter from the village)
    for (let i = 0; i < 3; i++) { const ph = (t * 0.55 + i * 0.33) % 1; s += haha(900 - i * 34 + Math.sin(ph * 9) * 14, 1760 - ph * 420, 0.8 + i * 0.12, -8 + i * 8, "ها", C.goldLight, (1 - ph) * 0.75); }
    return cam(s, `translate(calc(-540px + ${f(20 * Math.sin(t * 1.5))}px),-998px) scale(${f((1.04 + 0.04 * smooth(t / T)) * 100) / 100})`);
  };

  // ---------- turtle_silent: tighter on the turtle's face, mouth squeezed shut, eyes glancing down, laughter rings fading in ----------
  S.turtle_silent = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    for (let i = 0; i < 6; i++) { const ph = ((t * 0.8 + i * 0.167) % 1); s += `<g opacity="${f(0.5 * Math.sin(ph * Math.PI))}">${curlCloud((i * 211 + 40) % 1080, ph * 2200 - 150, 0.9, "#fdf1d6", 0.9)}</g>`; }
    const by = 420 + Math.sin(t * 3) * 6;
    s += `<g transform="rotate(${f(-3 + Math.sin(t * 2.2) * 1.2)} 540 ${f(by)})">${stick(1500)}</g>`;
    const sw = Math.sin(t * 2.4) * 3;
    const gulp = 0.5 + 0.5 * Math.sin(t * 5.5);
    s += `<g transform="rotate(${f(sw)} 540 ${f(by + 40)})">${A.turtleAt(540, 1060 + Math.sin(t * 3) * 6, 2.55, 0, { eyes: "open", lookY: 6 + 2 * Math.sin(t * 2), mouth: 0.02, smile: 0.2 })}</g>`;
    // mouth "zipped" visual: thin gold stitch lines over the mouth
    s += `<g transform="translate(540 ${f(1060 + Math.sin(t * 3) * 6 + (106 - 199) * 2.55)}) rotate(${f(sw)})">${Array.from({ length: 4 }, (_, i) => `<path d="M ${-70 + i * 46} -16 L ${-46 + i * 46} 16" stroke="${C.gold}" stroke-width="8" stroke-linecap="round"/><path d="M ${-46 + i * 46} -16 L ${-70 + i * 46} 16" stroke="${C.gold}" stroke-width="8" stroke-linecap="round"/>`).join("")}</g>`;
    s += `<g opacity="0.75">${windStreak(t * 2, 5, 900, 1700, "#ffffff", 7, 0.8, 1)}</g>`;
    // faint laughing "ها" rising from the corner, getting closer
    for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i * 0.25) % 1; s += haha(910 - i * 26 + Math.sin(ph * 8) * 12, 1800 - ph * 460, 0.8 + 0.3 * ph, -10 + i * 6, "ها", C.goldLight, (1 - ph) * 0.85); }
    return cam(s, `translate(-50%,-52%) scale(${f((1.03 + 0.1 * smooth(t / T)) * 100) / 100})`);
  };

  // ---------- laughter_loud: villagers burst out laughing, heads thrown back, big "هاهاها" popping ----------
  S.laughter_loud = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="200" cy="280" r="300" fill="url(#rHalo)" opacity="0.6"/><circle cx="200" cy="280" r="88" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    s += curlCloud(((t * 22) + 100) % 1500 - 200, 560, 1.0, "#fdf1d6", 0.8) + curlCloud(((t * 14) + 700) % 1500 - 200, 760, 0.8, "#f6dcc0", 0.75);
    const fx = lerp(760, 240, clamp(t / T, 0, 1)), fy = 600 + Math.sin(t * 4) * 8;
    s += trio(fx, fy, 210, t, { duckS: 0.4, turtleS: 0.32, flapHz: 3.2, eyes: "wide", mouth: 0.05, duckEyes: "open" });
    s += `<path d="M 0 1480 L 1080 1480 L 1080 1920 L 0 1920 Z" fill="${C.mudDark}"/>`;
    // three laughing villagers, rocking back and forth
    const rock = (ph) => Math.sin(t * 8 + ph) * 7;
    const bounce = (ph) => Math.abs(Math.sin(t * 8 + ph)) * 16;
    s += A.personAt(205, 1470 - bounce(0), 1.32, { armsUp: 0.55 + 0.1 * Math.sin(t * 8), mouth: 1, laugh: 1, eyes: "closed", robe: C.terracotta, turban: C.cream, tilt: -14 + rock(0) });
    s += A.personAt(540, 1520 - bounce(1.2), 1.45, { armsUp: 0.7 + 0.1 * Math.sin(t * 8 + 1), mouth: 1, laugh: 1, eyes: "closed", robe: C.turquoise, turban: C.gold, tilt: 12 + rock(1.2), skin: C.skinDark, beard: "#4a3020" });
    s += A.personAt(875, 1475 - bounce(2.3), 1.32, { armsUp: 0.5 + 0.1 * Math.sin(t * 8 + 2), mouth: 1, laugh: 1, eyes: "closed", robe: C.leaf, turban: C.terracotta, tilt: -10 + rock(2.3), skin: "#d9a070" });
    // "هاهاها" bursts popping around them
    const words = ["هاها", "هاهاها", "ها ها", "هَهَه", "هاها", "هاهاها", "هاها"];
    const slotX = [150, 540, 920, 250, 820, 420, 680];
    const slotY = [820, 790, 840, 1010, 1000, 760, 930];
    for (let i = 0; i < words.length; i++) {
      const ph = ((t * 1.0 + i * 0.43) % 1.6) / 1.6;
      const x = slotX[i] + Math.sin(ph * 6 + i) * 16, y = slotY[i] - ph * 60;
      const sc = (0.75 + 0.55 * Math.sin(clamp(ph * 5, 0, 1) * Math.PI * 0.5)) * (1 - 0.25 * ph);
      const op = clamp(1.3 - ph * 1.5, 0, 1);
      if (op > 0.02) s += haha(x, y, sc, (i % 2 ? 1 : -1) * (6 + i * 2), words[i], i % 2 ? C.goldLight : C.gold, op);
    }
    // sparkle marks
    s += `<g opacity="0.9">${star4(330, 820, 1.0, C.goldLight, 0.9, t * 70)}${star4(760, 860, 0.8, C.gold, 0.9, -t * 60)}</g>`;
    return cam(s, `translate(calc(-540px + ${f(12 * Math.sin(t * 7))}px),calc(-960px + ${f(14 * Math.cos(t * 9))}px)) rotate(${f(Math.sin(t * 8) * 0.8)}deg) scale(${f((1.03 + 0.03 * smooth(t / T)) * 100) / 100})`);
  };

  // ---------- turtle_angry: extreme close-up, brows down, cheeks puffing red, steam puffs, shaking ----------
  S.turtle_angry = function (t, T) {
    const k = smooth(clamp(t / T, 0, 1));
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="540" cy="900" r="760" fill="url(#rAnger)" opacity="${f(0.3 + 0.6 * k)}"/>`;
    for (let i = 0; i < 5; i++) { const ph = ((t * 0.9 + i * 0.2) % 1); s += `<g opacity="${f(0.45 * Math.sin(ph * Math.PI))}">${curlCloud((i * 233 + 60) % 1080, ph * 2200 - 150, 0.9, "#fdf1d6", 0.9)}</g>`; }
    const by = 330 + Math.sin(t * 4) * 5;
    s += `<g transform="rotate(${f(-3 + Math.sin(t * 5) * 1.5)} 540 ${f(by)})">${stick(1500)}</g>`;
    const shake = Math.sin(t * 26) * 3 * k;
    const sw = Math.sin(t * 3) * 2.5;
    const puff = 0.5 + 0.5 * Math.sin(t * 7);
    s += `<g transform="translate(${f(shake)} 0) rotate(${f(sw)} 540 ${f(by + 40)})">${A.turtleAt(540, 1120 + Math.sin(t * 3.4) * 5, 3.05, 0, { eyes: "angry", mouth: 0.0, frown: 1, lookY: 0 })}</g>`;
    // red cheeks
    s += `<g transform="translate(${f(shake)} 0)"><circle cx="250" cy="${f(1120 + 4)}" r="${f(52 + 10 * puff)}" fill="${C.red}" opacity="${f(0.25 + 0.4 * k)}"/><circle cx="830" cy="${f(1120 + 4)}" r="${f(52 + 10 * puff)}" fill="${C.red}" opacity="${f(0.25 + 0.4 * k)}"/></g>`;
    // steam puffs from the nostrils/ears
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 3; j++) {
        const ph = ((t * 1.6 + j * 0.33 + i * 0.15) % 1);
        s += `<g transform="translate(${i === 0 ? 150 - ph * 90 : 930 + ph * 90} ${f(900 - ph * 150)}) scale(${f(0.28 + ph * 0.5)})" opacity="${f((1 - ph) * 0.9)}">${cloud(0, 0, 1.3, "#ffffff", 0.95)}</g>`;
      }
    }
    // fading laughter marks at the corner
    for (let i = 0; i < 3; i++) { const ph = (t * 0.8 + i * 0.3) % 1; s += haha(900 - i * 20, 1650 - ph * 260, 0.9, -8, "ها", C.cream, (1 - ph) * 0.55); }
    return cam(s, `translate(-50%,-52%) scale(${f((1.05 + 0.12 * k) * 100) / 100}) rotate(${f(Math.sin(t * 22) * 0.5 * k)}deg)`);
  };

  // ---------- turtle_shouts: mouth bursts open, "!" shock burst, the stick slips out of the beak ----------
  S.turtle_shouts = function (t, T) {
    const k = clamp(t / T, 0, 1);
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="540" cy="1000" r="820" fill="url(#rAnger)" opacity="${f(0.35 + 0.5 * k)}"/>`;
    for (let i = 0; i < 5; i++) { const ph = ((t * 1.3 + i * 0.2) % 1); s += `<g opacity="${f(0.45 * Math.sin(ph * Math.PI))}">${curlCloud((i * 233 + 60) % 1080, ph * 2200 - 150, 0.9, "#fdf1d6", 0.9)}</g>`; }
    // speed lines radiating outward
    s += `<g transform="translate(540 1000)" opacity="${f(0.5 * easeOut(seg(k, 0, 0.3)))}">${Array.from({ length: 18 }, (_, i) => `<path d="M ${Math.cos(i / 18 * TAU) * 520} ${Math.sin(i / 18 * TAU) * 520} L ${Math.cos(i / 18 * TAU) * (900 + 200 * k)} ${Math.sin(i / 18 * TAU) * (900 + 200 * k)}" stroke="${i % 2 ? C.goldLight : C.cream}" stroke-width="${14}" stroke-linecap="round"/>`).join("")}</g>`;
    // the stick tumbling away from the mouth
    const drop = easeIn(seg(k, 0.18, 1));
    const sy = lerp(560, 1400, drop * 0.9), sr = lerp(-4, 150, drop), sx = lerp(540, 760, drop);
    s += `<g transform="translate(${f(sx)} ${f(sy)}) rotate(${f(sr)}) scale(${f(lerp(1.1, 0.8, drop))})">${stick(700)}</g>`;
    // turtle head thrown, mouth wide
    const open = easeOut(seg(k, 0.0, 0.12));
    const sw = lerp(0, 5, k);
    s += `<g transform="rotate(${f(sw)} 540 700)">${A.turtleAt(540, 1100, 3.0, 0, { eyes: "angry", mouth: 0.25 + 0.75 * open, lookY: -1 })}</g>`;
    // big shout mark "!" + "تا کور شود...!" is captioned; here a burst text
    const bp = easeOut(seg(k, 0.04, 0.2));
    if (bp > 0.01) {
      s += `<g transform="translate(840 560) rotate(${f(10 + 4 * Math.sin(t * 12))}) scale(${f((0.5 + 0.6 * bp) * (1 + 0.05 * Math.sin(t * 20)) * 100) / 100})">${bang(0, 0, 2.3, 0, C.gold)}</g>`;
      s += `<g opacity="${f(bp)}">${star4(250, 420, 1.6, C.goldLight, 1, t * 70)}${star4(960, 300, 1.1, C.cream, 1, -t * 60)}${star4(180, 760, 1.0, C.goldLight, 1, t * 40)}</g>`;
    }
    return cam(s, `translate(-50%,-52%) scale(${f((1.06 + 0.1 * k) * 100) / 100}) translate(${f(-30 * k)}px,${f(-20 * k)}px)`);
  };

  // ---------- fall: dramatic vertical plunge; turtle tumbles down, stick spins away, sky streaks upward ----------
  S.fall = function (t, T) {
    const k = clamp(t / T, 0, 1);
    // tall canvas scrolling fast upward = we fall
    let s = `<rect width="1080" height="3600" fill="url(#gSky)"/>`;
    s += `<circle cx="820" cy="420" r="300" fill="url(#rHalo)" opacity="0.7"/><circle cx="820" cy="420" r="92" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    const cl = [[140, 300, 1.1], [620, 700, 0.9], [260, 1150, 1.2], [780, 1500, 1.0], [160, 1900, 0.9], [700, 2300, 1.2], [280, 2700, 1.0], [820, 3050, 0.9], [120, 3300, 1.1]];
    for (const c of cl) s += curlCloud(c[0] + Math.sin(c[1] * 0.01) * 40, c[1], c[2], "#fdf1d6", 0.8);
    // distant hills appear at the bottom as we near the ground
    s += mountain(200, 3560, 760, 460, "#1f4396", "#f2c56a", "#17337c") + mountain(860, 3560, 780, 520, "#2b57b3", "#f2c56a", "#17337c");
    s += `<rect x="0" y="3540" width="1080" height="60" fill="url(#gGreen)"/>`;
    // vertical speed streaks
    for (let i = 0; i < 12; i++) { const ph = (t * 3 + i * 0.083) % 1; const x = (i * 97 + 30) % 1080; s += `<path d="M ${x} ${f(ph * 3600)} L ${x} ${f(ph * 3600 + 180 + (i % 3) * 70)}" stroke="#ffffff" stroke-width="${6 + (i % 3) * 3}" stroke-linecap="round" opacity="0.45"/>`; }
    // camera: follows the falling turtle from top to bottom of the tall canvas
    const camY = lerp(0, -1680, easeIn(k) * 0.6 + k * 0.4);
    // turtle position in canvas coords = camY-relative (screen centre-ish)
    const scrY = 760 + Math.sin(t * 6) * 10; // screen y
    const canY = scrY - camY;
    // stick tumbling away separately
    const stX = 540 + Math.sin(t * 5) * 160, stY = scrY - 260 + Math.cos(t * 4) * 60, canSY = stY - camY;
    let inner = "";
    inner += `<g transform="translate(${f(stX)} ${f(canSY)}) rotate(${f(t * 420)})">${stick(520)}</g>`;
    inner += `<g transform="translate(540 ${f(canY)}) rotate(${f(Math.sin(t * 7) * 28 + t * 120)}) scale(${f(1.0 + 0.15 * k)})">${A.turtleAt(0, 0, 0.95, 0, { eyes: "wide", mouth: 1 })}</g>`;
    // wind streaks close to camera
    inner += `<g opacity="0.8">${Array.from({ length: 8 }, (_, i) => { const ph = (t * 2.6 + i * 0.125) % 1; const x = 60 + (i * 131) % 960; const y = canY - 200 + ph * 1500 - 600; return `<path d="M ${x} ${f(y)} L ${x + (i % 2 ? 14 : -10)} ${f(y + 240)}" stroke="#fff6dc" stroke-width="8" stroke-linecap="round" opacity="${f(0.5 * Math.sin(ph * Math.PI))}"/>`; }).join("")}</g>`;
    const svg = A.svg(s + inner, "", { noVig: false, h: 3600 });
    return `<div class="cam" style="transform:translate(-540px,-1800px)"><div class="tall" style="height:3600px;transform:translateY(${f(camY)}px)">${svg}</div></div>`;
  };

  // ---------- landing: soft comic landing on a grassy knoll — dust puff, little stars orbiting the dizzy head, no gore ----------
  S.landing = function (t, T) {
    const k = clamp(t / T, 0, 1);
    let s = `<rect width="1080" height="1920" fill="url(#gSky)"/>`;
    s += `<circle cx="180" cy="300" r="280" fill="url(#rHalo)" opacity="0.6"/><circle cx="180" cy="300" r="84" fill="url(#rSun)" stroke="${C.goldDeep}" stroke-width="5"/>`;
    s += curlCloud(((t * 14) + 300) % 1500 - 200, 420, 1.0, "#fdf1d6", 0.8);
    s += mountain(200, 1400, 720, 420, "#2b57b3", "#f2c56a", "#17337c") + mountain(880, 1400, 760, 480, "#1f4396", "#f2c56a", "#17337c");
    s += `<rect x="0" y="1390" width="1080" height="530" fill="url(#gGreen)"/>`;
    s += `<path d="M -40 1500 Q 540 1270 1120 1500 L 1120 1920 L -40 1920 Z" fill="#6f9a4a"/>`;
    s += cypress(90, 1500, 280, "#3d6535", "#5f8a4a") + tree(1000, 1500, 240, "#3d6535", "#5f8a4a", 4);
    // impact moment: squash & bounce
    const impact = 0.12; // rel time
    const sq = clamp(1 - Math.abs(t - impact) / 0.18, 0, 1);
    const bounce = t > impact ? Math.abs(Math.sin((t - impact) * 9)) * Math.exp(-(t - impact) * 6) * 46 : 0;
    const ty = 1405 - bounce;
    // dust ring expanding
    const dp = clamp((t - impact) / 0.55, 0, 1);
    let dust = "";
    if (dp > 0) {
      for (let i = 0; i < 8; i++) { const a = Math.PI + (i / 7) * Math.PI; const d = 40 + easeOut(dp) * (170 + (i % 2) * 60); dust += `<circle cx="${f(540 + Math.cos(a) * d)}" cy="${f(1476 + Math.sin(a) * d * 0.28)}" r="${f((34 + (i % 3) * 10) * (0.5 + dp))}" fill="${C.cream}" opacity="${f((1 - dp) * 0.9)}"/>`; }
    }
    s += dust;
    // the stick lying on the grass beside
    const stp = easeOut(clamp((t - impact) / 0.4, 0, 1));
    s += `<g transform="translate(${f(lerp(800, 745, stp))} ${f(lerp(800, 1440, stp))}) rotate(${f(lerp(60, -14, stp))})">${stick(420)}</g>`;
    // turtle on the knoll, squashed then bouncing, dizzy eyes
    const sxs = 1 + 0.16 * sq, sys = 1 - 0.17 * sq;
    s += `<ellipse cx="540" cy="1466" rx="${f(190 * sxs)}" ry="26" fill="#000" opacity="0.22"/>`;
    s += `<g transform="translate(540 ${f(ty)}) scale(${f(sxs)} ${f(sys)})">${A.turtleAt(0, 0, 1.25, 0, { eyes: t > impact + 0.25 ? "closed" : "wide", mouth: t > impact + 0.25 ? 0.05 : 0.9, smile: 0.3 })}</g>`;
    // dizzy stars orbiting
    if (t > impact + 0.18) {
      const o = clamp((t - impact - 0.18) / 0.3, 0, 1);
      for (let i = 0; i < 4; i++) { const a = t * 5 + i * TAU / 4; s += star4(540 + Math.cos(a) * 190, 1405 - 290 + Math.sin(a) * 46, 1.15 * o, i % 2 ? C.goldLight : C.gold, o, a * 57); }
    }
    // comic "بووم" puff at impact
    const bp = clamp((t - impact) / 0.5, 0, 1);
    if (bp > 0 && bp < 1) s += `<g transform="translate(850 960) scale(${f((0.6 + 0.6 * easeOut(bp)) * 100) / 100}) rotate(${f(-10)})" opacity="${f(1 - bp * bp)}">${txt(0, 0, "بووم!", 96, C.gold, C.ink, 18)}</g>`;
    return cam(s, `translate(-540px,calc(-960px + ${f(Math.sin(t * 30) * 10 * Math.exp(-t * 9))}px)) scale(${f((1.05 + 0.06 * k) * 100) / 100})`);
  };

  // ---------- ducks_regret: the two ducks hover above, heads bowed, tears; speech bubble "کاش پند ما را گوش می‌کردی." ----------
  S.ducks_regret = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gGreyBlue)"/>`;
    s += `<circle cx="540" cy="420" r="420" fill="url(#rHalo)" opacity="0.35"/><circle cx="540" cy="420" r="96" fill="#f3d9a0" opacity="0.95"/>`;
    s += curlCloud(((t * 14) + 200) % 1500 - 200, 760, 1.0, "#3a4a88", 0.8) + curlCloud(((t * 9) + 900) % 1500 - 200, 560, 0.8, "#2a3a78", 0.75);
    // ground far below: green knoll with the tiny turtle lying safely and the stick
    s += `<path d="M -40 1560 Q 540 1400 1120 1560 L 1120 1920 L -40 1920 Z" fill="#5f8a4a"/><path d="M -40 1620 Q 540 1480 1120 1620 L 1120 1920 L -40 1920 Z" fill="#4d7a3e"/>`;
    s += `<g opacity="0.95">${A.turtleAt(520, 1700, 0.42, 0, { eyes: "closed", mouth: 0, smile: 1 })}</g>`;
    s += `<g transform="translate(640 1640) rotate(14) scale(0.3)">${stick(400)}</g>`;
    // hovering ducks, wings beating slowly, heads drooping
    const hov = Math.sin(t * 2.6) * 12;
    const bow = 6 + 3 * Math.sin(t * 1.8);
    s += A.duckAt(255, 1160 + hov, 1.02, bow, { wing: flap(t, 2.2, 0), eyes: "sad", mouth: 0.05, drake: 1 }, false);
    s += A.duckAt(835, 1130 - hov, 0.98, -bow, { wing: flap(t, 2.2, 0.5), eyes: "sad", mouth: 0.05 }, true);
    for (let i = 0; i < 2; i++) { const ph = (t * 0.8 + i * 0.5) % 1; s += drop(296 + i * 22, 1290 + ph * 110, 0.9 * (1 - ph * 0.3), C.turquoiseLight); s += drop(838 - i * 18, 1280 + ((ph + 0.3) % 1) * 110, 0.85, C.turquoiseLight); }
    // regret bubble
    const pop = easeOut(seg(t, 0.16 * T, 0.3 * T));
    if (pop > 0.01) {
      s += `<g transform="translate(540 ${f(560 - 10 * Math.sin(t * 2.6))}) scale(${f((0.6 + 0.4 * pop) * 100) / 100})" opacity="${f(pop)}"><path d="M -330 70 C -400 70 -420 6 -356 -22 C -360 -92 -262 -130 -190 -104 C -140 -150 -46 -150 -6 -112 C 40 -148 140 -140 174 -98 C 262 -118 356 -82 348 -24 C 396 -4 380 70 316 70 Z" fill="${C.cream}" stroke="${C.ink}" stroke-width="9" stroke-linejoin="round"/><circle cx="-366" cy="98" r="16" fill="${C.cream}" stroke="${C.ink}" stroke-width="7"/><circle cx="-396" cy="126" r="10" fill="${C.cream}" stroke="${C.ink}" stroke-width="6"/>${txt(-6, -14, "کاش پند ما را", 56, C.ink)}${txt(-6, 50, "گوش می‌کردی.", 56, C.terracotta)}</g>`;
    }
    return cam(s, `translate(-50%,-50%) scale(${f((1.02 + 0.07 * smooth(t / T)) * 100) / 100})`);
  };

  // ---------- message: final card — big Persian proverb over a calm golden night pond, tazhib frame, three friends safe & smiling ----------
  S.message = function (t, T) {
    const k = smooth(clamp(t / T, 0, 1));
    let s = `<rect width="1080" height="1920" fill="url(#gNight)"/>`;
    // stars twinkling
    const r = rng(41);
    for (let i = 0; i < 46; i++) { const x = r() * 1080, y = r() * 1100, sz = 0.25 + r() * 0.5, ph = r() * 6.28; s += star4(x, y, sz * (0.7 + 0.3 * Math.sin(t * 3 + ph)), i % 4 === 0 ? C.goldLight : C.cream, 0.5 + 0.4 * Math.sin(t * 3 + ph), 0); }
    s += `<circle cx="860" cy="210" r="230" fill="url(#rHalo)" opacity="0.55"/><circle cx="860" cy="210" r="84" fill="url(#rMoon)" stroke="${C.gold}" stroke-width="5"/>`;
    // big girih rosette halo behind the text
    s += `<g transform="translate(540 760) rotate(${f(t * 4)})" opacity="0.9"><circle r="370" fill="${C.lapisDeep}" opacity="0.75"/><circle r="372" fill="none" stroke="${C.gold}" stroke-width="6"/>${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30})">${star8(0, -330, 30, 13, C.gold, 0.95)}</g>`).join("")}${star8(0, 0, 320, 140, C.gold, 0.16)}${star8(0, 0, 250, 108, C.goldLight, 0.14)}<circle r="212" fill="none" stroke="${C.gold}" stroke-width="4" opacity="0.7"/></g>`;
    // calm pond below with moon reflection & lotus
    s += `<rect x="0" y="1300" width="1080" height="620" fill="url(#gDeep)"/>`;
    for (let i = 0; i < 7; i++) { const yy = 1320 + i * 34, ww = 200 - i * 18 + Math.sin(t * 2 + i) * 20, xx = 860 + Math.sin(t * 1.5 + i * 0.8) * 16; s += `<rect x="${f(xx - ww / 2)}" y="${yy}" width="${f(Math.max(10, ww))}" height="10" rx="5" fill="${C.goldLight}" opacity="${f(0.7 - i * 0.07)}"/>`; }
    s += `<g>${ripples(300, 1480, 130, 26, 3, t)}${ripples(760, 1560, 110, 22, 3, t + 0.4)}</g>`;
    s += `<g transform="translate(0 ${f(Math.sin(t * 1.7) * 5)})">${lotus(180, 1650, 1.5, C.rose, "#f3b3a2")}</g>${lilyPad(140, 1668, 1.7, "#2e7a70")}${lilyPad(990, 1700, 1.5, "#2e7a70")}`;
    // the three friends safe and smiling on the bank by the water
    const bob = Math.sin(t * 2.2) * 5;
    s += `<path d="M -20 1760 Q 300 1700 560 1760 Q 800 1810 1100 1740 L 1100 1920 L -20 1920 Z" fill="#0a1a4a"/>`;
    s += `<g transform="translate(0 ${f(bob * 0.5)})">${A.duckAt(150, 1700, 0.62, -6, { wing: 0.5 + 0.15 * flap(t, 1.4), eyes: "happy", drake: 1 }, false)}${A.turtleAt(350, 1750, 0.54, 0, { eyes: "happy", smile: 1, mouth: 0.05 })}${A.duckAt(550, 1710, 0.62, 6, { wing: 0.5 + 0.15 * flap(t, 1.4, 0.5), eyes: "happy" }, true)}</g>`;
    // sparkles rising
    for (let i = 0; i < 8; i++) { const ph = (t * 0.35 + i * 0.125) % 1; s += star4(120 + (i * 131) % 840, 1800 - ph * 700, 0.5 + 0.3 * (1 - ph), C.goldLight, Math.sin(ph * Math.PI) * 0.9, t * 40 + i * 30); }
    // the proverb text
    const a = easeOut(seg(k, 0.0, 0.25));
    s += `<g opacity="${f(a)}" transform="translate(0 ${f((1 - a) * 20)})">${txt(540, 640, "گاهی یک لحظه", 84, C.cream, C.lapisDeep, 16)}${txt(540, 790, "سُکوت،", 150, C.goldLight, C.lapisDeep, 22)}${txt(540, 960, "جانت را نجات می‌دهد.", 82, C.cream, C.lapisDeep, 16)}</g>`;
    // series signature at the bottom of the circle
    s += `<g opacity="${f(a * 0.95)}"><rect x="250" y="1088" width="580" height="78" rx="39" fill="${C.lapisDeep}" stroke="${C.gold}" stroke-width="5"/>${txt(540, 1142, "قصه‌های کلیله و دمنه", 44, C.goldLight)}</g>`;
    return cam(s, `translate(-50%,-50%) scale(${f((1.0 + 0.05 * k) * 100) / 100})`, `<linearGradient id="gNightT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1840"/><stop offset="1" stop-color="#17337c"/></linearGradient>`);
  };

  // ---------- message_end: closing card — lapis night, the trio flies up toward small stars, series name + tiny message seal ----------
  S.message_end = function (t, T) {
    const k = smooth(clamp(t / T, 0, 1));
    let s = `<rect width="1080" height="1920" fill="url(#gNight)"/>`;
    const r = rng(53);
    for (let i = 0; i < 40; i++) { const x = r() * 1080, y = r() * 1300, sz = 0.3 + r() * 0.55, ph = r() * 6.28; s += star4(x, y, sz * (0.7 + 0.3 * Math.sin(t * 3.5 + ph)), i % 4 === 0 ? C.goldLight : C.cream, 0.5 + 0.4 * Math.sin(t * 3.5 + ph), 0); }
    s += `<circle cx="860" cy="230" r="250" fill="url(#rHalo)" opacity="0.55"/><circle cx="860" cy="230" r="84" fill="url(#rMoon)" stroke="${C.gold}" stroke-width="5"/>`;
    // distant village silhouette & hills at the bottom
    s += mountain(180, 1700, 700, 380, "#12296a", "#e8ad35", "#0c1c4d") + mountain(900, 1700, 760, 440, "#17337c", "#e8ad35", "#0c1c4d");
    s += `<rect x="0" y="1690" width="1080" height="230" fill="#081233"/>`;
    s += `<g opacity="0.9"><path d="M 700 1690 C 700 1640 790 1640 790 1690 Z" fill="#1e8f8b"/><rect x="690" y="1686" width="110" height="12" fill="#0c1c4d"/><rect x="820" y="1660" width="70" height="30" fill="#0c1c4d"/><rect x="812" y="1650" width="86" height="12" fill="#1e8f8b"/><rect x="600" y="1668" width="60" height="22" fill="#0c1c4d"/><rect x="594" y="1660" width="72" height="10" fill="#1e8f8b"/></g>`;
    // the trio glides across the middle band, left to right, small and clear
    const p = smooth(clamp(t / T, 0, 1));
    const tx = lerp(290, 600, p), ty = lerp(990, 1000, p) + Math.sin(t * 3) * 8;
    // dotted trail behind them
    s += `<path d="M ${f(tx - 330)} ${f(ty + 120)} Q ${f(tx - 190)} ${f(ty + 10)} ${f(tx - 120)} ${f(ty + 96)}" stroke="${C.goldLight}" stroke-width="6" stroke-dasharray="4 22" stroke-linecap="round" fill="none" opacity="0.7"/>`;
    s += trio(tx, ty, 380, t, { duckS: 0.6, turtleS: 0.54, flapHz: 3.0, tilt: -3, eyes: "happy", mouth: 0.24, duckEyes: "open", compact: true });
    // big closing words (short) + series seal
    const a = easeOut(seg(k, 0.0, 0.3));
    s += `<g opacity="${f(a)}" transform="translate(0 ${f((1 - a) * 24)})">${txt(540, 470, "سُکوت،", 170, C.goldLight, C.lapisDeep, 24)}${txt(540, 600, "جانت را نجات می‌دهد.", 72, C.cream, C.lapisDeep, 16)}</g>`;
    s += `<g opacity="${f(a * 0.98)}"><rect x="290" y="690" width="500" height="84" rx="42" fill="${C.lapisDeep}" stroke="${C.gold}" stroke-width="5"/>${txt(540, 748, "قصه‌های کلیله و دمنه", 46, C.goldLight)}</g>`;
    for (let i = 0; i < 8; i++) { const ph = (t * 0.5 + i * 0.125) % 1; s += star4(140 + (i * 137) % 800, 1800 - ph * 800, 0.5 + 0.3 * (1 - ph), C.goldLight, Math.sin(ph * Math.PI) * 0.9, t * 40 + i * 30); }
    return cam(s, `translate(-50%,-50%) scale(${f((1.04 + 0.03 * k) * 100) / 100})`);
  };
  // ---------- hook: opening 2s — gold tazhib on lapis, open book in the centre, the trio small below, camera pushes in ----------
  S.hook = function (t, T) {
    let s = `<rect width="1080" height="1920" fill="url(#gNight)"/>`;
    const r = rng(71);
    for (let i = 0; i < 34; i++) { const x = r() * 1080, y = r() * 1920, sz = 0.3 + r() * 0.5, ph = r() * 6.28; s += star4(x, y, sz * (0.7 + 0.3 * Math.sin(t * 4 + ph)), C.goldLight, 0.5 + 0.35 * Math.sin(t * 4 + ph), 0); }
    // rotating outer tazhib ring behind the title
    s += `<g transform="translate(540 880) rotate(${f(t * 9)})" opacity="0.9"><circle r="492" fill="none" stroke="${C.gold}" stroke-width="6"/>${arrayRing(16, 440, () => star8(0, 0, 26, 11, C.gold, 0.95))}${arrayRing(24, 492, () => `<circle r="7" fill="${C.goldLight}"/>`)}<circle r="404" fill="${C.lapisDeep}" opacity="0.55" stroke="${C.gold}" stroke-width="4"/></g>`;
    // warm glow behind title
    s += `<circle cx="540" cy="870" r="430" fill="url(#rGlowBlue)" opacity="0.95"/>`;
    // the open book (miniature) under the title
    s += `<g transform="translate(540 1040)"><ellipse cx="0" cy="40" rx="300" ry="40" fill="#000" opacity="0.3"/><path d="M 0 -10 C -70 -44 -190 -40 -250 -14 L -250 34 C -190 10 -70 8 0 44 Z" fill="${C.cream}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/><path d="M 0 -10 C 70 -44 190 -40 250 -14 L 250 34 C 190 10 70 8 0 44 Z" fill="${C.goldLight}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/><path d="M -200 6 C -150 -6 -90 -6 -40 12 M -200 22 C -150 10 -90 10 -40 26 M 200 6 C 150 -6 90 -6 40 12 M 200 22 C 150 10 90 10 40 26" stroke="${C.woodDark}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.55"/><path d="M 0 -10 L 0 44" stroke="${C.ink}" stroke-width="7"/><path d="M 0 44 L 0 78" stroke="${C.terracotta}" stroke-width="10" stroke-linecap="round"/><circle cx="0" cy="86" r="12" fill="${C.terracotta}" stroke="${C.ink}" stroke-width="5"/></g>`;
    // the trio at the lower third, flying in from the right and rising a little
    const inP = easeOut(clamp(t / T, 0, 1));
    const tx = lerp(1250, 540, inP), ty = 1620 - 26 * inP + Math.sin(t * 3) * 8;
    s += trio(tx, ty, 420, t, { duckS: 0.66, turtleS: 0.6, flapHz: 2.8, tilt: -4, eyes: "happy", mouth: 0.24, duckEyes: "open", compact: true });
    // sparkles trailing
    for (let i = 0; i < 5; i++) { const ph = (t * 1.2 + i * 0.2) % 1; s += star4(tx - 170 - ph * 200 * (1 - inP), ty + 60 + Math.sin(ph * 6 + i) * 26, 0.7 * (1 - ph), C.goldLight, (1 - ph) * 0.9, t * 60); }
    return cam(s, `translate(-540px,calc(-960px + ${f(lerp(-34, 0, smooth(t / T)))}px)) scale(${f((1.14 - 0.12 * smooth(t / T)) * 100) / 100})`);
  };
  function arrayRing(n, R, fn) { let out = ""; for (let i = 0; i < n; i++) out += `<g transform="rotate(${(i * 360) / n}) translate(0 ${-R})">${fn(i)}</g>`; return out; }
  S._trio = trio;
})(typeof window !== "undefined" ? window : globalThis);
