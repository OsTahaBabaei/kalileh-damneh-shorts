/* Persian-miniature-flavoured SVG art library for the Kelileh & Demneh shorts.
 * Everything is plain string-building so artlib.js runs both in node (to
 * generate the HTML) and in the browser (for rAF preview).
 */
(function (root) {
  "use strict";

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeIn = (t) => Math.pow(clamp(t, 0, 1), 2.2);
  const seg = (t, a, b) => clamp((t - a) / (b - a || 1e-6), 0, 1);
  const f = (n) => (Math.round(n * 10) / 10).toString();

  // ---------- palette ----------
  const C = {
    lapis: "#17337c", lapisDeep: "#0c1c4d", lapisLight: "#2b57b3", lapisMid: "#1f4396",
    gold: "#e8ad35", goldLight: "#f9db84", goldDeep: "#b2761b",
    terracotta: "#c2532f", ochre: "#d98e3a", rust: "#a8432a",
    cream: "#f7e8c8", creamDark: "#e6cfa0",
    turquoise: "#1e8f8b", turquoiseLight: "#54bdb1", turquoiseDeep: "#136b6c",
    rose: "#d27b6a", leaf: "#5f8a4a", leafDark: "#3d6535", leafLight: "#86b05f",
    ink: "#2a1810", plum: "#7a2e4e", sand: "#e9c98a", sandDark: "#c99a55",
    wood: "#8a5a2b", woodDark: "#5d3a1a", woodLight: "#b98044",
    mud: "#b98352", mudDark: "#8e5f36", night: "#0e1638",
    skin: "#e8b48a", skinDark: "#c48a5c", red: "#d2452f", white: "#fff8e8",
  };

  // ---------- shared defs ----------
  function defs() {
    const s = (id, c1, c2, x1, y1, x2, y2) =>
      `<linearGradient id="${id}" x1="${x1 || 0}" y1="${y1 || 0}" x2="${x2 || 0}" y2="${y2 === undefined ? 1 : y2}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
    return [
      s("gSky", "#0f2a6e", "#2f63bd"),
      s("gSkyWarm", "#1b3f8f", "#e3904a", 0, 0, 0.6, 1),
      s("gDusk", "#132a66", "#c8603a", 0, 0, 0.4, 1),
      s("gDawn", "#2a4a96", "#f2b45e", 0, 0, 0.5, 1),
      s("gWater", "#54bdb1", "#136b6c"),
      s("gDeep", "#1b4f9c", "#0c1c4d"),
      s("gGold", "#f9db84", "#d99322"),
      s("gGoldDeep", "#e8ad35", "#a2661a"),
      s("gSand", "#f1d79c", "#c99a55"),
      s("gGreen", "#86b05f", "#3d6535"),
      s("gRed", "#e06a3c", "#8f2f1c"),
      s("gTerr", "#d9743f", "#8f3520", 0, 0, 0.2, 1),
      s("gSun", "#fff3c4", "#f2a33a"),
      s("gTurtle", "#9fd27b", "#4d8a3e"),
      s("gShell", "#f0c060", "#a86a22"),
      s("gShellDark", "#c9862c", "#6f4314"),
      s("gDuck", "#fffaf0", "#d9d0c0"),
      s("gDuckCream", "#fff3d6", "#e2c48c"),
      s("gWing", "#fbf1dc", "#c9b99a"),
    ].join("");
  }

  function radial(id, c1, c2, c3, a, b, c) {
    return `<radialGradient id="${id}" cx="${a}" cy="${b}" r="${c}"><stop offset="0" stop-color="${c1}"/><stop offset="0.55" stop-color="${c2}" stop-opacity="0.75"/><stop offset="1" stop-color="${c3}" stop-opacity="0"/></radialGradient>`;
  }

  // ---------- background helpers ----------
  // 8-point star (Islamic rosette)
  function star8(cx, cy, R, r, fill, op, stroke) {
    let pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI / 8) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? R : r;
      pts.push(f(cx + Math.cos(a) * rr) + "," + f(cy + Math.sin(a) * rr));
    }
    return `<polygon points="${pts.join(" ")}" fill="${fill}" opacity="${op === undefined ? 1 : op}"${stroke ? ` stroke="${stroke}" stroke-width="3"` : ""}/>`;
  }

  // one eight-pointed girih tile (two squares)
  function starTile(cx, cy, s, stroke, sw, op) {
    const a = s / 2;
    const op2 = String(op === undefined ? 0.45 : op);
    return `<g fill="none" stroke="${stroke}" stroke-width="${sw}" opacity="${op2}"><rect x="${f(cx - a)}" y="${f(cy - a)}" width="${s}" height="${s}"/><rect x="${f(cx - a)}" y="${f(cy - a)}" width="${s}" height="${s}" transform="rotate(45 ${f(cx)} ${f(cy)})"/></g>`;
  }

  // tiled girih band (wide screens) — returns repeated tiles
  function girihBand(x0, y0, cols, rows, size, stroke, op, sw) {
    let out = "";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out += starTile(x0 + c * size + size / 2, y0 + r * size + size / 2, size * 0.62, stroke, sw || 3, op);
    return out;
  }

  // scalloped cloud (miniature style) — centre cx, top-left-ish, s = scale
  function cloud(cx, cy, s, fill, op, grad) {
    const p = [];
    const bumps = [[-70, 18, 44], [-30, -8, 54], [22, -14, 58], [68, 14, 46]];
    let body = "";
    for (const b of bumps) body += `<circle cx="${f(cx + b[0] * s)}" cy="${f(cy + b[1] * s)}" r="${f(b[2] * s)}"/>`;
    body += `<rect x="${f(cx - 70 * s)}" y="${f(cy + 10 * s)}" width="${f(138 * s)}" height="${f(50 * s)}" rx="${f(22 * s)}"/>`;
    return `<g fill="${grad ? `url(#${grad})` : fill}" opacity="${op === undefined ? 0.92 : op}">${body}</g>`;
  }

  // curly comma-cloud (Persian "abr" motif)
  function curlCloud(cx, cy, s, fill, op) {
    return `<g fill="${fill}" opacity="${op === undefined ? 0.9 : op}" transform="translate(${f(cx)} ${f(cy)}) scale(${s})">
      <path d="M -90 10 C -130 10 -130 -40 -80 -42 C -84 -80 -24 -92 0 -62 C 20 -96 86 -84 82 -42 C 130 -44 132 12 90 12 Z"/>
      <path d="M -70 12 C -96 30 -130 26 -140 4 C -118 14 -100 8 -96 -6 Z"/>
      <path d="M 70 12 C 96 30 130 26 140 4 C 118 14 100 8 96 -6 Z"/>
    </g>`;
  }

  // hill / mountain: rounded dome shapes in layered tones
  function hills(y, amp, fill, op, seed, w) {
    const W = w || 1080;
    const r = rng(seed || 3);
    let pts = `M -20 ${f(y + 60)}`;
    let x = -20;
    while (x < W + 40) {
      const ww = 120 + r() * 160;
      const hh = amp * (0.55 + r() * 0.6);
      pts += ` Q ${f(x + ww * 0.5)} ${f(y - hh)} ${f(x + ww)} ${f(y - amp * 0.2 * r())}`;
      x += ww;
    }
    pts += ` L ${W + 20} 2000 L -20 2000 Z`;
    return `<path d="${pts}" fill="${fill}" opacity="${op === undefined ? 1 : op}"/>`;
  }

  // Persian miniature rock/kelisā-like hillock (layered scalloped mountain)
  function mountain(cx, baseY, w, h, c1, c2, c3) {
    const hw = w / 2;
    return `<g>
      <path d="M ${f(cx - hw)} ${f(baseY)} C ${f(cx - hw * 0.85)} ${f(baseY - h * 0.45)} ${f(cx - hw * 0.5)} ${f(baseY - h * 0.55)} ${f(cx - hw * 0.38)} ${f(baseY - h * 0.7)} C ${f(cx - hw * 0.22)} ${f(baseY - h)} ${f(cx + hw * 0.05)} ${f(baseY - h * 1.05)} ${f(cx + hw * 0.2)} ${f(baseY - h * 0.78)} C ${f(cx + hw * 0.3)} ${f(baseY - h * 0.62)} ${f(cx + hw * 0.55)} ${f(baseY - h * 0.66)} ${f(cx + hw * 0.66)} ${f(baseY - h * 0.42)} C ${f(cx + hw * 0.85)} ${f(baseY - h * 0.36)} ${f(cx + hw * 0.95)} ${f(baseY - h * 0.15)} ${f(cx + hw)} ${f(baseY)} Z" fill="${c1}"/>
      <path d="M ${f(cx - hw * 0.38)} ${f(baseY - h * 0.7)} C ${f(cx - hw * 0.2)} ${f(baseY - h * 0.9)} ${f(cx)} ${f(baseY - h * 0.86)} ${f(cx + hw * 0.12)} ${f(baseY - h * 0.66)} C ${f(cx - hw * 0.02)} ${f(baseY - h * 0.7)} ${f(cx - hw * 0.2)} ${f(baseY - h * 0.62)} ${f(cx - hw * 0.38)} ${f(baseY - h * 0.7)} Z" fill="${c2}"/>
      <path d="M ${f(cx - hw * 0.62)} ${f(baseY - h * 0.3)} C ${f(cx - hw * 0.5)} ${f(baseY - h * 0.48)} ${f(cx - hw * 0.3)} ${f(baseY - h * 0.42)} ${f(cx - hw * 0.2)} ${f(baseY - h * 0.3)} C ${f(cx - hw * 0.32)} ${f(baseY - h * 0.2)} ${f(cx - hw * 0.46)} ${f(baseY - h * 0.16)} ${f(cx - hw * 0.62)} ${f(baseY - h * 0.3)} Z" fill="${c3}" opacity="0.7"/>
    </g>`;
  }

  // stylised cypress tree (sarv), h = height
  function cypress(x, baseY, h, c1, c2) {
    const w = h * 0.36;
    return `<g>
      <rect x="${f(x - h * 0.028)}" y="${f(baseY - h * 0.2)}" width="${f(h * 0.056)}" height="${f(h * 0.2)}" fill="${C.woodDark}"/>
      <path d="M ${f(x)} ${f(baseY - h)} C ${f(x + w * 0.42)} ${f(baseY - h * 0.74)} ${f(x + w * 0.62)} ${f(baseY - h * 0.42)} ${f(x + w * 0.3)} ${f(baseY - h * 0.16)} L ${f(x - w * 0.3)} ${f(baseY - h * 0.16)} C ${f(x - w * 0.62)} ${f(baseY - h * 0.42)} ${f(x - w * 0.42)} ${f(baseY - h * 0.74)} ${f(x)} ${f(baseY - h)} Z" fill="${c1 || C.leafDark}"/>
      <path d="M ${f(x)} ${f(baseY - h)} C ${f(x + w * 0.2)} ${f(baseY - h * 0.74)} ${f(x + w * 0.26)} ${f(baseY - h * 0.42)} ${f(x + w * 0.12)} ${f(baseY - h * 0.16)} L ${f(x - w * 0.04)} ${f(baseY - h * 0.16)} C ${f(x - w * 0.2)} ${f(baseY - h * 0.44)} ${f(x - w * 0.1)} ${f(baseY - h * 0.74)} ${f(x)} ${f(baseY - h)} Z" fill="${c2 || C.leaf}" opacity="0.85"/>
      <path d="M ${f(x)} ${f(baseY - h * 0.92)} L ${f(x + w * 0.18)} ${f(baseY - h * 0.3)} M ${f(x)} ${f(baseY - h * 0.92)} L ${f(x - w * 0.18)} ${f(baseY - h * 0.3)}" stroke="${C.leafDark}" stroke-width="${f(Math.max(2, h * 0.012))}" stroke-linecap="round" fill="none" opacity="0.5"/>
    </g>`;
  }

  // round fruit tree
  function tree(x, baseY, h, c1, c2, seed) {
    const r = rng(seed || 5);
    const cy = baseY - h * 0.74;
    const R = h * 0.3;
    let dots = "";
    for (let i = 0; i < 7; i++) {
      dots += `<circle cx="${f(x + (r() - 0.5) * R * 1.5)}" cy="${f(cy + (r() - 0.4) * R * 1.1)}" r="${f(h * 0.028)}" fill="${i % 2 ? C.gold : C.terracotta}"/>`;
    }
    return `<g>
      <path d="M ${f(x - h * 0.04)} ${f(baseY)} L ${f(x - h * 0.025)} ${f(baseY - h * 0.5)} L ${f(x + h * 0.025)} ${f(baseY - h * 0.5)} L ${f(x + h * 0.05)} ${f(baseY)} Z" fill="${C.woodDark}"/>
      <circle cx="${f(x - R * 0.45)}" cy="${f(cy + R * 0.25)}" r="${f(R * 0.62)}" fill="${c1 || C.leafDark}"/>
      <circle cx="${f(x + R * 0.45)}" cy="${f(cy + R * 0.2)}" r="${f(R * 0.66)}" fill="${c1 || C.leafDark}"/>
      <circle cx="${f(x)}" cy="${f(cy - R * 0.2)}" r="${f(R * 0.78)}" fill="${c2 || C.leaf}"/>
      <circle cx="${f(x - R * 0.3)}" cy="${f(cy - R * 0.45)}" r="${f(R * 0.3)}" fill="${C.leafLight}" opacity="0.55"/>
      ${dots}
    </g>`;
  }

  // reeds / lily pads / lotus
  function reeds(x, baseY, h, n, seed, col) {
    const r = rng(seed || 7);
    let out = "";
    for (let i = 0; i < (n || 5); i++) {
      const dx = (i - (n - 1) / 2) * h * 0.11 + (r() - 0.5) * 10;
      const hh = h * (0.7 + r() * 0.45);
      const bend = (r() - 0.5) * h * 0.3;
      const tx = x + dx + bend, ty = baseY - hh;
      out += `<path d="M ${f(x + dx)} ${f(baseY)} Q ${f(x + dx + bend * 0.3)} ${f(baseY - hh * 0.6)} ${f(tx)} ${f(ty)}" stroke="${col || C.leafDark}" stroke-width="${f(h * 0.035)}" fill="none" stroke-linecap="round"/>`;
      out += `<ellipse cx="${f(tx)}" cy="${f(ty)}" rx="${f(h * 0.03)}" ry="${f(h * 0.09)}" fill="${C.woodLight}" transform="rotate(${f((i % 2 ? 1 : -1) * 14)} ${f(tx)} ${f(ty)})"/>`;
    }
    return `<g>${out}</g>`;
  }
  function lotus(x, y, s, col, col2) {
    // open lotus flower, 7 petals
    let p = "";
    for (let i = -3; i <= 3; i++) {
      const a = i * 24;
      p += `<path d="M 0 0 C -14 -22 -12 -48 0 -62 C 12 -48 14 -22 0 0 Z" fill="${i % 2 === 0 ? (col || C.rose) : (col2 || "#f3b3a2")}" transform="rotate(${a}) translate(0 -4)"/>`;
    }
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">${p}<circle cx="0" cy="-10" r="8" fill="${C.gold}"/></g>`;
  }
  function lilyPad(x, y, s, col) {
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})"><path d="M 0 0 L 34 -8 A 36 26 0 1 0 34 8 Z" fill="${col || C.leaf}" opacity="0.95"/><path d="M -28 0 A 30 20 0 0 1 0 -20" stroke="${C.leafLight}" stroke-width="3" fill="none" opacity="0.5"/></g>`;
  }

  // birds in distance (small arcs)
  function farBirds(x, y, s, n, col, op) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const dx = i * 26 * s, dy = Math.sin(i * 1.7) * 10 * s;
      out += `<path d="M ${f(x + dx - 13 * s)} ${f(y + dy)} Q ${f(x + dx - 6 * s)} ${f(y + dy - 10 * s)} ${f(x + dx)} ${f(y + dy)} Q ${f(x + dx + 6 * s)} ${f(y + dy - 10 * s)} ${f(x + dx + 13 * s)} ${f(y + dy)}" stroke="${col || C.lapisDeep}" stroke-width="${f(3 * s)}" fill="none" stroke-linecap="round"/>`;
    }
    return `<g opacity="${op === undefined ? 0.7 : op}">${out}</g>`;
  }

  // ---------- characters ----------
  // TURTLE (front view).  State: {mouth: 0..1 (open), eyes:'open'|'sad'|'happy'|'closed'|'angry'|'wide', blink:0..1, tears:0..1}
  function turtle(state) {
    const st = state || {};
    const m = clamp(st.mouth || 0, 0, 1);
    const eyes = st.eyes || "open";
    const blink = clamp(st.blink || 0, 0, 1);
    const ey = 1 - 0.9 * blink;
    const tears = clamp(st.tears || 0, 0, 1);
    const ink = C.ink;
    // eyes
    let eyeHtml = "";
    const eye = (cx) => {
      if (eyes === "closed" || blink > 0.55) return `<path d="M ${cx - 17} 0 Q ${cx} 12 ${cx + 17} 0" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      if (eyes === "happy") return `<path d="M ${cx - 17} 4 Q ${cx} -16 ${cx + 17} 4" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      if (eyes === "angry") return `<g><ellipse cx="${cx}" cy="0" rx="15" ry="${f(12 * ey)}" fill="${C.white}" stroke="${ink}" stroke-width="4"/><circle cx="${cx + (st.lookX || 0)}" cy="${f(2 * ey)}" r="7" fill="${ink}"/><path d="M ${cx - 20} -16 L ${cx + 18} ${cx === 0 ? 16 : -20}" stroke="${ink}" stroke-width="7" stroke-linecap="round" transform="${cx < 200 ? '' : 'scale(-1,1) translate(' + (-2 * cx) + ',0)'}"/>${""}</g>`;
      if (eyes === "sad") return `<g><ellipse cx="${cx}" cy="0" rx="15" ry="${f(15 * ey)}" fill="${C.white}" stroke="${ink}" stroke-width="4"/><circle cx="${cx}" cy="${f(4 * ey)}" r="8" fill="${ink}"/><circle cx="${cx - 4}" cy="${f(0 * ey)}" r="2.5" fill="${C.white}"/><path d="M ${cx - 20} -14 L ${cx + 6} -22" stroke="${ink}" stroke-width="5" stroke-linecap="round" transform="${cx < 200 ? '' : 'translate(' + (2 * cx - 14) + ',0) scale(-1,1)'}"/></g>`;
      if (eyes === "wide") return `<g><circle cx="${cx}" cy="0" r="19" fill="${C.white}" stroke="${ink}" stroke-width="4"/><circle cx="${cx}" cy="0" r="7.5" fill="${ink}"/><circle cx="${cx - 5}" cy="-6" r="2.6" fill="${C.white}"/></g>`;
      return `<g><ellipse cx="${cx}" cy="0" rx="15" ry="${f(16 * ey)}" fill="${C.white}" stroke="${ink}" stroke-width="4"/><circle cx="${cx + (st.lookX || 0)}" cy="${f((st.lookY || 0))}" r="8" fill="${ink}"/><circle cx="${cx - 4 + (st.lookX || 0)}" cy="${f(-5 + (st.lookY || 0))}" r="2.8" fill="${C.white}"/></g>`;
    };
    eyeHtml = eye(128) + eye(272);
    // brows for moods
    let brow = "";
    if (eyes === "sad") brow = `<path d="M 104 -14 Q 128 -30 152 -36" stroke="${ink}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M 296 -14 Q 272 -30 248 -36" stroke="${ink}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    if (eyes === "angry") brow = `<path d="M 102 -30 L 154 -16" stroke="${ink}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M 298 -30 L 246 -16" stroke="${ink}" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    if (eyes === "wide") brow = `<path d="M 106 -34 Q 128 -44 150 -36" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M 294 -34 Q 272 -44 250 -36" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    // mouth: m=0 closed smile line, m=1 open oval
    const mouth = m < 0.08
      ? (st.frown ? `<path d="M 158 112 Q 200 90 242 112" stroke="${ink}" stroke-width="7" fill="none" stroke-linecap="round"/>` : `<path d="M 160 100 Q 200 ${f(112 + (st.smile === undefined ? 0 : st.smile) * 8)} 240 100" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`)
      : `<g><ellipse cx="200" cy="${f(104 + 50 * m * 0.35)}" rx="${f(16 + 38 * m)}" ry="${f(4 + 46 * m)}" fill="#5a1f14" stroke="${ink}" stroke-width="6"/><ellipse cx="200" cy="${f(122 + 66 * m * 0.45)}" rx="${f((16 + 38 * m) * 0.62)}" ry="${f((4 + 46 * m) * 0.45)}" fill="${C.rose}"/></g>`;
    const tearHtml = tears > 0.01
      ? `<g opacity="${f(tears)}"><path d="M 112 26 q -12 20 0 30 q 12 -10 0 -30 z" fill="${C.turquoiseLight}" stroke="${C.lapis}" stroke-width="3"/><path d="M 288 26 q -12 20 0 30 q 12 -10 0 -30 z" fill="${C.turquoiseLight}" stroke="${C.lapis}" stroke-width="3"/></g>` : "";
    return `<g>
      <!-- shell dome with girih pattern -->
      <path d="M 76 340 C 76 196 330 196 330 340 Z" fill="url(#gShell)" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>
      <g opacity="0.55">${starTile(203, 255, 62, C.woodDark, 3)}${starTile(132, 305, 44, C.woodDark, 3)}${starTile(274, 305, 44, C.woodDark, 3)}</g>
      <path d="M 100 314 C 130 214 272 214 304 314" fill="none" stroke="${C.goldLight}" stroke-width="5" opacity="0.6" stroke-linecap="round"/>
      <!-- back flippers -->
      <path d="M 86 330 C 40 356 22 392 34 420 C 66 418 92 398 108 372 Z" fill="${C.leafDark}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M 320 330 C 366 356 384 392 372 420 C 340 418 314 398 298 372 Z" fill="${C.leafDark}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
      <!-- body front -->
      <ellipse cx="203" cy="322" rx="140" ry="86" fill="url(#gTurtle)" stroke="${ink}" stroke-width="7"/>
      <ellipse cx="203" cy="352" rx="86" ry="42" fill="${C.goldLight}" opacity="0.55"/>
      <!-- head -->
      <ellipse cx="200" cy="66" rx="112" ry="98" fill="url(#gTurtle)" stroke="${ink}" stroke-width="7"/>
      <path d="M 128 0 q 20 -26 44 -30 M 272 0 q -20 -26 -44 -30" stroke="${C.leafDark}" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"/>
      ${eyeHtml}${brow}${tearHtml}${mouth}
      <!-- front flippers -->
      <path d="M 70 300 C 22 310 6 352 22 384 C 52 380 74 356 86 322 Z" fill="${C.leaf}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M 336 300 C 384 310 400 352 384 384 C 354 380 332 356 320 322 Z" fill="${C.leaf}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
    </g>`;
  }

  // DUCK  (side view, facing +x). State: {wing: -1..1 (flap phase), mouth: 0..1, eyes:'open'|'happy'|'sad'|'closed', tint}
  function duck(state) {
    const st = state || {};
    const w = st.wing || 0; // -1 down .. 1 up
    const m = clamp(st.mouth || 0, 0, 1);
    const eyes = st.eyes || "open";
    const body = st.tint || "url(#gDuck)";
    const ink = C.ink;
    // wing as rotate around shoulder (5,6)
    const wingRot = lerp(18, -62, (w + 1) / 2);
    const wingFarRot = lerp(10, -50, (w + 1) / 2);
    const neckCol = st.tint === "url(#gDuckCream)" ? C.creamDark : "#e4dccb";
    const eye = eyes === "closed" ? `<path d="M 158 -78 q 10 8 20 0" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      : eyes === "happy" ? `<path d="M 156 -76 q 12 -14 24 0" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      : eyes === "sad" ? `<ellipse cx="168" cy="-72" rx="8" ry="11" fill="${ink}"/><circle cx="165" cy="-76" r="2.6" fill="${C.white}"/><path d="M 152 -96 L 184 -88" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`
      : `<ellipse cx="168" cy="-72" rx="9" ry="12" fill="${ink}"/><circle cx="165" cy="-77" r="3" fill="${C.white}"/>`;
    const billLower = m > 0.05 ? `<path d="M 190 -62 L ${f(292 + 10 * m)} ${f(-58 + 40 * m)} Q 262 ${f(-34 + 44 * m)} 196 -34 Z" fill="${C.ochre}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>` : "";
    const billUpper = m > 0.05 ? `<path d="M 190 -80 L ${f(300 + 8 * m)} ${f(-80 - 16 * m)} Q 262 -96 190 -94 Z" fill="${C.gold}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>`
      : `<path d="M 190 -80 L 300 -58 Q 310 -50 298 -44 L 188 -50 Z" fill="${C.gold}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/><path d="M 200 -60 L 286 -52" stroke="${C.goldDeep}" stroke-width="4" opacity="0.8"/>`;
    const drake = st.drake;
    return `<g>
      <!-- far wing -->
      <g transform="translate(-10 -10) rotate(${f(wingFarRot)})"><path d="M 0 0 C -70 -40 -120 -100 -130 -170 C -80 -150 -30 -100 40 -20 Z" fill="${C.creamDark}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/></g>
      <!-- feet -->
      <path d="M -10 62 L -14 96 L 22 100 L 4 86 L 26 82 L -12 62 Z" fill="${C.ochre}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>
      <!-- tail -->
      <path d="M -120 -10 C -160 -40 -196 -52 -214 -34 C -190 -26 -176 -6 -150 18 Z" fill="${drake ? C.terracotta : C.creamDark}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
      <!-- body -->
      <path d="M -150 20 C -120 74 40 80 96 34 C 126 6 122 -50 92 -74 C 40 -96 -100 -48 -150 20 Z" fill="${body}" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>
      ${drake ? `<path d="M -150 20 C -120 74 40 80 96 34 C 106 24 110 12 110 0 C 40 50 -90 54 -150 8 Z" fill="${C.terracotta}" opacity="0.75"/>` : ""}
      <!-- neck & head -->
      <path d="M 60 -50 C 60 -110 100 -140 150 -132 C 190 -126 204 -96 200 -64 C 198 -40 180 -30 150 -36 C 110 -44 100 -30 96 -10 Z" fill="${body}" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>
      ${eye}
      ${billLower}${billUpper}
      <!-- near wing -->
      <g transform="translate(-6 -6) rotate(${f(wingRot)})"><path d="M 0 0 C -80 -30 -150 -110 -160 -200 C -170 -214 -140 -212 -128 -196 C -84 -170 -50 -110 30 -30 Z" fill="${st.wingFill || C.white}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/><path d="M -20 -30 C -70 -70 -110 -130 -128 -180 M 4 -26 C -40 -60 -80 -110 -100 -150" stroke="${C.creamDark}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/></g>
    </g>`;
  }

  // stick carried below (curved branch)
  function stick(len, col) {
    const L = len || 560;
    const h = L / 2;
    return `<g><path d="M ${f(-h)} 0 Q 0 ${f(L * 0.07)} ${f(h)} 0" stroke="${C.ink}" stroke-width="${f(L * 0.062 + 10)}" fill="none" stroke-linecap="round"/><path d="M ${f(-h)} 0 Q 0 ${f(L * 0.07)} ${f(h)} 0" stroke="${col || C.wood}" stroke-width="${f(L * 0.062)}" fill="none" stroke-linecap="round"/><path d="M ${f(-h * 0.8)} ${f(L * 0.02)} Q 0 ${f(L * 0.06)} ${f(h * 0.8)} ${f(L * 0.02)}" stroke="${C.woodLight}" stroke-width="${f(L * 0.016)}" fill="none" stroke-linecap="round" opacity="0.8"/><path d="M ${f(h * 0.86)} ${f(-L * 0.01)} q ${f(L * 0.06)} ${f(-L * 0.05)} ${f(L * 0.09)} ${f(-L * 0.035)}" stroke="${C.ink}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M ${f(h * 0.86)} ${f(-L * 0.01)} q ${f(L * 0.06)} ${f(-L * 0.05)} ${f(L * 0.09)} ${f(-L * 0.035)}" stroke="${C.wood}" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
  }

  // small flying bird carrying stick end (compact side duck) — same duck() scaled
  // HUMAN villager (bust / full). State: {armsUp:0..1, mouth:0..1, point:0..1, laugh:0..1, headTilt, skin, robe, turban, eyes}
  function person(state) {
    const st = state || {};
    const au = clamp(st.armsUp || 0, 0, 1);
    const pt = clamp(st.point || 0, 0, 1);
    const m = clamp(st.mouth || 0, 0, 1);
    const laugh = clamp(st.laugh || 0, 0, 1);
    const skin = st.skin || C.skin;
    const robe = st.robe || C.terracotta;
    const turban = st.turban || C.cream;
    const ink = C.ink;
    const tilt = st.tilt || 0;
    const eyes = st.eyes || "open";
    const eye = eyes === "closed" ? `<path d="M -26 -6 q 10 9 20 0 M 6 -6 q 10 9 20 0" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      : `<ellipse cx="-16" cy="-5" rx="6" ry="8" fill="${ink}"/><ellipse cx="16" cy="-5" rx="6" ry="8" fill="${ink}"/><circle cx="-18" cy="-8" r="2" fill="#fff"/><circle cx="14" cy="-8" r="2" fill="#fff"/>`;
    const mouth = m > 0.05
      ? `<ellipse cx="0" cy="${f(26 + 4 * m)}" rx="${f(9 + 12 * m)}" ry="${f(3 + 17 * m)}" fill="#5a1f14" stroke="${ink}" stroke-width="4"/>`
      : `<path d="M -16 26 Q 0 ${f(34 + 12 * laugh)} 16 26" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    // arms as groups rotating from shoulders (-56,150) and (56,150)
    const armL = lerp(-8, -150, au) - pt * 0;  // screen-left arm raises up-left
    const armR = lerp(8, 150, au) + pt * 10;
    function arm(side, ang) {
      const s = side;
      return `<g transform="translate(${56 * s} 152) rotate(${f(ang * s)})"><path d="M 0 -14 L 0 96" stroke="${ink}" stroke-width="42" stroke-linecap="round"/><path d="M 0 -14 L 0 96" stroke="${robe}" stroke-width="31" stroke-linecap="round"/><circle cx="0" cy="108" r="19" fill="${skin}" stroke="${ink}" stroke-width="5"/>${pt > 0.2 && s > 0 ? `<path d="M 0 104 L 0 ${f(104 + 58 * pt)}" stroke="${ink}" stroke-width="15" stroke-linecap="round"/><path d="M 0 104 L 0 ${f(104 + 54 * pt)}" stroke="${skin}" stroke-width="8" stroke-linecap="round"/>` : ""}</g>`;
    }
    return `<g>
      <!-- robe -->
      <path d="M -92 300 C -88 210 -70 170 -48 150 L 48 150 C 70 170 88 210 92 300 Z" fill="${robe}" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M -14 152 L 0 204 L 14 152" stroke="${C.gold}" stroke-width="8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M -60 250 Q 0 270 60 250" stroke="${C.goldLight}" stroke-width="5" fill="none" opacity="0.7"/>
      ${arm(-1, armL)}${arm(1, armR)}
      <!-- head -->
      <g transform="rotate(${f(tilt)} 0 110)">
        <ellipse cx="0" cy="88" rx="46" ry="56" fill="${skin}" stroke="${ink}" stroke-width="7"/>
        <!-- beard -->
        <path d="M -44 92 C -46 140 -18 166 0 168 C 18 166 46 140 44 92 C 26 108 -26 108 -44 92 Z" fill="${st.beard || C.cream}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
        <g transform="translate(0 86)">
          <ellipse cx="0" cy="0" rx="40" ry="36" fill="${skin}"/>
          <path d="M -30 -22 Q 0 -30 30 -22" stroke="${st.beard || C.cream}" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.9"/>
          ${eye}${mouth}
          <path d="M -30 10 Q -36 34 -16 44 M 30 10 Q 36 34 16 44" stroke="${ink}" stroke-width="4" fill="none" opacity="0.35" stroke-linecap="round"/>
        </g>
        <!-- turban -->
        <path d="M -56 46 C -76 8 -50 -38 0 -42 C 50 -38 76 8 56 46 C 30 30 -30 30 -56 46 Z" fill="${turban}" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>
        <path d="M -40 20 C -24 2 24 2 40 20 M -30 -6 C -12 -22 12 -22 30 -6" stroke="${ink}" stroke-width="4" fill="none" opacity="0.45" stroke-linecap="round"/>
        <circle cx="0" cy="-40" r="9" fill="${C.gold}" stroke="${ink}" stroke-width="4"/>
      </g>
    </g>`;
  }

  // speech / shout bubble (miniature cloud shape) with optional text
  function bubble(x, y, s, fill, stroke, txt, txtCol, fontSize, noTail) {
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">
      <path d="M -110 0 C -150 0 -160 -60 -110 -74 C -110 -112 -40 -128 -10 -100 C 20 -130 96 -116 94 -72 C 150 -74 156 -6 110 4 C 86 30 30 22 0 22 C -40 26 -84 26 -110 0 Z" fill="${fill || C.cream}" stroke="${stroke || C.ink}" stroke-width="7" stroke-linejoin="round"/>
      ${noTail ? "" : `<circle cx="-118" cy="34" r="13" fill="${fill || C.cream}" stroke="${stroke || C.ink}" stroke-width="6"/><circle cx="-142" cy="58" r="8" fill="${fill || C.cream}" stroke="${stroke || C.ink}" stroke-width="5"/>`}
      ${txt ? `<text x="-4" y="-30" text-anchor="middle" font-family="Vazirmatn, sans-serif" font-weight="900" font-size="${fontSize || 56}" fill="${txtCol || C.ink}" direction="rtl">${txt}</text>` : ""}
    </g>`;
  }

  // exclamation mark / "!" shout mark
  function bang(x, y, s, rot, col) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0}) scale(${s})"><path d="M -18 -70 L 18 -70 L 8 14 L -8 14 Z" fill="${col || C.gold}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/><circle cx="0" cy="42" r="14" fill="${col || C.gold}" stroke="${C.ink}" stroke-width="7"/></g>`;
  }

  // laugh syllable element: "ها" styled (for laughing people)
  function haha(x, y, s, rot, txt, col, op) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0}) scale(${s})" opacity="${op === undefined ? 1 : op}"><text x="0" y="0" text-anchor="middle" font-family="Vazirmatn, sans-serif" font-weight="900" font-size="64" fill="${col || C.gold}" stroke="${C.ink}" stroke-width="12" stroke-linejoin="round" paint-order="stroke fill" direction="rtl">${txt || "ها"}</text></g>`;
  }

  // small beads (sweat / tears / sparkle)
  function drop(x, y, s, col, rot) {
    return `<path d="M 0 -22 C 14 -4 18 8 0 20 C -18 8 -14 -4 0 -22 Z" fill="${col || C.turquoiseLight}" stroke="${C.lapisDeep}" stroke-width="4" transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0}) scale(${s})"/>`;
  }
  function star4(x, y, s, col, op, rot) {
    return `<path d="M 0 -30 Q 5 -5 30 0 Q 5 5 0 30 Q -5 5 -30 0 Q -5 -5 0 -30 Z" fill="${col || C.goldLight}" opacity="${op === undefined ? 1 : op}" transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0}) scale(${s})"/>`;
  }
  // zipper (for the "mouth shut" rule)
  function zipper(len, closed) {
    const L = len, n = 12;
    let teeth = "";
    for (let i = 0; i < n; i++) {
      const y = -L / 2 + (i + 0.5) * (L / n);
      teeth += `<rect x="-12" y="${f(y - 5)}" width="24" height="10" rx="4" fill="${i % 2 ? C.gold : C.goldLight}" stroke="${C.ink}" stroke-width="3"/>`;
    }
    const open = 1 - clamp(closed === undefined ? 1 : closed, 0, 1);
    return `<g>
      <rect x="-22" y="${f(-L / 2)}" width="44" height="${L}" rx="14" fill="${C.turquoiseDeep}" stroke="${C.ink}" stroke-width="7"/>
      <g transform="translate(0 0) scale(1 ${f(1)})">${teeth}</g>
      <rect x="-30" y="${f(-L / 2 - 22)}" width="60" height="34" rx="10" fill="${C.gold}" stroke="${C.ink}" stroke-width="6"/>
      <rect x="-18" y="${f(-L / 2 - 34)}" width="36" height="16" rx="6" fill="none" stroke="${C.ink}" stroke-width="7"/>
      <g transform="translate(0 ${f(open * L * 0.28)})"><rect x="-34" y="${f(-L / 2 - 4)}" width="68" height="42" rx="12" fill="${C.gold}" stroke="${C.ink}" stroke-width="6"/><rect x="-22" y="${f(-L / 2 + 12)}" width="44" height="12" rx="6" fill="${C.woodDark}"/></g>
    </g>`;
  }

  // ---------- extra views & motifs ----------
  function spiral(cx, cy, r0, r1, turns) {
    let pts = [];
    const N = 36;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * turns * Math.PI * 2;
      const r = lerp(r0, r1, i / N);
      pts.push(f(cx + Math.cos(a) * r) + " " + f(cy + Math.sin(a) * r));
    }
    return "M " + pts.join(" L ");
  }

  // top-down turtle (for the aerial dry-pond shot)
  function turtleTop(x, y, s, rot) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot || 0)}) scale(${s})">
      <ellipse cx="-150" cy="-70" rx="70" ry="34" fill="${C.leafDark}" stroke="${C.ink}" stroke-width="7" transform="rotate(-28 -150 -70)"/>
      <ellipse cx="150" cy="-70" rx="70" ry="34" fill="${C.leafDark}" stroke="${C.ink}" stroke-width="7" transform="rotate(28 150 -70)"/>
      <ellipse cx="-140" cy="84" rx="56" ry="28" fill="${C.leafDark}" stroke="${C.ink}" stroke-width="7" transform="rotate(24 -140 84)"/>
      <ellipse cx="140" cy="84" rx="56" ry="28" fill="${C.leafDark}" stroke="${C.ink}" stroke-width="7" transform="rotate(-24 140 84)"/>
      <ellipse cx="0" cy="-182" rx="58" ry="56" fill="url(#gTurtle)" stroke="${C.ink}" stroke-width="7"/>
      <circle cx="-22" cy="-190" r="9" fill="${C.ink}"/><circle cx="22" cy="-190" r="9" fill="${C.ink}"/>
      <ellipse cx="0" cy="0" rx="128" ry="150" fill="url(#gShell)" stroke="${C.ink}" stroke-width="8"/>
      ${starTile(0, 0, 120, C.woodDark, 4, 0.75)}
      <ellipse cx="0" cy="0" rx="98" ry="118" fill="none" stroke="${C.goldLight}" stroke-width="5" opacity="0.65"/>
      <ellipse cx="0" cy="0" rx="40" ry="48" fill="none" stroke="${C.goldLight}" stroke-width="5" opacity="0.65"/>
    </g>`;
  }
  // top-down duck; flap -1..1 opens the wings sideways
  function duckTop(x, y, s, rot, flap, drake) {
    const o = 16 + 34 * (flap + 1) / 2;
    const col = drake ? C.creamDark : C.white;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot || 0)}) scale(${s})">
      <ellipse cx="${f(-o - 52)}" cy="0" rx="86" ry="34" fill="${col}" stroke="${C.ink}" stroke-width="7"/>
      <ellipse cx="${f(o + 52)}" cy="0" rx="86" ry="34" fill="${col}" stroke="${C.ink}" stroke-width="7"/>
      <ellipse cx="0" cy="0" rx="104" ry="54" fill="${drake ? C.cream : C.white}" stroke="${C.ink}" stroke-width="7"/>
      <ellipse cx="0" cy="6" rx="62" ry="30" fill="${C.creamDark}" stroke="${C.ink}" stroke-width="5"/>
      <circle cx="0" cy="-70" r="42" fill="${drake ? C.leafDark : C.white}" stroke="${C.ink}" stroke-width="7"/>
      <path d="M -18 -104 L 0 -138 L 18 -104 Z" fill="${C.gold}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="-15" cy="-74" r="6" fill="${C.ink}"/><circle cx="15" cy="-74" r="6" fill="${C.ink}"/>
    </g>`;
  }
  // simple distant flying bird with flapping wings
  function birdV(x, y, s, flap, col) {
    const wy = f(-14 * flap * s);
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})"><path d="M -34 0 Q -16 ${wy} 0 6 Q 16 ${wy} 34 0" stroke="${col || C.lapisDeep}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  // top-view house (roof seen from above) for the aerial village
  function houseTop(x, y, w, h, rot, roof, wall) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0})">
      <rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${w}" height="${h}" fill="${roof}" stroke="${C.ink}" stroke-width="7"/>
      <rect x="${f(-w / 2 + 14)}" y="${f(-h / 2 + 14)}" width="${w - 28}" height="${h - 28}" fill="none" stroke="${wall || C.cream}" stroke-width="5" opacity="0.6"/>
      <rect x="${f(-w / 2 + 28)}" y="${f(-26)}" width="56" height="52" fill="${wall || C.cream}" opacity="0.45"/>
    </g>`;
  }
  // front-view village house (Persian adobe style) with dome or flat roof, arched door
  function house(x, baseY, w, h, dome, wall, roofCol) {
    const w2 = w / 2;
    const wallC = wall || C.mud;
    const domeC = roofCol || C.turquoise;
    return `<g>
      <rect x="${f(x - w2)}" y="${f(baseY - h)}" width="${w}" height="${h}" fill="${wallC}" stroke="${C.ink}" stroke-width="6"/>
      <rect x="${f(x - w2 + 12)}" y="${f(baseY - h + 12)}" width="${w - 24}" height="${f(h * 0.12)}" fill="${C.cream}" opacity="0.25"/>
      ${dome ? `<path d="M ${f(x - w2 * 0.72)} ${f(baseY - h)} C ${f(x - w2 * 0.72)} ${f(baseY - h - w * 0.62)} ${f(x + w2 * 0.72)} ${f(baseY - h - w * 0.62)} ${f(x + w2 * 0.72)} ${f(baseY - h)} Z" fill="${domeC}" stroke="${C.ink}" stroke-width="6"/><path d="M ${f(x)} ${f(baseY - h - w * 0.47)} L ${f(x)} ${f(baseY - h - w * 0.6)}" stroke="${C.gold}" stroke-width="7" stroke-linecap="round"/><circle cx="${f(x)}" cy="${f(baseY - h - w * 0.63)}" r="10" fill="${C.gold}" stroke="${C.ink}" stroke-width="4"/>` : `<rect x="${f(x - w2 - 8)}" y="${f(baseY - h - 18)}" width="${w + 16}" height="22" rx="6" fill="${domeC}" stroke="${C.ink}" stroke-width="6"/>`}
      <path d="M ${f(x - w * 0.16)} ${f(baseY)} L ${f(x - w * 0.16)} ${f(baseY - h * 0.36)} Q ${f(x)} ${f(baseY - h * 0.36 - w * 0.22)} ${f(x + w * 0.16)} ${f(baseY - h * 0.36)} L ${f(x + w * 0.16)} ${f(baseY)} Z" fill="${C.woodDark}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="${f(x - w * 0.38)}" y="${f(baseY - h * 0.62)}" width="${f(w * 0.14)}" height="${f(w * 0.2)}" rx="4" fill="${C.gold}" opacity="0.85" stroke="${C.ink}" stroke-width="4"/>
      <rect x="${f(x + w * 0.24)}" y="${f(baseY - h * 0.62)}" width="${f(w * 0.14)}" height="${f(w * 0.2)}" rx="4" fill="${C.gold}" opacity="0.85" stroke="${C.ink}" stroke-width="4"/>
    </g>`;
  }
  // water ripple rings helper
  function ripples(cx, cy, rx, ry, n, t, col) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const ph = ((t * 0.55 + i / n) % 1);
      const k = 0.25 + 0.75 * ph;
      out += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx * k)}" ry="${f(ry * k)}" fill="none" stroke="${col || "#eafff8"}" stroke-width="${f(5 * (1 - ph) + 1)}" opacity="${f((1 - ph) * 0.55)}"/>`;
    }
    return out;
  }
  // sparks / glints on water
  function glints(cx, cy, rx, ry, t, n, seed, col) {
    const r = rng(seed || 11);
    let out = "";
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.85;
      const ph = r() * 6.28;
      const op = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4 + ph));
      out += `<ellipse cx="${f(cx + Math.cos(a) * rx * d)}" cy="${f(cy + Math.sin(a) * ry * d)}" rx="${f(16 + r() * 18)}" ry="4" fill="${col || "#f9f3d8"}" opacity="${f(op)}"/>`;
    }
    return out;
  }
  // wind streaks: drifting soft arcs
  function windStreaks(t, n, y0, y1, col, seed, speed, dir) {
    const r = rng(seed || 21);
    let out = "";
    const d = dir === undefined ? 1 : dir;
    for (let i = 0; i < n; i++) {
      const y = lerp(y0, y1, r());
      const len = 120 + r() * 180;
      const ph = r();
      const x = ((ph + t * (speed || 0.35) * (0.7 + r() * 0.6)) % 1.4 - 0.2) * W;
      const px = d > 0 ? x : W - x - len;
      out += `<path d="M ${f(px)} ${f(y)} q ${f(len / 2)} ${f(-14 - r() * 10)} ${f(len)} 0" stroke="${col || "#fff6dc"}" stroke-width="${f(4 + r() * 4)}" fill="none" stroke-linecap="round" opacity="0.5"/>`;
    }
    return out;
  }

  // dynamic wind streaks: evaluated each frame; streaks drift across the frame and wrap
  function windStreak(t, n, y0, y1, col, seed, speed, dir) {
    const r = rng(seed || 21);
    let out = "";
    const d = dir === undefined ? 1 : dir;
    for (let i = 0; i < n; i++) {
      const yb = lerp(y0, y1, r());
      const len = 130 + r() * 190;
      const sp = (speed || 0.5) * (0.7 + r() * 0.6);
      const ph = r();
      const k = (ph + t * sp) % 1.25;
      const x = (k - 0.12) * (1080 + len + 200) - len;
      const px = d > 0 ? x : 1080 - x - len;
      const wob = Math.sin(t * 2.1 + ph * 20) * 14;
      const op = 0.35 * Math.sin(clamp(k / 1.25, 0, 1) * Math.PI);
      out += `<path d="M ${f(px)} ${f(yb + wob)} q ${f(len / 2)} ${f(-16 - r() * 10)} ${f(len)} 0" stroke="${col || "#fff6dc"}" stroke-width="${f(4 + r() * 4)}" fill="none" stroke-linecap="round" opacity="${f(op)}"/>`;
    }
    return out;
  }

  // ---------- full-frame frames ----------
  // inner decorative border (tazhib-like): thin gold double frame with corner stars
  function frameBorder(inset, pad) {
    const a = inset === undefined ? 26 : inset;
    const p = pad === undefined ? 12 : pad;
    const W = 1080, H = 1920;
    const corners = [[a + p, a + p], [W - a - p, a + p], [a + p, H - a - p], [W - a - p, H - a - p]];
    return `<g fill="none" stroke="${C.gold}" opacity="0.9">
      <rect x="${a}" y="${a}" width="${W - 2 * a}" height="${H - 2 * a}" stroke-width="5"/>
      <rect x="${a + p}" y="${a + p}" width="${W - 2 * (a + p)}" height="${H - 2 * (a + p)}" stroke-width="2.5"/>
    </g>
    <g fill="${C.gold}" opacity="0.95">
      ${corners.map((c, i) => `<g transform="rotate(${i * 90} ${f(c[0])} ${f(c[1])})">${""}</g>`).join("")}
    </g>
    ${corners.map((c) => star8(c[0], c[1], 15, 6, C.gold, 0.95)).join("")}`;
  }

  // paper grain + vignette overlay (static defs-based; subtle sitting on top)
  function grainOverlay() {
    return `<g pointer-events="none">
      <rect x="0" y="0" width="1080" height="1920" fill="url(#rVignette)"/>
    </g>`;
  }

  const EXTRA_DEFS = [
    `<radialGradient id="rSunset" cx="0.45" cy="0.45" r="0.65"><stop offset="0" stop-color="#ffe08a"/><stop offset="0.6" stop-color="#f08a3c"/><stop offset="1" stop-color="#c2532f"/></radialGradient><radialGradient id="rShadow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#1a0f0a" stop-opacity="0.55"/><stop offset="1" stop-color="#1a0f0a" stop-opacity="0"/></radialGradient><radialGradient id="rGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6dc" stop-opacity="0.9"/><stop offset="1" stop-color="#e8ad35" stop-opacity="0"/></radialGradient><radialGradient id="rVig" cx="0.5" cy="0.5" r="0.78"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.42"/></radialGradient>`,
    `<radialGradient id="rHalo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6dc" stop-opacity="0.95"/><stop offset="0.45" stop-color="#f3c24e" stop-opacity="0.55"/><stop offset="1" stop-color="#e8ad35" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="rSun" cx="0.42" cy="0.4" r="0.62"><stop offset="0" stop-color="#fff7d1"/><stop offset="0.55" stop-color="#f6c04a"/><stop offset="1" stop-color="#e07c2a"/></radialGradient>`,
    `<radialGradient id="rAnger" cx="0.5" cy="0.7" r="0.7"><stop offset="0" stop-color="#e2572f" stop-opacity="0.55"/><stop offset="1" stop-color="#e2572f" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="rGlowBlue" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#5b8fe0" stop-opacity="0.55"/><stop offset="1" stop-color="#17337c" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="gNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081233"/><stop offset="0.55" stop-color="#102460"/><stop offset="1" stop-color="#1b3a86"/></linearGradient>`,
    `<linearGradient id="gHot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9a33f"/><stop offset="0.55" stop-color="#e88b3c"/><stop offset="1" stop-color="#c2532f"/></linearGradient>`,
    `<linearGradient id="gGreyBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22356e"/><stop offset="0.6" stop-color="#44548c"/><stop offset="1" stop-color="#b27a63"/></linearGradient>`,
    `<radialGradient id="rMoon" cx="0.4" cy="0.4" r="0.6"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#f1dc9a"/></radialGradient>`,
  ].join("");

  // placement helpers: (x,y) is the character's visual centre; rot in degrees
  function turtleAt(x, y, s, rot, st) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0}) scale(${s}) translate(-203 -199)">${turtle(st)}</g>`;
  }
  function duckAt(x, y, s, rot, st, flip) {
    const sx = flip ? -s : s;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot || 0}) scale(${sx} ${s}) translate(-40 0)">${duck(st)}</g>`;
  }
  function personAt(x, y, s, st) {
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s}) translate(0 -124)">${person(st)}</g>`;
  }
  function svg(body, extraDefs, opts) {
    const o = opts || {};
    const h = o.h || 1920;
    const vig = o.noVig ? "" : `<rect x="0" y="0" width="1080" height="${h}" fill="url(#rVig)" pointer-events="none"/>`;
    const border = o.border ? frameBorder(o.border, 12) : "";
    return `<svg viewBox="0 0 1080 ${h}" width="1080" height="${h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice"><defs>${defs()}${EXTRA_DEFS}${extraDefs || ""}</defs>${body}${border}${vig}</svg>`;
  }
  // Persian text helper for SVG
  function txt(x, y, str, size, fill, stroke, sw, extra) {
    return `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" direction="rtl" font-family="Vazirmatn, sans-serif" font-weight="900" font-size="${size}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw || 12}" stroke-linejoin="round" paint-order="stroke fill"` : ""}${extra || ""}>${str}</text>`;
  }
  // numeric circle badge
  function badge(x, y, r, label, s) {
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s === undefined ? 1 : s})"><circle cx="0" cy="0" r="${r}" fill="${C.gold}" stroke="${C.ink}" stroke-width="7"/><circle cx="0" cy="0" r="${r - 10}" fill="none" stroke="${C.goldLight}" stroke-width="4"/>${txt(0, r * 0.42, label, r * 1.25, C.ink)}</g>`;
  }
  // thin wood bar for close-ups (stick crossing the frame)
  function stickBar(y, x0, x1, thick, extra) {
    return `<g${extra || ""}><rect x="${f(x0)}" y="${f(y - thick / 2)}" width="${f(x1 - x0)}" height="${f(thick)}" rx="${f(thick / 2)}" fill="${C.ink}"/><rect x="${f(x0 + 4)}" y="${f(y - thick / 2 + 7)}" width="${f(x1 - x0 - 8)}" height="${f(thick - 14)}" rx="${f((thick - 14) / 2)}" fill="${C.wood}"/><rect x="${f(x0 + 20)}" y="${f(y - thick / 2 + 14)}" width="${f(x1 - x0 - 40)}" height="${f(thick * 0.16)}" rx="4" fill="${C.woodLight}" opacity="0.7"/></g>`;
  }

  const api = {
    rng, clamp, lerp, smooth, easeOut, easeIn, seg, f, C, defs, radial, star8, starTile, girihBand,
    cloud, curlCloud, hills, mountain, cypress, tree, reeds, lotus, lilyPad, farBirds,
    turtle, duck, stick, person, bubble, bang, haha, drop, star4, zipper, frameBorder, grainOverlay,
    spiral, turtleTop, duckTop, birdV, houseTop, house, ripples, glints, windStreaks, windStreak,
    defsFull: function () { return defs() + EXTRA_DEFS; },
    turtleAt, duckAt, personAt, svg, txt, badge, stickBar,
  };
  root.Art = api;
})(typeof window !== "undefined" ? window : globalThis);
