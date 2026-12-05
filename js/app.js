// eMAPT Line: router, progress store, network map, stations and the 6 challenge engines.
(() => {
  "use strict";

  const M = window.METRO;
  const Q = {};
  (window.QUESTIONS || []).forEach((q) => (Q[q.id] = q));

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const view = $("#view");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const shuffledIdx = (n) => {
    const base = [...Array(n).keys()];
    let s = shuffle(base);
    while (n > 1 && s.every((v, i) => v === i)) s = shuffle(base);
    return s;
  };

  // ───────────── Geometry: lines, stations and the route the train follows ─────────────
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const polyLen = (pts) => pts.slice(1).reduce((L, p, i) => L + dist(pts[i], p), 0);
  function pointOn(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], s = dist(a, b);
      if (d <= s || i === pts.length - 1) {
        const t = s ? Math.max(0, Math.min(d / s, 1)) : 0;
        return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      }
      d -= s;
    }
    return { x: pts[0][0], y: pts[0][1], ang: 0 };
  }

  const ROUTE = [];
  const ORDER = [];
  let off = 0;
  // Platform 0 is the first stop. It sits on a pseudo-line that is not drawn as a track.
  const P0 = M.start;
  const START = { key: "start", code: "P0", n: 0, name: "Start here", color: "#1c1b19", ink: "#fff", weight: 0, stations: [P0], playable: true };
  Object.assign(P0, { line: START, i: 0, idx: 0, at: 0, pos: { x: P0.pt[0], y: P0.pt[1], ang: 0 }, playable: true });
  ORDER.push(P0);
  M.lines.forEach((line) => {
    line.len = polyLen(line.pts);
    line.off = off;
    line.pts.forEach((p, i) => { if (i || !ROUTE.length) ROUTE.push(p); });
    const k = line.stations.length;
    line.stations.forEach((st, i) => {
      st.line = line;
      st.i = i;
      st.idx = ORDER.length;
      st.at = off + (line.len * (i + 1)) / k;
      st.pos = pointOn(line.pts, (line.len * (i + 1)) / k);
      st.playable = !!(st.brief && st.tasks) || !!line.src;
      ORDER.push(st);
    });
    line.playable = line.stations.some((s) => s.playable);
    off += line.len;
  });
  // Branches (iOS spur, Night line, Lab Depot) hang off a station and are not on the train's route.
  const BRANCHES = M.branches || [];
  {
    const byId = Object.fromEntries(ORDER.map((s) => [s.id, s]));
    BRANCHES.forEach((line) => {
      line.branch = true;
      line.len = polyLen(line.pts);
      line.parent = byId[line.from];
      const k = line.stations.length;
      line.stations.forEach((st, i) => {
        Object.assign(st, { line, i, idx: ORDER.length, opt: true, at: line.parent ? line.parent.at : 0 });
        st.pos = pointOn(line.pts, (line.len * (i + 1)) / k);
        st.playable = !!(st.brief && st.tasks) || !!line.src;
        ORDER.push(st);
      });
      line.playable = line.stations.some((s) => s.playable);
    });
  }
  const BYID = Object.fromEntries(ORDER.map((s) => [s.id, s]));
  const ALL_LINES = [...M.lines, ...BRANCHES];
  const lineByKey = (k) => ALL_LINES.find((l) => l.key === k);
  // Display order of rows: Platform 0, Lab Depot, L1–L3, iOS spur, L4–L8, Night line.
  const ROWS = [...BRANCHES.filter((b) => b.parent === P0), ...M.lines.flatMap((L) => [L, ...BRANCHES.filter((b) => b.parent && b.parent.line === L && b.parent !== P0 && !b.parent.central)]),
    ...BRANCHES.filter((b) => b.parent && b.parent.central)];

  // ───────────── Lazy content: js/lines/<src>.js calls METRO_FILL when it loads ─────────────
  const loaded = {};
  window.METRO_FILL = ({ stations = {}, questions = [], extra = {} } = {}) => {
    questions.forEach((q) => (Q[q.id] = q));
    Object.entries(stations).forEach(([id, c]) => {
      const st = BYID[id];
      if (!st) return;
      const { more, ...rest } = c;
      Object.assign(st, rest);
      if (more && st.tasks && !st.tasks.includes(more[0])) st.tasks = st.tasks.concat(more); // extra tasks for an existing station
    });
    Object.entries(extra).forEach(([k, v]) => (EXTRA[k] = v && typeof v === "object" && !Array.isArray(v) ? Object.assign(EXTRA[k] || {}, v) : v));
  };
  const EXTRA = {};
  function need(src) {
    if (!src) return Promise.resolve();
    return (loaded[src] = loaded[src] || new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = `js/lines/${src}.js`;
      s.onload = res;
      s.onerror = () => { delete loaded[src]; s.remove(); rej(new Error(src)); };
      document.head.appendChild(s);
    }));
  }

  // ───────────── Progress (browser only) ─────────────
  const KEY = "emapt-line-v1";
  const fresh = () => ({ v: 2, cleared: {}, seen: -1 });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      const obj = (o) => o && typeof o === "object" && !Array.isArray(o);
      if (obj(s) && obj(s.cleared)) {
        if (!s.v && s.seen >= 0) s.seen++; // v1 had no Platform 0, so indexes move by one
        // A damaged or hand-edited save must never break the site: keep only the parts that make sense.
        Object.keys(s.cleared).forEach((k) => { const v = s.cleared[k]; if (!obj(v) || typeof v.miss !== "number") delete s.cleared[k];
          else if (v.q !== undefined && !(Array.isArray(v.q) && v.q.length === 2 && v.q.every((n) => Number.isInteger(n) && n >= 0))) delete v.q; });
        const okH = (h) => obj(h) && [h.pct, h.right, h.n, h.at].every(Number.isFinite);
        s.mock = obj(s.mock) && Array.isArray(s.mock.history) ? { ...s.mock, history: s.mock.history.filter(okH).map((h) => ({ ...h, cat: obj(h.cat) ? h.cat : {}, d: obj(h.d) ? h.d : {} })) } : undefined;
        if (!obj(s.mockRun) || !Array.isArray(s.mockRun.ids)) s.mockRun = null;
        else ["ord", "ans", "pin"].forEach((k) => { if (!obj(s.mockRun[k])) s.mockRun[k] = {}; });
        if (!obj(s.mock)) delete s.mock;
        return Object.assign(fresh(), s, { v: 2 });
      }
    } catch (e) { /* storage blocked or empty */ }
    return fresh();
  }
  let S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }
  const isCleared = (st) => !!S.cleared[st.id];
  // The train only waits at the original (core) stations. Optional stops never block it.
  const isCore = (st) => !st.opt;
  function trainIdx() {
    let t = -1;
    for (const st of ORDER) {
      if (!isCore(st)) continue;
      if (isCleared(st)) t = st.idx;
      else if (st === P0 && isCleared(ORDER[1])) continue; // saves from before Platform 0 existed
      else break;
    }
    return t;
  }
  const nextStation = () => ORDER.slice(trainIdx() + 1).find(isCore) || null;
  // An optional stop opens once the core station before it is cleared (a branch: its parent station).
  function anchorOf(st) {
    if (!st.opt) return null;
    if (st.line.branch) return st.line.always ? null : st.line.parent;
    for (let i = st.idx - 1; i >= 0; i--) if (isCore(ORDER[i])) return ORDER[i];
    return null;
  }
  const isOpen = (st) => st.playable && (isCleared(st) || st === P0 || !!st.central || !!st.line.always ||
    (st.opt ? isCleared(anchorOf(st)) : st === nextStation()));
  const prevOf = (st) => anchorOf(st) || ORDER.slice(0, st.idx).reverse().find(isCore) || P0;
  const statusOf = (st) => (isCleared(st) ? "cleared" : !st.playable ? "soon" : isOpen(st) ? (st.opt || st.central ? "open" : "next") : "locked");
  const goable = (s8) => s8 === "cleared" || s8 === "next" || s8 === "open";
  // Best first-try score on a station's questions: rec.q = [right, asked].
  const pct = (a) => (a && a[1] ? a[0] / a[1] : null);
  const clearedCount = () => ORDER.filter(isCleared).length;
  const lateMin = (rec) => rec.miss * 2;
  const resultText = (rec) => (rec.miss ? `Late +${lateMin(rec)} min` : "On time");

  function hud() {
    $("#hud").innerHTML = `<b>${clearedCount()}</b><span>/ ${ORDER.length}</span><span class="w">stations</span>`;
  }

  // ───────────── Small shared pieces ─────────────
  const badge = (L, cls = "") => `<span class="lbadge ${cls}" style="--c:${L.color};--ci:${L.ink}">${L.code || "L" + L.n}</span>`;

  let stampN = 0;
  function stampSVG(st, rec, cls = "") {
    const L = st.line, id = "arc" + ++stampN;
    const words = st.name.toUpperCase().split(" ");
    const lines = words.length > 2 ? [words.slice(0, -1).join(" "), words[words.length - 1]] : words;
    const longest = Math.max(...lines.map((l) => l.length));
    const fs = Math.min(18, 118 / (longest * 0.62));
    const y0 = lines.length === 1 ? 104 : 95;
    const rot = ([...st.id].reduce((h, c) => h + c.charCodeAt(0), 0) % 15) - 7;
    const date = new Date(rec.t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
    return `<svg class="stamp ${cls}" viewBox="0 0 200 200" style="--c:${L.color}" role="img" aria-label="Stamp: ${esc(st.name)}, ${resultText(rec)}">
  <g transform="rotate(${rot} 100 100)" filter="url(#ink)" fill="${L.color}" stroke="${L.color}">
    <circle cx="100" cy="100" r="92" fill="none" stroke-width="6"/>
    <circle cx="100" cy="100" r="81" fill="none" stroke-width="2"/>
    <path id="${id}t" d="M34,100 A66,66 0 0,1 166,100" fill="none" stroke="none"/>
    <path id="${id}b" d="M24,100 A76,76 0 0,0 176,100" fill="none" stroke="none"/>
    <text class="st-arc" stroke="none"><textPath href="#${id}t" startOffset="50%" text-anchor="middle">EMAPT LINE</textPath></text>
    <text class="st-arc" stroke="none"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${L.code || "L" + L.n} · ${esc(L.name.toUpperCase())}</textPath></text>
    <text class="st-date" x="100" y="70" text-anchor="middle" stroke="none">${date}</text>
    ${lines.map((l, i) => `<text class="st-name" x="100" y="${y0 + i * (fs + 2)}" font-size="${fs.toFixed(1)}" text-anchor="middle" stroke="none">${esc(l)}</text>`).join("")}
    <line x1="58" y1="121" x2="142" y2="121" stroke-width="2"/>
    <text class="st-res" x="100" y="138" text-anchor="middle" stroke="none">${rec.miss ? `LATE +${lateMin(rec)} MIN` : "ON TIME"}</text>
  </g></svg>`;
  }

  const DIAGRAMS = {
    sandbox: `<svg class="diag" viewBox="0 0 560 220" role="img" aria-label="Two apps, each with its own Linux user and folder, separated by a wall. They can only talk through exported components.">
  <defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" class="hl"/></pattern>
  <marker id="arw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="mk"/></marker></defs>
  <path d="M120,62 C190,24 370,24 440,62" class="flow acc" marker-end="url(#arw)"/>
  <text x="280" y="18" class="dt s">IPC through exported components: allowed</text>
  <rect x="10" y="62" width="200" height="124" rx="10" class="box"/>
  <text x="110" y="90" class="dt b">App A</text><text x="110" y="110" class="dt s mono">user u0_a61</text>
  <rect x="26" y="126" width="168" height="40" rx="6" class="box2"/><text x="110" y="151" class="dt s mono">/data/data/com.a/</text>
  <rect x="350" y="62" width="200" height="124" rx="10" class="box"/>
  <text x="450" y="90" class="dt b">App B</text><text x="450" y="110" class="dt s mono">user u0_a62</text>
  <rect x="366" y="126" width="168" height="40" rx="6" class="box2"/><text x="450" y="151" class="dt s mono">/data/data/com.b/</text>
  <rect x="262" y="56" width="36" height="136" fill="url(#hatch)" class="wall"/>
  <path d="M196,146 L252,146" class="flow" marker-end="url(#arw)"/>
  <path d="M216,139 l14,14 m0,-14 l-14,14" class="cross"/>
  <text x="280" y="212" class="dt s">Linux file permissions + SELinux: direct reads blocked</text>
</svg>`,
    components: `<svg class="diag" viewBox="0 0 560 230" role="img" aria-label="Another app or adb sends Intents to the four exported components of the target app.">
  <defs><marker id="arw2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="mk"/></marker></defs>
  <rect x="10" y="80" width="140" height="70" rx="10" class="box2"/>
  <text x="80" y="110" class="dt b">Other app</text><text x="80" y="130" class="dt s">or you, with adb</text>
  <rect x="250" y="10" width="300" height="210" rx="12" class="box"/>
  <text x="400" y="34" class="dt s">Target app (exported components)</text>
  ${["Activity · a screen", "Service · background", "Receiver · events", "Provider · content://"].map((t, i) =>
    `<rect x="290" y="${48 + i * 42}" width="220" height="32" rx="6" class="box2"/><text x="400" y="${69 + i * 42}" class="dt s">${t}</text>
     <path d="M150,115 C200,115 230,${64 + i * 42} 286,${64 + i * 42}" class="flow acc" marker-end="url(#arw2)"/>`).join("")}
  <text x="200" y="100" class="dt s b2">Intent</text>
</svg>`,
    trust: `<svg class="diag" viewBox="0 0 560 210" role="img" aria-label="The phone is controlled by the attacker; the server is controlled by you. The trust boundary is between them.">
  <defs><marker id="arw3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="mk"/></marker></defs>
  <rect x="10" y="20" width="220" height="170" rx="12" class="box2"/>
  <text x="120" y="46" class="dt b">Phone</text><text x="120" y="66" class="dt s">the attacker controls this</text>
  ${["jadx reads the code", "apktool changes it", "Frida hooks it live"].map((t, i) => `<text x="120" y="${100 + i * 26}" class="dt s mono">${t}</text>`).join("")}
  <line x1="280" y1="8" x2="280" y2="202" class="boundary acc"/>
  <text x="280" y="206" class="dt s b2" dy="-2">trust boundary</text>
  <rect x="330" y="20" width="220" height="170" rx="12" class="box"/>
  <text x="440" y="46" class="dt b">Server</text><text x="440" y="66" class="dt s">you control this</text>
  ${["Who is this user?", "May they do this?", "Is the input valid?"].map((t, i) => `<text x="440" y="${100 + i * 26}" class="dt s">${t}</text>`).join("")}
  <path d="M232,170 L326,170" class="flow" marker-end="url(#arw3)"/>
  <text x="280" y="160" class="dt s">requests can be forged</text>
</svg>`,
  };
  // Diagrams built from the line data, so they stay in sync with the map.
  DIAGRAMS.exam = `<div class="exambar" role="img" aria-label="Exam weight of each domain">${M.lines.map((L) =>
    `<span style="flex:${L.weight};background:${L.color};color:${L.ink}" title="${esc(L.name)}: ${L.weight}%">${L.weight}%</span>`).join("")}</div>
<ul class="examkey">${M.lines.map((L) => `<li>${badge(L)} ${esc(L.name)} <b>${L.weight}%</b></li>`).join("")}</ul>`;
  DIAGRAMS.flow = `<ol class="flow">${[
    ["Recon", "What is this app?", "adb, aapt"], ["Static", "Read the code", "jadx, apktool"], ["Dynamic", "Run it and hook it", "Frida, objection"],
    ["API", "Attack the server", "Burp Suite"], ["Report", "Prove and explain", "CVSS, MASVS"],
  ].map(([h, d, t]) => `<li><b>${h}</b><span>${d}</span><small>${t}</small></li>`).join("")}</ol>`;
  const GL = window.GLOSSARY || {};
  const glossList = () => `<dl class="gloss-list">${Object.entries(GL).filter(([k]) => k !== "gloss")
    .map(([, [t, d]]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join("")}</dl>`;
  // [[word]] or [[shown|key]] → a tappable glossary term. {{diagram:x}} and {{glossary}} → generated blocks.
  const rich = (html) => String(html || "")
    .replace(/\{\{diagram:(\w+)\}\}/g, (_, n) => `<figure class="diagwrap">${DIAGRAMS[n] || ""}</figure>`)
    .replace("{{glossary}}", glossList)
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, shown, key) => {
      const k = (key || shown).toLowerCase();
      return GL[k] ? `<button type="button" class="gl" data-k="${k}" aria-expanded="false">${shown}</button>` : shown;
    });

  // ───────────── Network map ─────────────
  // Station labels: try each side of the track and keep the first spot that hits no other label,
  // station, line badge or the key. Computed once, because the map never changes shape.
  const CENTER = [600, 380];
  const LABELS = (() => {
    const boxes = [[680, 545, 1060, 625]];
    const lgH = BRANCHES.length ? 26 : 0;
    boxes[0][3] += lgH;
    ALL_LINES.forEach((L) => boxes.push([L.badge[0] - 24, L.badge[1] - 16, L.badge[0] + 24, L.badge[1] + 16]));
    ORDER.forEach((s) => boxes.push([s.pos.x - 12, s.pos.y - 12, s.pos.x + 12, s.pos.y + 12]));
    const p0 = M.start.pt;
    boxes.push([p0[0] - 30, p0[1] - 18, p0[0] + 30, p0[1] + 18]);
    const routeLen = polyLen(ROUTE);
    for (let d = 0; d <= routeLen; d += 8) {
      const p = pointOn(ROUTE, d);
      boxes.push([p.x - 6, p.y - 6, p.x + 6, p.y + 6]);
    }
    BRANCHES.forEach((L) => { for (let d = 0; d <= L.len; d += 8) { const p = pointOn(L.pts, d); boxes.push([p.x - 5, p.y - 5, p.x + 5, p.y + 5]); } });
    const hits = (b, self) => b[0] < 4 || b[2] > 1196 || b[1] < 4 || b[3] > 756 ||
      boxes.some((o, k) => k !== self && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const out = {}, x0p = P0.pos.x;
    const prio = (st) => (st.opt ? (st.line.branch ? 1 : 2) : 0);
    [...ORDER].sort((a, b) => prio(a) - prio(b) || a.idx - b.idx).forEach((st) => {
      if (st === P0) { out[st.id] = { x: st.pos.x, y: st.pos.y - 48, a: "middle" }; boxes.push([x0p - 44, st.pos.y - 58, x0p + 44, st.pos.y - 22]); return; }
      const { x, y } = st.pos, w = st.name.length * (st.junction || st.central ? 7.8 : st.opt ? 6.3 : 7.1), h = st.opt ? 14 : 16;
      const self = boxes.findIndex((o) => o[0] === x - 12 && o[1] === y - 12);
      const dx = Math.cos(st.pos.ang), dy = Math.sin(st.pos.ang);
      let n = Math.abs(dy) < 0.2 ? [0, st.idx % 2 ? 1 : -1] : [-dy, dx];
      if (Math.abs(dy) >= 0.2 && n[0] * (CENTER[0] - x) + n[1] * (CENTER[1] - y) < 0) n = [-n[0], -n[1]];
      const d = 0.75, cands = st.central ? [[0, 1], [0, -1]] : [n, [-n[0], -n[1]], [0, -1], [0, 1], [1, 0], [-1, 0],
        ...(st.opt ? [[d, d], [-d, d], [d, -d], [-d, -d], [n[0] * 1.6, n[1] * 1.6], [-n[0] * 1.6, -n[1] * 1.6]] : [])];
      const r = st.central ? 42 : st.junction ? 26 : st.opt ? 17 : 22;
      const place = ([nx, ny]) => {
        const a = nx > 0.3 ? "start" : nx < -0.3 ? "end" : "middle";
        const lx = x + nx * r, ly = y + ny * r;
        const x0 = a === "start" ? lx : a === "end" ? lx - w : lx - w / 2;
        return { x: lx, y: ly, a, box: [x0 - 2, ly - h / 2, x0 + w + 2, ly + h / 2] };
      };
      const pick = cands.map(place).find((c) => !hits(c.box, self)) || (st.opt ? null : place(cands[0]));
      if (!pick) return; // an optional stop with no free spot keeps its name in the tooltip only
      boxes.push(pick.box);
      out[st.id] = pick;
    });
    return out;
  })();
  const labelFor = (st) => LABELS[st.id];

  function mapSVG() {
    const t = trainIdx();
    let s = `<svg class="map" viewBox="0 0 1200 760" role="img" aria-labelledby="map-t map-d">
<title id="map-t">eMAPT Line network map</title><desc id="map-d">Eight lines, one for each exam domain, from Platform 0 to eMAPT Central. ${clearedCount()} of ${ORDER.length} stations cleared.</desc>`;
    // legend
    s += `<g class="legend" transform="translate(690 560)">
  <text class="lg-h" x="0" y="0">KEY</text>
  <circle cx="10" cy="24" r="7" class="lg-st"/><text x="28" y="28">Station</text>
  <circle cx="10" cy="50" r="10" class="lg-jn"/><text x="28" y="54">Interchange</text>
  ${ALL_LINES.some((L) => !L.playable) ? `<line x1="150" y1="24" x2="200" y2="24" class="lg-soon"/><text x="210" y="28">Opens in Step 2</text>` : ""}
  <g transform="translate(174 50)">${trainShape()}</g><text x="210" y="54">You are here</text>
  ${BRANCHES.length ? `<circle cx="10" cy="76" r="5.5" class="lg-opt"/><text x="28" y="80">Optional stop</text>` : ""}
</g>`;
    BRANCHES.forEach((L) => {
      s += `<polyline class="track branch${L.playable ? "" : " soon"}" points="${L.pts.map((p) => p.join(",")).join(" ")}" style="stroke:${L.color}"/>`;
    });
    M.lines.forEach((L) => {
      s += `<polyline class="track${L.playable ? "" : " soon"}" points="${L.pts.map((p) => p.join(",")).join(" ")}" style="stroke:${L.color}"/>`;
    });
    ALL_LINES.forEach((L) => {
      const code = L.code || "L" + L.n, w = Math.max(44, code.length * 11 + 14);
      s += `<a href="#/line/${L.key}" class="mbadge${L.branch ? " br" : ""}" aria-label="${L.branch ? "" : `Line ${L.n}: `}${esc(L.name)}"><rect x="${L.badge[0] - w / 2}" y="${L.badge[1] - 14}" width="${w}" height="28" rx="14" fill="${L.color}"/><text x="${L.badge[0]}" y="${L.badge[1] + 6}" fill="${L.ink}">${code}</text></a>`;
    });
    ORDER.forEach((st) => {
      const st8 = statusOf(st), lab = labelFor(st), { x, y } = st.pos;
      const href = goable(st8) ? (st.central ? "#/central" : `#/s/${st.id}`) : st.playable ? "" : `#/line/${st.line.key}`;
      let mark;
      if (st === P0) mark = `<line x1="${x}" y1="${y - 16}" x2="${x}" y2="${y + 16}" class="terminus"/>`;
      else if (st.central) mark = `<circle cx="${x}" cy="${y}" r="24" class="central"/><circle cx="${x}" cy="${y}" r="13" class="central-in"/>`;
      else if (st.opt) mark = `<circle cx="${x}" cy="${y}" r="5.5" class="dot opt" style="--c:${st.line.color}"/>`;
      else mark = `<circle cx="${x}" cy="${y}" r="${st.junction ? 11 : 8}" class="dot" style="--c:${st.line.color}"/>`;
      const pulse = st8 === "next" ? `<circle cx="${x}" cy="${y}" r="16" class="pulse" style="stroke:${st.line.color}"/>` : "";
      const label = !lab ? "" : `<text class="st-label${st.junction || st.central || st === P0 ? " b" : st.opt ? " o" : ""}" x="${lab.x.toFixed(1)}" y="${lab.y.toFixed(1)}" text-anchor="${lab.a}">${esc(st.name)}</text>` +
        (st === P0 ? `<text class="st-label sub" x="${lab.x}" y="${lab.y + 17}" text-anchor="middle">Start here</text>` : "");
      const inner = `<title>${esc(st.name)}${st.opt ? " (optional)" : ""}: ${esc(st.topic)}</title>${pulse}<circle cx="${x}" cy="${y}" r="${st.opt ? 14 : 20}" class="hit"/>${mark}${label}`;
      s += href
        ? `<a href="${href}" class="st ${st8}${st.junction ? " jn" : ""}">${inner}</a>`
        : `<g class="st ${st8}${st.junction ? " jn" : ""}">${inner}</g>`;
    });
    const p = pointOn(ROUTE, trainAt(t));
    s += `<g class="train" id="train" transform="translate(${p.x} ${p.y}) rotate(${(p.ang * 180) / Math.PI})">${trainShape()}</g>`;
    return s + "</svg>";
  }
  // At Platform 0 the train waits just past the buffer stop, so the stop stays visible.
  const trainAt = (idx) => (idx <= 0 ? 34 : ORDER[idx].at);
  function trainShape() {
    return `<g class="train-body"><rect x="-22" y="-9" width="44" height="18" rx="9"/><rect x="-14" y="-4" width="7" height="8" rx="1.5" class="win"/><rect x="-4" y="-4" width="7" height="8" rx="1.5" class="win"/><rect x="6" y="-4" width="7" height="8" rx="1.5" class="win"/><circle cx="17" cy="0" r="2.4" class="lamp"/></g>`;
  }

  function animateTrain() {
    const g = $("#train"), t = trainIdx();
    if (!g) return;
    if (S.seen > t) { S.seen = t; save(); }
    if (S.seen === t) return;
    const from = trainAt(S.seen), to = trainAt(t);
    S.seen = t;
    save();
    const place = (d) => {
      const p = pointOn(ROUTE, d);
      g.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${((p.ang * 180) / Math.PI).toFixed(1)})`);
    };
    if (reduced) return place(to);
    place(from);
    const dur = Math.max(1100, Math.min(3200, (to - from) * 7)), t0 = performance.now();
    const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      place(from + (to - from) * ease(k));
      if (k < 1) requestAnimationFrame(step);
      else g.classList.add("arrived");
    };
    setTimeout(() => requestAnimationFrame(step), 350);
  }

  function board(nx) {
    const now = new Date(), clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    let rows, btn;
    if (!nx) {
      rows = `<div class="b-row main"><span class="b-dest">All lines complete</span></div><div class="b-row"><span>Next: the Night Line, then the mock again</span><span class="b-stat">Exam day</span></div>`;
      btn = `<a class="btn" href="#/line/night">Take the Night Line →</a>`;
    } else if (!nx.playable) {
      const L = nx.line;
      rows = `<div class="b-row main"><span class="b-dest">${esc(/ line$/i.test(L.name) ? L.name : L.name + " line")}</span>${badge(L)}</div>
        <div class="b-row"><span>${L.n > 1 ? `Line${L.n > 2 ? "s" : ""} 1${L.n > 2 ? "–" : ""}${L.n > 2 ? L.n - 1 : ""} cleared. Well done.` : "Well done."}</span><span class="b-stat">Opens in Step 2</span></div>`;
      btn = `<a class="btn" href="#/pass">See your stamps</a>`;
    } else {
      const L = nx.line;
      rows = `<div class="b-row main"><span class="b-dest">${esc(nx.name)}</span>${badge(L)}</div>
        <div class="b-row"><span>${esc(nx.topic)}</span><span class="b-stat">Boarding</span></div>`;
      btn = `<a class="btn" href="#/s/${nx.id}">${trainIdx() < 0 ? "Board the first train" : "Board this train"} →</a>`;
    }
    return `<div class="board" role="group" aria-label="Next departure">
      <div class="b-head"><span>Next departure</span><span class="b-clock">${clock}</span></div>${rows}</div>${btn}`;
  }

  function pageMap() {
    const nx = nextStation(), p0 = statusOf(P0);
    view.innerHTML = `
<section class="intro">
  <div class="intro-txt">
    <p class="kicker">Network map</p>
    <h1>From your first <code>adb</code> command to <em>eMAPT Central</em>.</h1>
    <p class="lede">Eight lines, one for each exam domain. Every station has a short briefing and a hands-on challenge. Clear it to get your ticket stamped, and the train moves on.</p>
  </div>
  <div class="depart">${board(nx)}</div>
</section>
<figure class="mapframe">
  <div class="mapctl" role="group" aria-label="Map zoom"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="fit" class="fit">Fit</button></div>
  ${mapSVG()}
</figure>
<section class="lines" aria-label="Lines">
  <h2 class="h-sec">Lines</h2>
  <a class="linerow start" href="#/s/p0">
    ${badge(START)}<span class="lr-name">Platform 0 · Start here<small>The exam, the words and the tools</small></span>
    <span class="lr-dots" style="--c:${START.color}"><i class="${p0 === "cleared" ? "on" : ""}"></i></span>
    <span class="lr-stat">${p0 === "cleared" ? "1/1" : "Start"}</span></a>
  ${ROWS.map((L) => {
    const core = L.stations.filter(isCore), done = (core.length ? core : L.stations).filter(isCleared).length;
    const sub = L.branch ? (L.parent === P0 ? "Optional · branches off Platform 0" : `Optional · branches off ${esc(L.parent.name)}`) : `${L.weight}% of the exam (est.)`;
    return `<a class="linerow${L.playable ? "" : " soon"}${L.branch ? " branch" : ""}" href="#/line/${L.key}">
      ${badge(L)}<span class="lr-name">${esc(L.name)}<small>${sub}</small></span>
      <span class="lr-dots" style="--c:${L.color}">${L.stations.map((s) => `<i class="${isCleared(s) ? "on" : ""}${s.opt ? " o" : ""}"></i>`).join("")}</span>
      <span class="lr-stat">${L.playable ? `${done}/${(core.length ? core : L.stations).length}` : "Step 2"}</span></a>`;
  }).join("")}
</section>`;
    mapZoom();
    animateTrain();
  }

  // ───────────── Map zoom: + / − / Fit buttons, drag and pinch while zoomed ─────────────
  const MW = 1200, MH = 760;
  const mz = { svg: null, fig: null, vb: { x: 0, y: 0, w: MW, h: MH }, pts: new Map(), drag: null, dragged: false };
  function mzSet(v) {
    const w = Math.min(MW, Math.max(MW / 4, v.w)), h = (w * MH) / MW;
    mz.vb = { x: Math.max(0, Math.min(MW - w, v.x)), y: Math.max(0, Math.min(MH - h, v.y)), w, h };
    mz.svg.setAttribute("viewBox", `${mz.vb.x.toFixed(1)} ${mz.vb.y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
    mz.fig.classList.toggle("zoomed", w < MW - 1);
  }
  function mzTween(to) {
    if (reduced) return mzSet(to);
    const from = { ...mz.vb }, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 280), e = 1 - Math.pow(1 - k, 3);
      mzSet({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const mzAt = (f, cx, cy) => { const w = Math.min(MW, Math.max(MW / 4, mz.vb.w / f)); mzTween({ x: cx - w / 2, y: cy - (w * MH) / MW / 2, w }); };
  function mapZoom() {
    mz.svg = $(".map"); mz.fig = $(".mapframe"); mz.vb = { x: 0, y: 0, w: MW, h: MH }; mz.pts.clear(); mz.drag = null;
    $(".mapctl").onclick = (e) => {
      const z = e.target.closest("button")?.dataset.z, v = mz.vb, cx = v.x + v.w / 2, cy = v.y + v.h / 2;
      if (z === "in") {
        if (v.w >= MW - 1) { const p = pointOn(ROUTE, trainAt(trainIdx())); mzAt(2.6, p.x, p.y); } else mzAt(1.6, cx, cy);
      } else if (z === "out") mzAt(1 / 1.6, cx, cy);
      else if (z === "fit") mzTween({ x: 0, y: 0, w: MW });
    };
    mz.svg.addEventListener("pointerdown", (e) => {
      if (mz.vb.w >= MW - 1) return;
      mz.pts.set(e.pointerId, [e.clientX, e.clientY]);
      mzBegin();
    });
    mz.svg.addEventListener("click", (e) => { if (mz.dragged) { e.preventDefault(); e.stopPropagation(); } mz.dragged = false; }, true);
  }
  const mid = (a) => [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length];
  const gap = (a) => (a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0);
  function mzBegin() { const a = [...mz.pts.values()]; mz.drag = { vb: { ...mz.vb }, mid: mid(a), gap: gap(a) }; }
  addEventListener("pointermove", (e) => {
    if (!mz.drag || !mz.pts.has(e.pointerId)) return;
    mz.pts.set(e.pointerId, [e.clientX, e.clientY]);
    const a = [...mz.pts.values()], m = mid(a), d = mz.drag, k = d.vb.w / mz.svg.clientWidth;
    const w = a.length > 1 && d.gap ? (d.vb.w * d.gap) / gap(a) : d.vb.w;
    if (a.length > 1 || Math.hypot(m[0] - d.mid[0], m[1] - d.mid[1]) > 6) mz.dragged = true;
    const cx = d.vb.x + d.vb.w / 2 - (m[0] - d.mid[0]) * k, cy = d.vb.y + d.vb.h / 2 - (m[1] - d.mid[1]) * k;
    mzSet({ x: cx - w / 2, y: cy - (w * MH) / MW / 2, w });
  });
  const mzEnd = (e) => { if (!mz.pts.delete(e.pointerId)) return; if (mz.pts.size) mzBegin(); else mz.drag = null; };
  addEventListener("pointerup", mzEnd);
  addEventListener("pointercancel", mzEnd);

  // ───────────── Line page (strip map) ─────────────
  function pageLine(key) {
    const L = lineByKey(key);
    if (!L) return pageMap();
    const nextL = L.branch ? null : M.lines[L.n];
    const core = L.stations.filter(isCore), opt = L.stations.filter((s) => s.opt);
    const done = core.filter(isCleared).length, doneOpt = opt.filter(isCleared).length;
    const back = L.branch && L.parent !== P0 ? `#/line/${L.parent.line.key}` : "#/";
    const kick = L.branch ? (L.parent === P0 ? "Branch off Platform 0" : `Branch off ${esc(L.parent.name)} · optional`) : `Line ${L.n} · ${L.weight}% of the exam (estimated)`;
    const meta = !L.playable ? "This line opens in Step 2. You can preview its stations below."
      : [core.length ? `${done} of ${core.length} stations stamped` : "", opt.length ? `${doneOpt} of ${opt.length} optional stops` : ""].filter(Boolean).join(" · ");
    view.innerHTML = `
<a class="back" href="${back}" data-swipe="prev">← ${back === "#/" ? "Network map" : `${esc(L.parent.line.name)} line`}</a>
<header class="linehead" style="--c:${L.color}">
  ${badge(L, "big")}
  <div><p class="kicker">${kick}</p><h1>${esc(L.name)}</h1><p class="lede">${esc(L.blurb)}</p>
  <p class="meta">${meta}</p></div>
</header>
<ol class="strip" style="--c:${L.color}">
  ${L.stations.map((st) => {
    const s8 = statusOf(st), rec = S.cleared[st.id];
    const stat = s8 === "cleared" ? `<span class="tag ok">${resultText(rec)}</span>` : s8 === "next" ? `<span class="tag go">Next stop</span>`
      : s8 === "open" ? `<span class="tag opt">${st.central ? "Open" : "Optional"}</span>`
      : s8 === "locked" ? `<span class="tag" title="Stations open in order">Opens after ${esc(prevOf(st).name)}</span>` : `<span class="tag">Step 2</span>`;
    const body = `<span class="dot${st.junction || st.central ? " jn" : st.opt ? " o" : ""}"></span><span class="s-name">${esc(st.name)}<small>${st.opt ? "Optional · " : ""}${esc(st.topic)}</small></span>${stat}`;
    const kids = BRANCHES.filter((b) => b.parent === st);
    const fork = kids.map((b) => `<a class="fork" href="#/line/${b.key}">${badge(b)} Change here for the <b>${esc(b.name)}</b> →</a>`).join("");
    return `<li class="stop ${s8}${st.opt ? " o" : ""}">${goable(s8) ? `<a href="${st.central ? "#/central" : `#/s/${st.id}`}">${body}</a>` : `<div>${body}</div>`}${fork}</li>`;
  }).join("")}
</ol>
${L.branch && L.parent !== P0 ? `<a class="change" href="#/line/${L.parent.line.key}" data-swipe="next">Back to ${badge(L.parent.line)} <b>${esc(L.parent.line.name)}</b> →</a>` : ""}
${nextL ? `<a class="change" href="#/line/${nextL.key}" data-swipe="next">Change here for ${badge(nextL)} <b>${esc(nextL.name)}</b> →</a>` : ""}`;
  }

  // ───────────── Station: briefing → challenge → stamp ─────────────
  // run = { id, phase: "brief" | "task" | "stamp", ti, miss, solved }. Kept in sessionStorage so a refresh resumes.
  let run = null;
  const RKEY = "emapt-line-run";
  const TYPE = { mcq: "Question", term: "Terminal", spot: "Spot the bug", hook: "Fill the hook", match: "Match", order: "Order the steps" };
  const newRun = (id) => ({ id, phase: "brief", ti: 0, miss: 0, solved: -1, qok: 0, qn: 0 });
  const saveRun = () => { try { sessionStorage.setItem(RKEY, JSON.stringify(run)); } catch (e) { /* ignore */ } };

  function pageStation(id) {
    const st = BYID[id];
    if (!st) return pageMap();
    if (st.central) return pageCentral();
    const L = st.line;
    if (!st.playable || !isOpen(st) || !st.tasks) {
      const nx = st.opt && st.playable ? anchorOf(st) : nextStation();
      const why = !st.playable ? "This station opens in Step 2." : !st.tasks ? "This station could not be loaded. Check your connection and try again."
        : st.opt ? `This optional stop opens after you clear <b>${esc(nx.name)}</b>.` : `Stations open in order. Your train is due at <b>${esc(nx.name)}</b> first.`;
      view.innerHTML = `<a class="back" href="#/line/${L.key}" data-swipe="prev">← ${esc(/ line$/i.test(L.name) ? L.name : L.name + " line")}</a>
<div class="card closed"><p class="kicker">${!st.playable ? "Under construction" : !st.tasks ? "Not loaded" : "Locked"}</p><h1>${esc(st.name)}</h1>
<p>${why}</p>
${nx && nx.playable && nx.tasks && isOpen(nx) ? `<a class="btn" href="#/s/${nx.id}">Go to ${esc(nx.name)} →</a>` : `<a class="btn" href="#/">Back to the map</a>`}</div>`;
      return;
    }
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(RKEY)); } catch (e) { /* ignore */ }
    run = saved && saved.id === id && saved.phase !== "stamp" ? saved : newRun(id);
    renderStation();
  }

  function renderStation() {
    const st = BYID[run.id], L = st.line;
    const back = st === P0 ? `<a class="back" href="#/">← Network map</a>` : `<a class="back" href="#/line/${L.key}">← ${esc(/ line$/i.test(L.name) ? L.name : L.name + " line")}</a>`;
    view.innerHTML = `${back}
<header class="sign" style="--c:${L.color};--ci:${L.ink}">
  <div class="sign-bar">${badge(L)}<span>${esc(L.name)}</span><span class="sign-no">${st === P0 ? "Before you board" : `${st.opt ? "Optional · " : ""}Stop ${st.i + 1} of ${L.stations.length}`}</span></div>
  <h1 class="sign-name">${esc(st.name)}</h1>
  <p class="sign-topic">${esc(st.topic)}</p>
</header>
<ol class="steps" style="--c:${L.color}" aria-label="Progress"></ol>
<section id="stage" class="stage" style="--c:${L.color};--ci:${L.ink}"></section>`;
    renderStage();
  }

  // Move inside the station with a sideways swipe animation.
  const stageGo = (dir, change) => animate($("#stage"), dir > 0 ? "swipe-left" : "swipe-right", () => { change(); renderStage(); scrollToStage(); });
  const toBrief = () => stageGo(-1, () => (run.phase = "brief"));
  const toTask = () => stageGo(1, () => {
    if (run.phase === "task" || run.solved === run.ti) {
      if (run.solved === run.ti) { if (run.ti === BYID[run.id].tasks.length - 1) return (run.phase = "stamp"); run.ti++; }
    }
    run.phase = "task";
  });

  function renderStage() {
    const st = BYID[run.id], L = st.line, stage = $("#stage"), phase = run.phase;
    const started = run.ti > 0 || run.solved >= 0 || phase !== "brief";
    const cur = { brief: 0, task: 1, stamp: 2 }[phase];
    $(".steps").innerHTML = ["Briefing", "Challenge", "Stamp"].map((n, i) => {
      const cls = i < cur ? "done" : i === cur ? "cur" : "";
      const inner = `<i></i>${n}`;
      const btn = (i === 0 && phase === "task") || (i === 1 && phase === "brief" && started)
        ? `<button type="button" data-step="${i}">${inner}</button>` : `<span>${inner}</span>`;
      return `<li class="${cls}"${i === cur ? ' aria-current="step"' : ""}>${btn}</li>`;
    }).join("");
    $$(".steps [data-step]").forEach((b) => (b.onclick = () => (b.dataset.step === "0" ? toBrief() : toTask())));

    if (phase === "brief") {
      const resume = started ? `Back to task ${Math.min(run.solved === run.ti ? run.ti + 2 : run.ti + 1, st.tasks.length)} →` : "Start the challenge →";
      stage.innerHTML = `<article class="card brief">${rich(st.brief)}</article>
<div class="actions"><button class="btn" id="go" data-swipe="next">${resume}</button><span class="muted">${st.tasks.length} tasks</span></div>`;
      $("#go").onclick = toTask;
      if (run.solved === st.tasks.length - 1) $("#go").textContent = "Get your ticket stamped →";
    } else if (phase === "task") {
      const t = st.tasks[run.ti];
      stage.innerHTML = `<div class="taskhead"><span class="tasktype">${TYPE[t.type]}</span>
<span class="muted">Task ${run.ti + 1} of ${st.tasks.length}</span>
<button type="button" class="btn ghost sm" id="tobrief" data-swipe="prev">← Briefing</button></div>
<article class="card task" id="task"></article><div id="fb" aria-live="polite"></div>`;
      $("#tobrief").onclick = toBrief;
      ENGINES[t.type](t, $("#task"), taskDone);
    } else {
      const prev = S.cleared[st.id];
      const rec = { t: Date.now(), miss: run.miss };
      const q = run.qn ? [run.qok || 0, run.qn] : null;
      if (!prev || rec.miss < prev.miss) S.cleared[st.id] = rec;
      const best = prev && prev.q && (!q || pct(prev.q) > pct(q)) ? prev.q : q;
      if (best) S.cleared[st.id].q = best;
      save();
      hud();
      const nx = nextAfter(st);
      stage.innerHTML = `
<div class="ticket" style="--c:${L.color}">
  <div class="tk-main">
    <p class="kicker">eMAPT Line · single journey</p>
    <h2>${esc(st.name)}</h2>
    <dl>
      <div><dt>Line</dt><dd>${L.code || "L" + L.n} ${esc(L.name)}</dd></div>
      <div><dt>Tasks</dt><dd>${st.tasks.length}</dd></div>
      <div><dt>Wrong tries</dt><dd>${rec.miss}</dd></div>
      ${q ? `<div><dt>Quiz</dt><dd>${q[0]}/${q[1]} first try</dd></div>` : ""}
      <div><dt>Arrival</dt><dd>${resultText(rec)}</dd></div>
    </dl>
    <p class="muted small">${rec.miss ? `Each wrong try costs 2 minutes. Ride again any time to get it on time.` : "No wrong tries. Perfect ride."}
    ${prev && prev.miss <= rec.miss ? ` Your best ride here is still ${resultText(prev).toLowerCase()}.` : ""}</p>
  </div>
  <div class="tk-stub">${stampSVG(st, rec, "land")}</div>
</div>
<div class="actions">
  ${nx ? `<a class="btn" href="#/s/${nx.id}" data-swipe="next">Ride on to ${esc(nx.name)}${nx.opt ? " (optional)" : ""} →</a>` : ""}
  ${nx && nx.opt && nextStation() && isOpen(nextStation()) && nextStation() !== nx ? `<a class="btn ghost" href="#/s/${nextStation().id}">Skip to ${esc(nextStation().name)} →</a>` : ""}
  <a class="btn${nx ? " ghost" : ""}" href="#/">Back to the map</a>
  <button class="btn ghost" id="again">Ride this station again</button>
</div>`;
      $("#again").onclick = () => stageGo(-1, () => (run = newRun(st.id)));
    }
    saveRun();
  }
  // After a stamp: the next open stop further along the same line (a branch stays on its branch).
  function nextAfter(st) {
    const rest = ORDER.slice(st.idx + 1).filter((s) => (st.line.branch ? s.line === st.line : !s.line.branch) && !s.central);
    return rest.find((s) => s.playable && isOpen(s) && !isCleared(s)) || rest.find((s) => s.playable && isOpen(s)) || null;
  }
  const scrollToStage = () => { const s = $(".steps"); if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: "start" }); };

  function taskDone(miss, e, reveal) {
    run.miss += miss;
    run.solved = run.ti;
    saveRun();
    const last = run.ti === BYID[run.id].tasks.length - 1;
    const head = reveal ? "Not this time" : miss ? `Solved, after ${miss} wrong ${miss > 1 ? "tries" : "try"}` : "Correct, first try";
    $("#fb").innerHTML = `<div class="fb ${miss ? "late" : "ok"} pop">
  <p class="fb-head">${head}${miss ? ` <span>+${miss * 2} min late</span>` : ""}</p>
  ${reveal ? `<p>${reveal}</p>` : ""}<div class="fb-e">${rich(e)}</div>
  <button class="btn" id="next" data-swipe="next">${last ? "Get your ticket stamped →" : "Next task →"}</button></div>`;
    const b = $("#next");
    b.onclick = toTask;
    b.focus({ preventScroll: true });
    $("#fb").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }

  // ───────────── Questions: shared by station quizzes and the mock exam ─────────────
  // { id, d, q, o:[4], a } single choice · k:"two" with a:[i, j] · k:"text" with ans:[…] (ci: true = ignore case)
  // Optional: code (a snippet), out (command output), x:[why each option is right or wrong], e (the summary).
  const fmt = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const norm = (v) => String(v).trim().replace(/\s+/g, " ");
  // cmd: true → a typed command may also start with "adb shell ".
  const textOk = (q, v) => { v = q.cmd ? norm(v).replace(/^adb shell /, "") : v;
    return q.ans.some((a) => (q.ci ? norm(a).toLowerCase() === norm(v).toLowerCase() : norm(a) === norm(v))); };
  const qHead = (q) => `${q.k === "two" ? '<p class="qkind">Select two</p>' : q.k === "text" ? '<p class="qkind">Type the exact answer</p>' : ""}
<p class="q">${fmt(q.q)}</p>${q.code ? `<pre class="qcode">${esc(q.code)}</pre>` : ""}${q.out ? `<pre class="qout">${esc(q.out)}</pre>` : ""}`;
  const qBody = (q, ord, chosen = new Set()) => q.k === "text"
    ? `<form class="qtext" autocomplete="off"><input type="text" aria-label="Your answer" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${q.ci ? "Not case-sensitive" : "Case-sensitive"}"><button class="btn sm" type="submit">Check</button></form>`
    : `<div class="opts${q.k === "two" ? " two" : ""}">${ord.map((oi, k) =>
      `<button class="opt${chosen.has(oi) ? " sel" : ""}" data-i="${oi}"><span class="key">${"ABCDEF"[k]}</span><span>${fmt(q.o[oi])}</span></button>`).join("")}</div>
${q.k === "two" ? `<div class="actions"><button class="btn" id="qcheck" disabled>Check my two answers</button></div>` : ""}`;
  const isRight = (q, i) => (q.k === "two" ? q.a.includes(i) : i === q.a);
  function explainQ(q, ord, picked) {
    if (q.k === "text" || !q.x) return fmt(q.e || "");
    return `<ul class="why">${ord.map((i) => `<li class="${isRight(q, i) ? "ok" : "no"}${picked.has(i) ? " you" : ""}"><b>${fmt(q.o[i])}</b><span>${fmt(q.x[i])}</span></li>`).join("")}</ul>${q.e ? `<p>${fmt(q.e)}</p>` : ""}`;
  }

  const shake = (el) => { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); };

  // ───────────── The 6 challenge engines ─────────────
  const ENGINES = {
    mcq(t, el, done) {
      const q = Q[t.id];
      if (!q) { el.innerHTML = `<p class="q">This question (${esc(t.id)}) could not be loaded.</p>`; return; }
      const ord = shuffle(q.o ? q.o.map((_, i) => i) : []), picked = new Set();
      const finish = (ok, reveal) => {
        run.qn = (run.qn || 0) + 1;
        if (ok) run.qok = (run.qok || 0) + 1;
        done(ok ? 0 : 1, explainQ(q, ord, picked), ok ? null : reveal);
      };
      el.innerHTML = qHead(q) + qBody(q, ord);
      if (q.k === "text") {
        const inp = $(".qtext input", el), form = $(".qtext", el);
        form.onsubmit = (e) => {
          e.preventDefault();
          if (!inp.value.trim()) return;
          inp.disabled = true; $("button", form).disabled = true;
          const ok = textOk(q, inp.value);
          form.classList.add(ok ? "right" : "wrong");
          finish(ok, `The exact answer is <code>${esc(q.ans[0])}</code>.`);
        };
        inp.focus({ preventScroll: true });
        return;
      }
      const two = q.k === "two", chk = $("#qcheck", el);
      $$(".opt", el).forEach((b) => (b.onclick = () => {
        const i = +b.dataset.i;
        if (two) {
          if (picked.has(i)) picked.delete(i); else if (picked.size < 2) picked.add(i);
          $$(".opt", el).forEach((x) => x.classList.toggle("sel", picked.has(+x.dataset.i)));
          chk.disabled = picked.size !== 2;
          return;
        }
        picked.add(i);
        $$(".opt", el).forEach((x) => { x.disabled = true; if (+x.dataset.i === q.a) x.classList.add("right"); });
        const ok = i === q.a;
        if (!ok) b.classList.add("wrong");
        finish(ok, `The answer is <b>${fmt(q.o[q.a])}</b>.`);
      }));
      if (two) chk.onclick = () => {
        const ok = q.a.every((i) => picked.has(i));
        $$(".opt", el).forEach((x) => {
          const i = +x.dataset.i;
          x.disabled = true;
          if (q.a.includes(i)) x.classList.add("right"); else if (picked.has(i)) x.classList.add("wrong");
        });
        chk.disabled = true;
        finish(ok, `The two answers are <b>${q.a.map((i) => fmt(q.o[i])).join("</b> and <b>")}</b>.`);
      };
    },

    term(t, el, done) {
      let tries = 0;
      el.innerHTML = `<p class="q">${rich(t.prompt)}</p>
<div class="term"><div class="term-bar"><i></i><i></i><i></i><span>student@lab: ~</span></div>
<div class="term-out" id="tout"></div>
<form class="term-line" autocomplete="off"><label class="ps" for="tin">$</label><input id="tin" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="type a command"><button class="btn sm" type="submit">Run</button></form></div>
<div class="actions hintrow"><button type="button" class="btn ghost sm" id="hintbtn">Need a hint?</button></div>
<p class="hint" hidden></p>`;
      const out = $("#tout", el), inp = $("#tin", el), form = $("form", el), hint = $(".hint", el), hb = $("#hintbtn", el);
      const showHint = (withAnswer) => {
        hint.hidden = false;
        hint.innerHTML = `<b>Hint:</b> ${rich(t.hint)}${withAnswer ? `<br><b>Answer:</b> <code>${esc(t.solution)}</code>` : ""}`;
        hb.textContent = "Show the answer";
        hb.onclick = () => { showHint(true); hb.remove(); };
      };
      hb.onclick = () => showHint(false);
      const print = (txt, cls) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = txt; out.appendChild(d); out.scrollTop = out.scrollHeight; };
      const KNOWN = ["adb", "ls", "apktool", "dumpsys", "pm", "su", "cat", "frida", "jadx", "jadx-gui", "objection", "am", "content"];
      form.onsubmit = (e) => {
        e.preventDefault();
        const raw = inp.value, cmd = raw.trim().replace(/\s+/g, " ");
        if (!cmd) return;
        inp.value = "";
        print(`<span class="ps">$</span> ${esc(raw.trim())}`, "cmd");
        if (t.accept.some((r) => r.test(cmd))) {
          print(esc(t.out), "out");
          inp.disabled = true;
          $("button", form).disabled = true;
          if (hb.isConnected) hb.remove();
          return done(tries, t.e);
        }
        tries++;
        const w = cmd.split(" ")[0];
        print(KNOWN.includes(w) ? "That command runs, but it does not do what this task asks. Check the arguments." : `bash: ${esc(w)}: command not found`, "err");
        if (tries >= 3) { showHint(true); hb.remove(); }
        else if (tries >= 1 && hint.hidden) showHint(false);
        shake($(".term", el));
      };
      inp.focus({ preventScroll: true });
    },

    spot(t, el, done) {
      const bugs = Object.keys(t.bugs).map(Number), found = new Set();
      let miss = 0;
      el.innerHTML = `<p class="q">${rich(t.prompt)}</p>
<div class="code"><div class="code-bar"><span>${esc(t.file)}</span><span class="found">0 / ${bugs.length} found</span></div>
<ol class="codelines">${t.lines.map((l, i) => `<li><button class="ln" data-i="${i}"><code>${esc(l)}</code></button></li>`).join("")}</ol></div>
<div class="linenote" aria-live="polite"></div>`;
      const note = $(".linenote", el);
      $$(".ln", el).forEach((b) => (b.onclick = () => {
        const i = +b.dataset.i;
        if (found.has(i) || b.classList.contains("fine")) return;
        if (t.bugs[i]) {
          found.add(i);
          b.classList.add("bug");
          note.className = "linenote bad";
          note.innerHTML = `<b>Line ${i + 1}:</b> ${rich(t.bugs[i])}`;
          $(".found", el).textContent = `${found.size} / ${bugs.length} found`;
          if (found.size === bugs.length) {
            $$(".ln", el).forEach((x) => (x.disabled = true));
            done(miss, `${bugs.map((n) => `<b>Line ${n + 1}:</b> ${rich(t.bugs[n])}`).join("<br>")}<br>${t.e}`);
          }
        } else {
          miss++;
          b.classList.add("fine");
          shake(b);
          note.className = "linenote";
          note.innerHTML = `<b>Line ${i + 1} is fine.</b> ${t.notes && t.notes[i] ? rich(t.notes[i]) : ""}`;
        }
      }));
    },

    hook(t, el, done) {
      let miss = 0;
      const code = esc(t.code).replace(/\{(\d)\}/g, (_, n) => {
        const b = t.blanks[n];
        return `<select class="blank" data-n="${n}" aria-label="Blank ${+n + 1}"><option value="">choose…</option>${shuffle(b.o.map((_, i) => i)).map((i) => `<option value="${i}">${esc(b.o[i])}</option>`).join("")}</select>`;
      });
      el.innerHTML = `<p class="q">${rich(t.prompt)}</p>
<div class="code"><div class="code-bar"><span>${esc(((t.run || "").match(/-l\s+(\S+)/) || [0, "hook.js"])[1])}</span><span>${esc(t.run || "frida -U -f com.example.quillnote -l hook.js")}</span></div><pre class="hookcode">${code}</pre></div>
<div class="actions"><button class="btn" id="runhook">Run the hook ▸</button><span class="muted small" id="hmsg"></span></div>
<div class="term-out solo" hidden></div>`;
      const sels = $$(".blank", el), msg = $("#hmsg", el), out = $(".term-out", el);
      sels.forEach((s) => (s.onchange = () => s.classList.remove("wrong")));
      $("#runhook", el).onclick = () => {
        if (sels.some((s) => s.value === "")) { msg.textContent = "Fill every blank first."; return; }
        const bad = sels.filter((s) => +s.value !== t.blanks[s.dataset.n].a);
        out.hidden = false;
        if (bad.length) {
          miss++;
          bad.forEach((s) => s.classList.add("wrong"));
          msg.textContent = `${bad.length} blank${bad.length > 1 ? "s are" : " is"} wrong. Try again.`;
          out.innerHTML = `<div class="err">Error: the hook did not change the method. Check the red blank${bad.length > 1 ? "s" : ""}.</div>`;
          shake($(".code", el));
          return;
        }
        sels.forEach((s) => { s.disabled = true; s.classList.add("right"); });
        $("#runhook", el).disabled = true;
        msg.textContent = "";
        out.innerHTML = `<div class="out">${esc(t.out)}</div>`;
        done(miss, t.e);
      };
    },

    match(t, el, done) {
      const L = shuffledIdx(t.pairs.length), R = shuffledIdx(t.pairs.length);
      el.innerHTML = `<p class="q">${rich(t.prompt)}</p>
<div class="match"><div class="col">${L.map((i) => `<button class="chip" data-s="l" data-i="${i}">${esc(t.pairs[i][0])}</button>`).join("")}</div>
<div class="col">${R.map((i) => `<button class="chip" data-s="r" data-i="${i}">${esc(t.pairs[i][1])}</button>`).join("")}</div></div>
<p class="muted small">Tap an item, then tap its partner in the other column.</p>`;
      let sel = null, miss = 0, n = 0;
      $$(".chip", el).forEach((c) => (c.onclick = () => {
        if (c.classList.contains("done")) return;
        if (!sel || sel.dataset.s === c.dataset.s) {
          if (sel) sel.classList.remove("sel");
          sel = sel === c ? null : c;
          if (sel) sel.classList.add("sel");
          return;
        }
        if (sel.dataset.i === c.dataset.i) {
          n++;
          [sel, c].forEach((x) => { x.classList.remove("sel"); x.classList.add("done"); x.disabled = true; x.dataset.n = n; });
          sel = null;
          if (n === t.pairs.length) done(miss, t.e);
        } else {
          miss++;
          shake(c); shake(sel);
          sel.classList.remove("sel");
          sel = null;
        }
      }));
    },

    order(t, el, done) {
      const idx = shuffledIdx(t.steps.length);
      let next = 0, miss = 0;
      el.innerHTML = `<p class="q">${rich(t.prompt)}</p><ol class="seq"></ol>
<div class="pool">${idx.map((i) => `<button class="chip" data-i="${i}">${esc(t.steps[i])}</button>`).join("")}</div>
<p class="muted small">Tap the steps in order, starting with the first one.</p>`;
      const seq = $(".seq", el);
      $$(".pool .chip", el).forEach((c) => (c.onclick = () => {
        if (+c.dataset.i !== next) { miss++; shake(c); return; }
        const li = document.createElement("li");
        li.textContent = t.steps[next];
        seq.appendChild(li);
        c.remove();
        if (++next === t.steps.length) done(miss, t.e);
      }));
    },
  };

  // ───────────── Extra pages (answer sheets, timetables): js/lines/<src>.js puts them in EXTRA.pages ─────────────
  function pagePage(key) {
    const pg = (EXTRA.pages || {})[key], L = pg && lineByKey(pg.line);
    if (!pg) {
      view.innerHTML = `<a class="back" href="#/">← Network map</a><div class="card closed"><p class="kicker">Not loaded</p><h1>Page not found</h1>
<p>This page could not be loaded. Check your connection and try again.</p><a class="btn" href="#/">Back to the map</a></div>`;
      return;
    }
    const back = pg.back || (L ? (L.stations.length === 1 ? `#/s/${L.stations[0].id}` : `#/line/${L.key}`) : "#/");
    view.innerHTML = `<a class="back" href="${back}" data-swipe="prev">← ${esc(pg.backLabel || (L ? L.name : "Network map"))}</a>
<header class="passhead"${L ? ` style="--c:${L.color}"` : ""}><p class="kicker">${esc(pg.kicker || "")}</p><h1>${esc(pg.title)}</h1></header>
<article class="card brief page-${esc(key)}"${L ? ` style="--c:${L.color}"` : ""}>${rich(pg.html)}</article>`;
    // In-page links (#tt-adb) must scroll, not change the route.
    $$('a[href^="#"]:not([href^="#/"])', view).forEach((a) => (a.onclick = (e) => {
      e.preventDefault();
      const t = view.querySelector(a.getAttribute("href"));
      if (t) t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }));
  }

  // ───────────── eMAPT Central: the mock exam ─────────────
  // S.mockRun = { mode: "real" | "practice", start, end, ids, ord: {id: [option order]}, ans: {id: i | [i, j] | "text"}, pin: {id: 1}, cur, review }
  // S.mock = { history: [{ at, mode, right, n, pct, cat: {k: [r, n]}, d: {line: [r, n]}, late }] }
  const CATS = { theory: "Theory", code: "Code review", hands: "Hands-on" };
  let mTimer = null;
  const stopTimer = () => { if (mTimer) clearInterval(mTimer); mTimer = null; };
  const mockQs = () => Object.values(Q).filter((q) => /^mk\d+$/.test(q.id)).sort((a, b) => a.id.localeCompare(b.id));
  const fmtLeft = (ms) => { ms = Math.max(0, ms); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`; };
  const isAnswered = (q, v) => (q.k === "two" ? Array.isArray(v) && v.length === 2 : q.k === "text" ? !!(v && String(v).trim()) : Number.isInteger(v));
  const isCorrect = (q, v) => (q.k === "two" ? Array.isArray(v) && v.length === 2 && q.a.every((i) => v.includes(i))
    : q.k === "text" ? !!v && textOk(q, v) : v === q.a);

  function pageCentral(sub) {
    stopTimer();
    const L = BYID.central.line, qs = mockQs();
    if (!qs.length) {
      view.innerHTML = `<a class="back" href="#/line/report">← Reporting line</a><div class="card closed"><p class="kicker">Not loaded</p><h1>eMAPT Central</h1>
<p>The mock exam could not be loaded. Check your connection and try again.</p><a class="btn" href="#/">Back to the map</a></div>`;
      return;
    }
    if (S.mockRun) { // drop questions that no longer exist (an attempt saved by an older version of the site)
      const R = S.mockRun;
      R.ids = R.ids.filter((id) => Q[id]);
      if (!R.ids.length) { S.mockRun = null; save(); } else R.cur = Math.min(Math.max(0, R.cur | 0), R.ids.length - 1);
    }
    if (sub === "results") return mockResults();
    if (S.mockRun) return mockRun();
    const hist = (S.mock && S.mock.history) || [], best = hist.reduce((m, h) => Math.max(m, h.pct), -1);
    const n = qs.length, byCat = Object.keys(CATS).map((k) => `${qs.filter((q) => q.cat === k).length} ${CATS[k].toLowerCase()}`).join(" · ");
    view.innerHTML = `<a class="back" href="#/line/report" data-swipe="prev">← Reporting line</a>
<header class="sign" style="--c:${L.color};--ci:${L.ink}">
  <div class="sign-bar">${badge(L)}<span>${esc(L.name)}</span><span class="sign-no">Terminus</span></div>
  <h1 class="sign-name">eMAPT Central</h1><p class="sign-topic">The full mock exam: ${n} original questions</p>
</header>
<article class="card brief">
<p>${n} questions: theory, code review and hands-on (${byCat}). Every question is new: none comes from a station quiz.</p>
<ul class="rules">
<li><b>Answer types:</b> single choice, <b>select two</b>, and <b>exact-match free text</b>. Case is ignored only where it doesn't matter (hashes, package names), never for passwords or tokens. Dates are <code>YYYY-MM-DD</code>.</li>
<li><b>Pin</b> any question and come back to it. The order of the options is shuffled for each attempt, so choose by text, not by letter.</li>
<li>Nothing is marked until you <b>click Submit</b>. Build the habit: always submit before time runs out.</li>
<li>Readiness target on this site: <b>80%</b>. That is our study target, not INE's pass mark.</li>
</ul>
<div class="modes">
  <button class="mode" data-mode="real"><b>Real exam mode</b><span>A 12-hour countdown that keeps running if you close the page, like the real clock. Auto-submits at 0:00:00.</span></button>
  <button class="mode" data-mode="practice"><b>Practice mode</b><span>No timer. Same questions, same scoring. Use it to learn.</span></button>
</div>
</article>
${hist.length ? `<section class="card tools"><h2>Your attempts</h2><table class="t"><tr><th>Date</th><th>Mode</th><th>Score</th></tr>
${hist.slice().reverse().map((h) => `<tr><td>${new Date(h.at).toLocaleDateString("en-GB")}</td><td>${h.mode === "real" ? "Real" : "Practice"}${h.late ? " (time ran out)" : ""}</td><td><b>${h.pct}%</b> (${h.right}/${h.n})</td></tr>`).join("")}</table>
<p class="muted small">Best: <b>${best}%</b>. <a href="#/central/results">See the last result with explanations →</a></p></section>` : ""}`;
    $$(".mode").forEach((b) => (b.onclick = () => startMock(b.dataset.mode)));
  }

  function startMock(mode) {
    const qs = mockQs(), now = Date.now(), mins = (EXTRA.mock && EXTRA.mock.minutes) || 720;
    const ord = {};
    qs.forEach((q) => { if (q.o) ord[q.id] = shuffle(q.o.map((_, i) => i)); });
    S.mockRun = { mode, start: now, end: mode === "real" ? now + mins * 60000 : null, ids: qs.map((q) => q.id), ord, ans: {}, pin: {}, cur: 0, review: false };
    save();
    animate(view, "zoom-in", mockRun);
  }

  function mockRun() {
    const R = S.mockRun, L = BYID.central.line;
    if (R.end && Date.now() >= R.end) return submitMock(true);
    const answered = R.ids.filter((id) => Q[id] && isAnswered(Q[id], R.ans[id])).length;
    view.innerHTML = `<div class="mbar" style="--c:${L.color}">
  <span class="mbar-t">${R.mode === "real" ? `<span id="mtimer" aria-live="off">${fmtLeft(R.end - Date.now())}</span> left` : "Practice · untimed"}</span>
  <span class="mbar-n">${answered}/${R.ids.length} answered</span>
  <button class="btn sm${R.review ? "" : " ghost"}" id="mreview">${R.review ? "Back to questions" : "Review &amp; submit"}</button>
</div>
<nav class="palette" aria-label="Questions">${R.ids.map((id, i) => {
      const q = Q[id], cls = [isAnswered(q, R.ans[id]) ? "ans" : "", R.pin[id] ? "pin" : "", i === R.cur && !R.review ? "cur" : ""].join(" ");
      return `<button class="pq ${cls}" data-i="${i}" aria-label="Question ${i + 1}${R.pin[id] ? ", pinned" : ""}">${i + 1}</button>`; }).join("")}</nav>
<section id="mq" class="stage" style="--c:${L.color};--ci:${L.ink}"></section>`;
    $("#mreview").onclick = () => { R.review = !R.review; save(); animate($("#mq"), R.review ? "swipe-left" : "swipe-right", mockRun); };
    $$(".pq").forEach((b) => (b.onclick = () => { const i = +b.dataset.i, dir = i >= R.cur ? 1 : -1; R.cur = i; R.review = false; save(); animate($("#mq"), dir > 0 ? "swipe-left" : "swipe-right", mockRun); }));
    if (R.end) mTimer = setInterval(() => {
      const t = $("#mtimer");
      if (!t || !S.mockRun) return stopTimer();
      const left = S.mockRun.end - Date.now();
      t.textContent = fmtLeft(left);
      if (left <= 0) { stopTimer(); submitMock(true); }
    }, 1000);
    R.review ? mockReview() : mockQuestion();
  }

  function mockQuestion() {
    const R = S.mockRun, id = R.ids[R.cur], q = Q[id], ord = R.ord[id] || [], v = R.ans[id];
    const chosen = new Set(q.k === "two" ? v || [] : Number.isInteger(v) ? [v] : []);
    const box = $("#mq");
    box.innerHTML = `<div class="taskhead"><span class="tasktype">${CATS[q.cat] || "Question"}</span><span class="muted">Question ${R.cur + 1} of ${R.ids.length}</span>
<button type="button" class="btn ghost sm${R.pin[id] ? " on" : ""}" id="mpin" aria-pressed="${!!R.pin[id]}">${R.pin[id] ? "Pinned ✓" : "Pin for later"}</button></div>
<article class="card task">${qHead(q)}${qBody(q, ord, chosen).replace(/<div class="actions"><button class="btn" id="qcheck"[^]*?<\/div>/, "")}
${q.k === "two" ? `<p class="muted small">Choose exactly two.</p>` : ""}</article>
<div class="actions"><button class="btn ghost" id="mprev" data-swipe="prev"${R.cur ? "" : " disabled"}>← Previous</button>
<button class="btn" id="mnext" data-swipe="next">${R.cur < R.ids.length - 1 ? "Next →" : "Review &amp; submit →"}</button></div>`;
    if (q.k === "text") {
      const inp = $(".qtext input", box);
      inp.value = v || "";
      $(".qtext button", box).textContent = "Save";
      const put = () => { R.ans[id] = inp.value; save(); paletteMark(); };
      inp.oninput = put;
      $(".qtext", box).onsubmit = (e) => { e.preventDefault(); put(); go(1); };
    } else {
      $$(".opt", box).forEach((b) => (b.onclick = () => {
        const i = +b.dataset.i;
        if (q.k === "two") {
          const cur = new Set(R.ans[id] || []);
          if (cur.has(i)) cur.delete(i); else if (cur.size < 2) cur.add(i);
          R.ans[id] = [...cur];
        } else R.ans[id] = i;
        save();
        const now = new Set(q.k === "two" ? R.ans[id] : [R.ans[id]]);
        $$(".opt", box).forEach((x) => x.classList.toggle("sel", now.has(+x.dataset.i)));
        paletteMark();
      }));
    }
    $("#mpin").onclick = () => { if (R.pin[id]) delete R.pin[id]; else R.pin[id] = 1; save(); mockQuestion(); paletteMark(); };
    const go = (d) => {
      if (R.cur + d >= R.ids.length) { R.review = true; save(); return animate($("#mq"), "swipe-left", mockRun); }
      R.cur = Math.max(0, R.cur + d); save(); animate($("#mq"), d > 0 ? "swipe-left" : "swipe-right", mockRun);
    };
    $("#mprev").onclick = () => go(-1);
    $("#mnext").onclick = () => go(1);
  }
  function paletteMark() {
    const R = S.mockRun;
    $$(".pq").forEach((b) => { const id = R.ids[+b.dataset.i]; b.classList.toggle("ans", isAnswered(Q[id], R.ans[id])); b.classList.toggle("pin", !!R.pin[id]); });
    const n = $(".mbar-n");
    if (n) n.textContent = `${R.ids.filter((id) => isAnswered(Q[id], R.ans[id])).length}/${R.ids.length} answered`;
  }

  function mockReview() {
    const R = S.mockRun, un = R.ids.map((id, i) => [id, i]).filter(([id]) => !isAnswered(Q[id], R.ans[id])), pins = R.ids.map((id, i) => [id, i]).filter(([id]) => R.pin[id]);
    const list = (a) => a.map(([, i]) => `<button class="pq" data-go="${i}">${i + 1}</button>`).join("");
    $("#mq").innerHTML = `<article class="card brief"><h2>Review before you submit</h2>
<p>${un.length ? `<b>${un.length} unanswered:</b>` : "Every question has an answer."}</p>${un.length ? `<div class="palette inline">${list(un)}</div>` : ""}
<p>${pins.length ? `<b>${pins.length} pinned:</b>` : "Nothing pinned."}</p>${pins.length ? `<div class="palette inline">${list(pins)}</div>` : ""}
<div class="callout tip"><b>Exam habit:</b> never leave a question blank. A guess can score, a blank can't. Then <b>click Submit</b> before time runs out.</div>
<div class="actions"><button class="btn" id="msubmit">Submit the exam</button><button class="btn ghost" id="mback">Back to questions</button>
<button class="btn ghost danger" id="mquit">Abandon this attempt</button></div></article>`;
    $$("#mq [data-go]").forEach((b) => (b.onclick = () => { R.cur = +b.dataset.go; R.review = false; save(); animate($("#mq"), "swipe-right", mockRun); }));
    $("#mback").onclick = () => { R.review = false; save(); animate($("#mq"), "swipe-right", mockRun); };
    $("#msubmit").onclick = () => { if (confirm(un.length ? `${un.length} questions are unanswered. Submit anyway?` : "Submit the exam now?")) submitMock(false); };
    $("#mquit").onclick = () => { if (confirm("Abandon this attempt? Your answers will be lost and nothing is recorded.")) { S.mockRun = null; save(); stopTimer(); animate(view, "zoom-out", () => pageCentral()); } };
  }

  function submitMock(late) {
    stopTimer();
    const R = S.mockRun;
    if (!R) return pageCentral();
    const cat = {}, d = {};
    let right = 0;
    R.ids.forEach((id) => {
      const q = Q[id], ok = isCorrect(q, R.ans[id]);
      if (ok) right++;
      [[cat, q.cat], [d, q.d]].forEach(([m, k]) => { m[k] = m[k] || [0, 0]; m[k][1]++; if (ok) m[k][0]++; });
    });
    const res = { at: Date.now(), mode: R.mode, right, n: R.ids.length, pct: Math.round((right / R.ids.length) * 100), cat, d, late: !!late, ord: R.ord, ans: R.ans, ids: R.ids };
    S.mock = S.mock || { history: [] };
    S.mock.history = (S.mock.history || []).map((h) => ({ ...h, ord: undefined, ans: undefined, ids: undefined })).concat(res).slice(-10);
    S.mockRun = null;
    if (!S.cleared.central) S.cleared.central = { t: Date.now(), miss: 0 };
    save(); hud();
    if (location.hash !== "#/central/results") location.hash = "#/central/results"; else animate(view, "zoom-in", mockResults);
  }

  function mockResults() {
    const hist = (S.mock && S.mock.history) || [], r = hist[hist.length - 1], L = BYID.central.line;
    if (!r) return pageCentral();
    const bar = (k, [a, n]) => { const p = Math.round((a / n) * 100); return `<div class="rbar"><span>${esc(k)}</span><i><b style="width:${p}%;background:${p >= 80 ? "var(--ok)" : p >= 60 ? "var(--late)" : "var(--bad)"}"></b></i><em>${a}/${n} · ${p}%</em></div>`; };
    const lineName = (k) => (lineByKey(k) || {}).name || k;
    const detail = r.ids && r.ans ? r.ids.map((id, i) => {
      const q = Q[id];
      if (!q) return "";
      const v = r.ans[id], ok = isCorrect(q, v), ord = (r.ord && r.ord[id]) || (q.o ? q.o.map((_, k) => k) : []);
      const picked = new Set(q.k === "two" ? v || [] : Number.isInteger(v) ? [v] : []);
      const yours = q.k === "text" ? `<p>Your answer: <code>${esc(v || "(blank)")}</code> · Expected: <code>${esc(q.ans[0])}</code></p>` : !isAnswered(q, v) ? "<p><b>Not answered.</b></p>" : "";
      return `<details class="rq ${ok ? "ok" : "no"}"><summary><span class="rq-n">${i + 1}</span><span class="rq-t">${esc(q.q.length > 110 ? q.q.slice(0, 107) + "…" : q.q)}</span><span class="tag ${ok ? "ok" : ""}">${ok ? "Correct" : "Wrong"}</span></summary>
<div class="rq-b">${qHead(q)}${yours}<div class="fb-e">${explainQ(q, ord, picked)}</div></div></details>`;
    }).join("") : "<p class=\"muted\">Detailed answers are kept for your latest attempt only.</p>";
    view.innerHTML = `<a class="back" href="#/central" data-swipe="prev">← eMAPT Central</a>
<header class="passhead" style="--c:${L.color}"><p class="kicker">Mock exam result · ${r.mode === "real" ? "real exam mode" : "practice mode"}</p>
<h1>${r.pct}% <small>(${r.right} of ${r.n})</small></h1>
<p class="lede">${r.pct >= 80 ? "At or above this site's 80% readiness target." : "Below this site's 80% readiness target. Ride the weak lines below, then try again."}${r.late ? " Time ran out before you submitted. On exam day, submit with time to spare." : ""}</p></header>
<section class="card"><h2>By question type</h2>${Object.entries(r.cat).map(([k, v]) => bar(CATS[k] || k, v)).join("")}
<h2>By line</h2>${Object.entries(r.d).sort((a, b) => (lineByKey(a[0])?.n || 0) - (lineByKey(b[0])?.n || 0)).map(([k, v]) => bar(lineName(k), v)).join("")}</section>
<section class="results"><h2 class="h-sec">Every question, with explanations</h2>${detail}</section>
<div class="actions"><a class="btn" href="#/central">Back to eMAPT Central</a><a class="btn ghost" href="#/pass">Travel Pass</a></div>`;
  }

  // ───────────── Readiness: every line ≥ 80% on its quizzes (all core stops stamped) and a mock ≥ 80% ─────────────
  function readiness() {
    const lines = M.lines.map((L) => {
      const core = L.stations.filter((st) => isCore(st) && !st.central), done = core.filter(isCleared).length;
      const q = L.stations.concat(BRANCHES.filter((b) => b.parent && b.parent.line === L).flatMap((b) => b.stations))
        .reduce((a, st) => { const r = S.cleared[st.id]; if (r && r.q) { a[0] += r.q[0]; a[1] += r.q[1]; } return a; }, [0, 0]);
      const p = pct(q), ready = done === core.length && p !== null && p >= 0.8;
      return { L, core: core.length, done, q, p, ready };
    });
    const hist = (S.mock && S.mock.history) || [], best = hist.reduce((m, h) => Math.max(m, h.pct), -1), last = hist[hist.length - 1];
    const allReady = lines.every((x) => x.ready) && best >= 80;
    const weakSt = ORDER.filter((st) => S.cleared[st.id] && S.cleared[st.id].q && pct(S.cleared[st.id].q) < 0.8).slice(0, 8);
    const weakMock = last ? Object.entries(last.d || {}).filter(([, v]) => v[1] && v[0] / v[1] < 0.8).map(([k]) => lineByKey(k)).filter(Boolean) : [];
    const cell = (x) => `<tr><td>${badge(x.L)} ${esc(x.L.name)}</td><td>${x.done}/${x.core}</td><td>${x.p === null ? "–" : `${Math.round(x.p * 100)}%`}</td>
<td>${x.ready ? '<span class="tag ok">Ready</span>' : `<span class="tag">${x.done < x.core ? "Ride the line" : "Below 80%"}</span>`}</td></tr>`;
    return `<section class="card ready${allReady ? " go" : ""}">
<div class="signal" role="status"><span class="lamp-dot"></span><div><p class="kicker">Exam readiness</p><h2>${allReady ? "READY: you are on time for eMAPT" : "NOT YET"}</h2>
<p class="muted small">Ready means: every line's core stations stamped with 80%+ first-try quiz answers, and a mock exam of 80%+. This is this site's study target, not INE's pass mark.</p></div></div>
<div class="tablewrap"><table class="t"><tr><th>Line</th><th>Stations</th><th>Quiz (first try)</th><th></th></tr>${lines.map(cell).join("")}
<tr><td><b>eMAPT Central</b> (mock)</td><td>${hist.length} tr${hist.length === 1 ? "y" : "ies"}</td><td>${best < 0 ? "–" : `best ${best}%`}</td><td>${best >= 80 ? '<span class="tag ok">Ready</span>' : '<a class="tag" href="#/central">Take the mock</a>'}</td></tr></table></div>
${weakSt.length || weakMock.length ? `<h3>Weak areas</h3><ul class="weak">${weakSt.map((st) => `<li><a href="#/s/${st.id}">${esc(st.name)}</a> <span class="muted">(${esc(st.line.name)}: ${S.cleared[st.id].q[0]}/${S.cleared[st.id].q[1]} first try)</span></li>`).join("")}
${weakMock.map((L) => `<li><a href="#/line/${L.key}">${esc(L.name)}</a> <span class="muted">(below 80% in your last mock)</span></li>`).join("")}</ul>` : ""}
</section>`;
  }

  // ───────────── Travel Pass ─────────────
  function pagePass() {
    const n = clearedCount(), recs = Object.values(S.cleared), onTime = recs.filter((r) => !r.miss).length;
    view.innerHTML = `
<header class="passhead"><p class="kicker">Travel Pass</p><h1>Your stamps</h1>
<div class="stats"><div><b>${n}</b><span>stations stamped</span></div><div><b>${n ? Math.round((onTime / n) * 100) : 0}%</b><span>on time</span></div><div><b>${ORDER.filter((s) => s.playable).length}</b><span>stations open now</span></div></div></header>
${readiness()}
${[START, ...ROWS].map((L) => `<section class="passline" style="--c:${L.color}">
  <h2>${badge(L)} ${esc(L.name)} ${L.playable ? "" : '<span class="tag">Step 2</span>'}${L.branch ? '<span class="tag opt">Optional</span>' : ""}</h2>
  <div class="stamps">${L.stations.map((st) => S.cleared[st.id]
    ? `<a class="slot" href="#/s/${st.id}">${stampSVG(st, S.cleared[st.id])}<span>${esc(st.name)}</span></a>`
    : `<div class="slot empty"><i></i><span>${esc(st.name)}</span></div>`).join("")}</div>
</section>`).join("")}
<section class="card tools"><h2>Move your progress</h2>
<p class="muted">Progress is saved in this browser only. To continue on another device, export it here and import the file there.</p>
<div class="actions"><button class="btn" id="exp">Export progress</button><label class="btn ghost" for="imp">Import progress</label><input type="file" id="imp" accept="application/json,.json" hidden><button class="btn ghost danger" id="rst">Reset everything</button></div>
<p class="muted small" id="pmsg" aria-live="polite"></p></section>`;
    const msg = $("#pmsg");
    $("#exp").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
      a.download = "emapt-line-progress.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $("#imp").onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then((txt) => {
        const d = JSON.parse(txt), cl = {};
        Object.entries(d.cleared || {}).forEach(([k, v]) => {
          if (!BYID[k] || !v || typeof v.miss !== "number") return;
          cl[k] = { t: +v.t || Date.now(), miss: v.miss };
          if (Array.isArray(v.q) && v.q.length === 2 && v.q.every((n) => Number.isInteger(n) && n >= 0) && v.q[0] <= v.q[1]) cl[k].q = v.q;
        });
        S = Object.assign(fresh(), { cleared: cl });
        const okH = (h) => h && Number.isFinite(h.pct) && Number.isFinite(h.right) && Number.isFinite(h.n) && Number.isFinite(h.at);
        if (d.mock && Array.isArray(d.mock.history)) S.mock = { history: d.mock.history.filter(okH).slice(-10)
          .map((h) => ({ at: h.at, mode: h.mode === "real" ? "real" : "practice", right: h.right, n: h.n, pct: h.pct, cat: h.cat || {}, d: h.d || {}, late: !!h.late })) };
        save(); hud(); pagePass();
        $("#pmsg").textContent = `Imported ${Object.keys(cl).length} stamps.`;
      }).catch(() => (msg.textContent = "That file could not be read."));
      e.target.value = ""; // so choosing the same file again still imports it
    };
    $("#rst").onclick = () => {
      if (!confirm("Erase all stamps and move the train back to Platform 0?")) return;
      S = fresh(); save(); hud(); pagePass();
    };
  }

  // ───────────── Transitions ─────────────
  // Deeper (map → line → station) zooms in from where you tapped, going back zooms out,
  // and moves between pages or steps at the same level slide sideways.
  // Uses the View Transitions API when the browser has it; otherwise a CSS entry animation.
  addEventListener("pointerdown", (e) => {
    const r = view.getBoundingClientRect(), root = document.documentElement.style;
    root.setProperty("--ox", `${Math.round(e.clientX - r.left)}px`);
    root.setProperty("--oy", `${Math.round(e.clientY - r.top)}px`);
  }, true);
  const KINDS = ["zoom-in", "zoom-out", "swipe-left", "swipe-right"];
  function animate(target, kind, update) {
    if (reduced || !kind || !target) return update();
    const root = document.documentElement;
    if (document.startViewTransition) {
      root.dataset.vt = kind;
      target.style.viewTransitionName = "swap";
      const vt = document.startViewTransition(update);
      vt.ready.catch(() => {});
      vt.finished.catch(() => {}).then(() => { delete root.dataset.vt; target.style.viewTransitionName = ""; });
      return;
    }
    update();
    target.classList.remove(...KINDS.map((k) => "in-" + k));
    void target.offsetWidth;
    target.classList.add("in-" + kind);
  }
  view.addEventListener("animationend", (e) => { if (e.target === view || e.target.id === "stage") e.target.classList.remove(...KINDS.map((k) => "in-" + k)); });

  // Phone swipes: left = the page's "next" button, right = its "back" button.
  let touch = null;
  view.addEventListener("touchstart", (e) => {
    let el = e.target, scrolls = false;
    for (; el && el !== view; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) scrolls = true;
    touch = e.touches.length === 1 && !scrolls && !e.target.closest(".mapframe.zoomed, input, select")
      ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  }, { passive: true });
  view.addEventListener("touchend", (e) => {
    if (!touch) return;
    const t = e.changedTouches[0], dx = t.clientX - touch[0], dy = t.clientY - touch[1];
    touch = null;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const b = $(`[data-swipe="${dx < 0 ? "next" : "prev"}"]`, view);
    if (b && !b.disabled) b.click();
  }, { passive: true });

  // ───────────── Glossary popover ─────────────
  const pop = document.createElement("div");
  pop.id = "gloss";
  pop.setAttribute("role", "tooltip");
  pop.hidden = true;
  document.body.appendChild(pop);
  let popFor = null;
  function hidePop() { if (popFor) popFor.setAttribute("aria-expanded", "false"); pop.hidden = true; popFor = null; }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".gl");
    if (!b) { if (!e.target.closest("#gloss")) hidePop(); return; }
    if (popFor === b) return hidePop();
    hidePop();
    const [title, def] = GL[b.dataset.k];
    pop.innerHTML = `<b>${esc(title)}</b><span>${esc(def)}</span>`;
    pop.hidden = false;
    popFor = b;
    b.setAttribute("aria-expanded", "true");
    const r = b.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = `${Math.max(12, Math.min(scrollX + r.left + r.width / 2 - w / 2, scrollX + document.documentElement.clientWidth - w - 12))}px`;
    pop.style.top = `${scrollY + r.bottom + 8}px`;
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") hidePop(); });

  // ───────────── Router ─────────────
  const depth = (p) => (p === "s" || p === "page" || p === "central" ? 2 : p === "line" ? 1 : 0);
  let last = null;
  function kindFor(p, a) {
    if (!last) return null;
    const d = depth(p), ld = depth(last.p);
    if (d > ld) return "zoom-in";
    if (d < ld) return "zoom-out";
    if (p === last.p && a === last.a) return null;
    if (p === "line") return (lineByKey(a)?.n || 0) > (lineByKey(last.a)?.n || 0) ? "swipe-left" : "swipe-right";
    if (p === "s") return (BYID[a]?.idx || 0) > (BYID[last.a]?.idx || 0) ? "swipe-left" : "swipe-right";
    return p === "pass" ? "swipe-left" : "swipe-right";
  }
  // Content files a page needs before it can draw.
  const srcFor = (p, a) => (p === "s" ? [BYID[a]?.line.src, a === "central" && "mock"] : p === "page" ? [(M.pages || {})[a]] : p === "central" ? ["mock"] : []).filter(Boolean);
  let routeN = 0;
  async function route() {
    const [p, a] = location.hash.replace(/^#\/?/, "").split("/");
    hidePop();
    const n = ++routeN;
    stopTimer();
    try { await Promise.all(srcFor(p, a).map(need)); } catch (e) { /* the page shows a "not loaded" card */ }
    if (n !== routeN) return; // a newer navigation started while loading
    animate(view, kindFor(p, a), () => {
      $$(".nav a").forEach((l) => l.classList.toggle("on", l.dataset.r === (p === "pass" ? "pass" : p === "page" && a === "sheets" ? "sheets" : "map")));
      if (p === "line") pageLine(a);
      else if (p === "s") pageStation(a);
      else if (p === "pass") pagePass();
      else if (p === "page") pagePage(a);
      else if (p === "central") pageCentral(a);
      else pageMap();
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
      hud();
    });
    last = { p, a };
  }
  // Sticky things below the header (the mock exam bar, anchor targets) need its real height, which changes on phones.
  const topH = () => document.documentElement.style.setProperty("--toph", `${document.querySelector(".top").offsetHeight}px`);
  addEventListener("resize", topH);
  topH();
  window.__emapt = { Q, BYID, need }; // read-only handle for the automated tests
  addEventListener("hashchange", route);
  route();
})();
