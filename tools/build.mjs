// Builds the HyperFrames project (index.html) from story.json + build/timing.json + build/chunks.json.
// node tools/build.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const story = read("story.json");
const timing = read("build/timing.json");
const chunks = read("build/chunks.json");
const FPS = story.meta.fps || 30;
const totalFrames = Math.ceil(timing.total * FPS - 1e-6);
const TOTAL = +(totalFrames / FPS).toFixed(4);
const snap = (t) => Math.round(t * FPS) / FPS;
const r4 = (t) => +t.toFixed(4);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const sent = timing.sentences;
const byId = Object.fromEntries(sent.map((s) => [s.id, s]));

// ---------- shots ----------
const shots = [];
shots.push({ id: "hook", art: "hook", start: 0, end: r4(snap(timing.lead)) });
for (let i = 0; i < story.sentences.length; i++) {
  const st = story.sentences[i];
  const tm = byId[st.id];
  const nextStart = i + 1 < sent.length ? sent[i + 1].start : TOTAL;
  const dur = tm.dur;
  st.shots.forEach((sh, k) => {
    const rawStart = tm.start + sh.from * dur;
    const rawEnd = k === st.shots.length - 1 ? nextStart : tm.start + sh.to * dur;
    shots.push({ id: `${st.id}_${k + 1}`, art: sh.art, sentence: st.id, start: r4(k === 0 ? snap(rawStart) : shots[shots.length - 1].end), end: r4(k === st.shots.length - 1 ? snap(rawEnd) : snap(rawEnd)) });
  });
}
shots[shots.length - 1].end = TOTAL;
for (const s of shots) s.dur = r4(s.end - s.start);
for (const s of shots) if (!(s.dur > 0)) throw new Error("bad shot duration " + JSON.stringify(s));

// ---------- captions ----------
const caps = [];
for (let i = 0; i < chunks.length; i++) {
  const c = chunks[i];
  const next = i + 1 < chunks.length ? chunks[i + 1] : null;
  c.chunks.forEach((ch, k) => {
    const rawStart = ch.absStart;
    const rawEnd = k < c.chunks.length - 1 ? c.chunks[k + 1].absStart : (next ? next.chunks[0].absStart : TOTAL);
    caps.push({ id: `cap_${String(caps.length + 1).padStart(2, "0")}`, text: ch.text, start: r4(snap(rawStart)), end: r4(snap(rawEnd)) });
  });
}
for (let i = 0; i < caps.length; i++) {
  if (i > 0) caps[i].start = caps[i - 1].end;
  caps[i].dur = r4(caps[i].end - caps[i].start);
}
if (caps[caps.length - 1].end > TOTAL) caps[caps.length - 1].end = TOTAL;

// ---------- palette vars ----------
const pal = story.palette || {};
const palVars = Object.entries(pal).map(([k, v]) => `--c-${k}:${v};`).join("");

// ---------- captions + hook html ----------
const capHtml = caps.map((c) => `      <div id="${c.id}" class="clip caption" data-start="${c.start}" data-duration="${c.dur}" data-track-index="3" data-track-kind="captions"><span>${esc(c.text)}</span></div>`).join("\n");
const hook = story.hook;
const hookLines = (hook.lines || [hook.text]).map((l, i) => `<span class="hk-line hk-l${i}">${esc(l)}</span>`).join("");
const shotHtml = shots.map((s, i) => `      <div id="sh-${s.id}" class="clip shot" data-start="${s.start}" data-duration="${s.dur}" data-track-index="1" data-track-kind="graphics"><div class="stage" data-art="${s.art}" data-t="${s.dur}"></div></div>`).join("\n");
const galley = story.meta.series;

let html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <title>${esc(story.meta.title)}</title>
    <script src="assets/js/gsap.min.js"></script>
/*__LIBS__*/
    <style>
      @font-face { font-family: "Vazirmatn"; src: url("assets/fonts/Vazirmatn-Regular.woff2") format("woff2"); font-weight: 400; font-display: block; }
      @font-face { font-family: "Vazirmatn"; src: url("assets/fonts/Vazirmatn-Medium.woff2") format("woff2"); font-weight: 500; font-display: block; }
      @font-face { font-family: "Vazirmatn"; src: url("assets/fonts/Vazirmatn-Bold.woff2") format("woff2"); font-weight: 700; font-display: block; }
      @font-face { font-family: "Vazirmatn"; src: url("assets/fonts/Vazirmatn-Black.woff2") format("woff2"); font-weight: 900; font-display: block; }
      :root { ${palVars} --cap-fill:${story.captions.fill}; --cap-stroke:${story.captions.stroke}; --cap-size:${story.captions.fontSize}px; --cap-maxw:${story.captions.maxWidth}px; --cap-bottom:${story.captions.bottom}px; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #0c1c4d; font-family: "Vazirmatn", sans-serif; }
      #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: #0c1c4d; }
      #root > .shot { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; overflow: hidden; }
      .stage { position: absolute; inset: 0; overflow: hidden; }
      .cam { position: absolute; left: 50%; top: 50%; width: 1080px; height: 1920px; transform-origin: 50% 50%; will-change: transform; }
      .cam > svg { position: absolute; left: 0; top: 0; display: block; }
      .cam .tall { position: absolute; left: 0; top: 0; width: 1080px; height: 2700px; }
      .cam .tall > svg { position: absolute; left: 0; top: 0; display: block; }
      .spin { transform-box: view-box; }
      .scrim { position: absolute; left: 0; right: 0; bottom: 0; height: 620px; background: linear-gradient(to top, rgba(8,12,32,.62), rgba(8,12,32,0)); pointer-events: none; z-index: 22; }
      #cap-layer .caption { position: absolute; left: 60px; width: 960px; bottom: var(--cap-bottom); text-align: center; font-weight: 900; font-size: var(--cap-size); line-height: 1.55; color: var(--cap-fill); z-index: 30; pointer-events: none; }
      #cap-layer .caption span { -webkit-text-stroke: 13px var(--cap-stroke); paint-order: stroke fill; stroke-linejoin: round; text-shadow: 0 6px 16px rgba(0,0,0,.55); }
      #hook-title { position: absolute; left: 70px; width: 940px; top: 392px; text-align: center; z-index: 40; pointer-events: none; }
      #hook-kicker { display: inline-block; font-weight: 700; font-size: 40px; color: #0c1c4d; background: linear-gradient(#f9db84, #e8ad35); padding: 4px 36px 10px; border-radius: 44px; border: 5px solid #0c1c4d; box-shadow: 0 6px 0 rgba(0,0,0,.35); margin-bottom: 22px; }
      .hk-line { display: block; font-weight: 900; -webkit-text-stroke: 18px #0c1c4d; paint-order: stroke fill; stroke-linejoin: round; text-shadow: 0 10px 0 rgba(6,10,30,.55); }
      .hk-l0 { font-size: 112px; color: #fff6dc; line-height: 1.3; }
      .hk-l1 { font-size: 112px; color: #fff6dc; line-height: 1.3; }
      .hk-l2 { font-size: 96px; color: #f9db84; line-height: 1.42; }
      #hook-orn { position: absolute; left: 310px; width: 460px; top: 1010px; height: 26px; z-index: 31; transform-origin: 50% 50%; }
      #hook-orn .bar { position: absolute; left: 0; top: 10px; width: 460px; height: 7px; border-radius: 4px; background: linear-gradient(90deg, rgba(232,173,53,0), #f9db84 22%, #e8ad35 50%, #f9db84 78%, rgba(232,173,53,0)); }
      #hook-orn .gem { position: absolute; left: 211px; top: 0; width: 38px; height: 38px; background: #e8ad35; transform: rotate(45deg); border: 5px solid #0c1c4d; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="${FPS}">
${shotHtml}
      <div id="hook-title" class="clip" data-start="${hook.from}" data-duration="${r4(hook.to - hook.from)}" data-track-index="2">
        <span id="hook-kicker">${esc(galley)}</span>
        ${(hook.lines || [hook.text]).map((l, i) => `<span class="hk-line hk-l${i}">${esc(l)}</span>`).join("\n        ")}
      </div>
      <div id="cap-layer">
${capHtml}
      </div>
      <audio id="voice" class="clip" src="assets/audio/voice.wav" data-start="0" data-duration="${TOTAL}" data-track-index="4" data-volume="1"></audio>
      <audio id="music" class="clip" src="assets/audio/music.wav" data-start="0" data-duration="${TOTAL}" data-track-index="5" data-volume="0.30"></audio>
      <audio id="sfx" class="clip" src="assets/audio/sfx.wav" data-start="0" data-duration="${TOTAL}" data-track-index="6" data-volume="0.62"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      (function () {
        var tl = gsap.timeline({ paused: true });
        var caps = ${JSON.stringify(caps.map((c) => ({ id: c.id, s: c.start, e: c.end })))};
        caps.forEach(function (c) {
          tl.fromTo("#" + c.id, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: "power2.out" }, c.s);
          tl.to("#" + c.id, { opacity: 0, duration: 0.08, ease: "power2.in" }, Math.max(c.s, c.e - 0.08));
        });
        // hook ornament grows + gem pops within the 2 s hook window
        window.__timelines["main"] = tl;

        var stages = Array.prototype.slice.call(document.querySelectorAll(".stage"));
        function renderAt(t) {
          for (var i = 0; i < stages.length; i++) {
            var host = stages[i], clip = host.parentNode;
            var s = parseFloat(clip.getAttribute("data-start")), d = parseFloat(clip.getAttribute("data-duration"));
            if (t >= s - 1e-4 && t < s + d - 1e-4) {
              var local = Math.max(0, t - s);
              host.innerHTML = window.SHOTS[host.getAttribute("data-art")](local, parseFloat(host.getAttribute("data-t")));
              host.removeAttribute("data-dirty");
            } else if (host.firstChild) {
              host.innerHTML = "";
            }
          }
        }
        window.addEventListener("hf-seek", function (e) { renderAt(e.detail.time); });
        renderAt(0);
      })();
    </script>
  </body>
</html>
`;

const libs = ["tools/artlib.js", "tools/shots.js", "tools/shots2.js"].map((f) => "    <script>\n" + readFileSync(f, "utf8").replace(/<\/script>/g, "<\\/script>") + "\n    </script>").join("\n");
html = html.replace("/*__LIBS__*/", libs);
writeFileSync("index.html", html);

// ---------- report ----------
const report = { total: TOTAL, frames: totalFrames, shots: shots.map((s) => ({ id: s.id, art: s.art, start: s.start, end: s.end, dur: s.dur })), captions: caps.length, hook: hook };
writeFileSync("build/build-report.json", JSON.stringify(report, null, 1));
console.log(JSON.stringify({ ok: true, total: TOTAL, frames: totalFrames, shots: shots.length, captions: caps.length, maxShot: Math.max(...shots.map((s) => s.dur)) }));
for (const s of shots) console.log(`${String(s.start).padStart(7)} → ${String(s.end).padStart(7)}  (${s.dur.toFixed(2)}s)  ${s.art}`);
