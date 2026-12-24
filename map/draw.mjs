// Draws the profile as a small sea: one island for each project in ../atlas, and Moru swimming between them.
// Counts come from activity.json. Run: node map/draw.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const here = new URL("./", import.meta.url);
const vault = new URL("../atlas/", here);
const font = readFileSync(new URL("fredoka.woff2", here)).toString("base64"); // Fredoka, SIL Open Font License: fredoka-OFL.txt
const activity = JSON.parse(readFileSync(new URL("activity.json", here), "utf8"));

const key = (slug) => slug.split("/").pop();
const read = (file) => {
  const [, head, body] = readFileSync(new URL(file, vault), "utf8").split(/^---$/m);
  const field = (name) => head.match(new RegExp(`^${name}: (.+)$`, "m"))?.[1];
  const list = (name) => (field(name) ?? "[]").slice(1, -1).split(", ").filter(Boolean).map(key);
  return { id: key(field("slug")), title: field("title"), domain: field("domain") && key(field("domain")), dependsOn: list("dependencies"), text: body.trim().split("\n\n")[0] };
};
const folder = (name) => new Map(readdirSync(new URL(`${name}/`, vault)).filter((f) => f.endsWith(".md")).map((f) => read(`${name}/${f}`)).map((n) => [n.id, n]));
const groups = folder("domains"), islands = folder("capabilities");

const MAIN = "ontology-atlas";
const VOYAGE = [MAIN, "reactor", "looprelay", "framo", "dorandoran", "dockline", "shoot", "stark-bank", "grpc-server-example", "attunegraph", "muse-agent"];
const LAYOUTS = {
  wide: {
    w: 846, h: 500, unit: 9, card: { x: 500, y: 304, w: 318 }, title: [36, 60], boat: [68, 392], legend: [36, 477],
    at: { [MAIN]: [238, 222], reactor: [430, 220], looprelay: [430, 96], framo: [548, 96], dorandoran: [666, 100], dockline: [782, 100], shoot: [782, 220], "stark-bank": [666, 224], "grpc-server-example": [548, 222], attunegraph: [372, 402], "muse-agent": [206, 402] },
    clouds: [[336, 50, 0.8], [58, 150, 0.65], [462, 334, 0.55]],
  },
  narrow: {
    w: 390, h: 694, unit: 6.5, card: { x: 18, y: 539, w: 354 }, title: [24, 44], boat: [62, 280], legend: [24, 523],
    at: { [MAIN]: [160, 158], reactor: [326, 80], looprelay: [326, 174], framo: [326, 268], dorandoran: [198, 281], dockline: [66, 377], shoot: [198, 373], "stark-bank": [326, 368], "grpc-server-example": [326, 463], attunegraph: [198, 464], "muse-agent": [66, 464] },
    clouds: [[242, 40, 0.5], [40, 112, 0.5]],
  },
};
const THEMES = {
  day: { sea: "#c4e6f8", deep: "#cfecfa", shoal: "#e0f5fd", foam: "#ffffff", ink: "#33345c", soft: "#74769f", pill: "#ffffff", on: "#7a72ea", onInk: "#ffffff", card: "#ffffff", dot: "#ffffff", cloud: "#ffffff", drop: "#6f9cc4", night: 0, window: "#8fc7f2" },
  night: { sea: "#292a63", deep: "#2e3070", shoal: "#383b84", foam: "#7f86dd", ink: "#ffffff", soft: "#b9bcf0", pill: "#3c3f8c", on: "#ffd27a", onInk: "#33345c", card: "#34367c", dot: "#8b90e0", cloud: "#4c50a3", drop: "#14143c", night: 0.2, window: "#ffe08f" },
};
const SEASON = ["winter", "spring", "summer", "autumn"][Math.floor((Number(activity.drawn.slice(5, 7)) % 12) / 3)]; // redrawn daily, so it follows Seoul
const WINTER = SEASON === "winter";
const LEAF = { winter: ["#8fd0b4", "#a6dcc0"], spring: ["#ffb9cf", "#ffcbd9"], summer: ["#7ccf97", "#9adf9f"], autumn: ["#ffb56b", "#ffcf7d"] }[SEASON];
const C = { sand: "#ffeccb", sandSide: "#f5cfa5", grass: "#bfe9b6", grassSide: "#93d2a4", hill: "#d3f2c2", white: "#fffaf3", lilac: "#a59cf5", pink: "#ff9fae", butter: "#ffd67f", mint: "#7ed8c3", sky: "#8fc7ff", peach: "#ffc09a", wood: "#e0a878", stone: "#e4e2f0", snow: "#ffffff", dark: "#5c5a94" };
const GROUND = { dockline: ["#dcdff2", "#b7bbdd"], reactor: ["#d9d2f5", "#b5aae0"], dorandoran: ["#ffe0a8", "#f0bd84"], attunegraph: ["#b5ead9", "#85cdbd"] };

const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const hash = (text) => [...text].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

function wrap(text, max) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (lines[last] && lines[last].length + 1 + word.length > max) lines.push(word);
    else lines[last] += (lines[last] ? " " : "") + word;
  }
  return lines;
}

// Soft toy shapes on a 2:1 grid: x runs down to the right, y down to the left, z up. Light comes from the left.
function toys(u, c) {
  const tone = (color, dark = 0) => mix(mix(color, "#8a78cf", dark), "#3a2f9a", c.night);
  const xy = (x, y, z) => [r1((x - y) * u), r1(((x + y) * u) / 2 - z * u)];
  const pt = (...p) => xy(...p).join(" ");
  const poly = (fill, points, soft = 2) => `<path fill="${fill}" stroke="${fill}" stroke-width="${soft}" stroke-linejoin="round" d="M${points.map((p) => pt(...p)).join("L")}z"/>`;
  const oval = (fill, x, y, z, r, extra = "") => { const [a, b] = xy(x, y, z); return `<ellipse cx="${a}" cy="${b}" rx="${r1(r * u * 1.414)}" ry="${r1(r * u * 0.707)}" fill="${fill}" ${extra}/>`; };
  const shade = (x, y, z, r) => oval("#5a4fa8", x + r * 0.35, y - r * 0.2, z, r * 1.12, 'fill-opacity=".16"');
  const glow = (x, y, z, r) => (c.night ? oval("#ffe08f", x, y, z, r, 'fill-opacity=".22"') : "");
  const box = (color, x, y, z, w, d, h, soft = 2.5) =>
    poly(tone(color, 0.1), [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], soft) +
    poly(tone(color, 0.27), [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], soft) +
    poly(tone(color), [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], soft);
  // A round pillar that may narrow towards the top.
  const drum = (color, x, y, z, r, h, top = r, lid = color) => {
    const [a, b] = xy(x, y, z), R = r1(r * u * 1.414), T = r1(top * u * 1.414), H = r1(h * u), k = 0.35, e = Math.sqrt(1 - k * k) / 2;
    return `<path fill="${tone(color, 0.05)}" d="M${r1(a - R)} ${b}A${R} ${R / 2} 0 0 0 ${r1(a + R)} ${b}L${r1(a + T)} ${r1(b - H)}H${r1(a - T)}z"/>` +
      `<path fill="${tone(color, 0.24)}" d="M${r1(a + R * k)} ${r1(b + R * e)}A${R} ${R / 2} 0 0 0 ${r1(a + R)} ${b}L${r1(a + T)} ${r1(b - H)}L${r1(a + T * k)} ${r1(b - H + T * e)}z"/>` +
      `<ellipse cx="${a}" cy="${r1(b - H)}" rx="${T}" ry="${r1(T / 2)}" fill="${tone(lid)}"/>`;
  };
  const dome = (color, x, y, z, r, h, gloss = true) => {
    const [a, b] = xy(x, y, z), R = r1(r * u * 1.414), H = r1(h * u * 1.33 + R * 0.1);
    return `<path fill="${tone(color)}" d="M${r1(a - R)} ${b}A${R} ${R / 2} 0 0 0 ${r1(a + R)} ${b}C${r1(a + R)} ${r1(b - H)} ${r1(a - R)} ${r1(b - H)} ${r1(a - R)} ${b}z"/>` +
      `<path fill="${tone(color, 0.2)}" d="M${r1(a + R * 0.2)} ${r1(b + R * 0.49)}A${R} ${R / 2} 0 0 0 ${r1(a + R)} ${b}C${r1(a + R)} ${r1(b - H * 0.62)} ${r1(a + R * 0.55)} ${r1(b - H * 0.72)} ${r1(a + R * 0.42)} ${r1(b - H * 0.69)}C${r1(a + R * 0.75)} ${r1(b - H * 0.3)} ${r1(a + R * 0.6)} ${r1(b + R * 0.2)} ${r1(a + R * 0.2)} ${r1(b + R * 0.49)}z"/>` +
      (gloss ? `<ellipse cx="${r1(a - R * 0.45)}" cy="${r1(b - H * 0.42)}" rx="${r1(R * 0.16)}" ry="${r1(R * 0.24)}" transform="rotate(28 ${r1(a - R * 0.45)} ${r1(b - H * 0.42)})" fill="#fff" fill-opacity="${c.night ? 0.25 : 0.55}"/>` : "");
  };
  const cone = (color, x, y, z, r, h) => {
    const [a, b] = xy(x, y, z), R = r1(r * u * 1.414), H = r1(h * u), t = R * 0.16;
    return `<path fill="${tone(color)}" d="M${r1(a - R)} ${b}A${R} ${R / 2} 0 0 0 ${r1(a + R)} ${b}L${r1(a + t)} ${r1(b - H)}Q${a} ${r1(b - H - 4)} ${r1(a - t)} ${r1(b - H)}z"/><path fill="${tone(color, 0.2)}" d="M${r1(a + R * 0.25)} ${r1(b + R * 0.48)}A${R} ${R / 2} 0 0 0 ${r1(a + R)} ${b}L${r1(a + t)} ${r1(b - H)}z"/>`;
  };
  const ball = (color, x, y, z, r) => {
    const [a, b] = xy(x, y, z), R = r1(r * u);
    return `<circle cx="${a}" cy="${b}" r="${R}" fill="${tone(color, 0.18)}"/><path fill="${tone(color)}" d="M${r1(a - R)} ${b}A${R} ${R} 0 0 1 ${r1(a + R * 0.75)} ${r1(b - R * 0.66)}A${r1(R * 1.25)} ${r1(R * 1.25)} 0 0 1 ${r1(a - R * 0.5)} ${r1(b + R * 0.86)}A${R} ${R} 0 0 1 ${r1(a - R)} ${b}z"/><circle cx="${r1(a - R * 0.4)}" cy="${r1(b - R * 0.4)}" r="${r1(R * 0.18)}" fill="#fff" fill-opacity="${c.night ? 0.3 : 0.65}"/>`;
  };
  const roof = (color, x, y, z, w, d, h) =>
    poly(tone(color), [[x - 0.2, y + d + 0.2, z], [x + w + 0.2, y + d + 0.2, z], [x + w + 0.2, y + d / 2, z + h], [x - 0.2, y + d / 2, z + h]], 4) +
    (WINTER ? poly(tone(C.snow), [[x - 0.15, y + d * 0.72, z + h * 0.62], [x + w * 0.35, y + d * 0.84, z + h * 0.4], [x + w * 0.7, y + d * 0.72, z + h * 0.62], [x + w + 0.15, y + d * 0.8, z + h * 0.46], [x + w + 0.2, y + d / 2, z + h], [x - 0.2, y + d / 2, z + h]], 4) : "");
  const pane = (x, y, z, w, h) => poly(c.window, [[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]], 1.6);
  const house = (color, x, y, z, w = 2.2, d = 2, h = 1.5) => shade(x + w / 2, y + d / 2, z, w * 0.62) + glow(x + w * 0.4, y + d + 0.5, z, w * 0.55) + box(C.white, x, y, z, w, d, h) +
    poly(tone(C.white, 0.27), [[x + w, y, z + h], [x + w, y + d, z + h], [x + w, y + d / 2, z + h + d * 0.55]]) + pane(x + w * 0.16, y + d + 0.03, z + 0.55, w * 0.26, 0.6) + poly(tone(color, 0.15), [[x + w * 0.58, y + d + 0.03, z + 0.1], [x + w * 0.84, y + d + 0.03, z + 0.1], [x + w * 0.84, y + d + 0.03, z + 1.05], [x + w * 0.58, y + d + 0.03, z + 1.05]], 1.6) + roof(color, x, y, z + h, w, d, d * 0.55);
  const tree = (x, y, z, k = 1, leaf = 0) => shade(x, y, z, 0.6 * k) + drum(C.wood, x, y, z, 0.13 * k, 0.8 * k) + ball(LEAF[leaf], x, y, z + 1.45 * k, 0.85 * k) + (WINTER ? cap(x, y, z + 1.45 * k, 0.85 * k) : "");
  const cap = (x, y, z, r) => { const [a, b] = xy(x, y, z), R = r * u; return `<path fill="${tone(C.snow)}" d="M${r1(a - R * 0.88)} ${r1(b - R * 0.46)}A${r1(R)} ${r1(R)} 0 0 1 ${r1(a + R * 0.88)} ${r1(b - R * 0.46)}Q${r1(a + R * 0.6)} ${r1(b - R * 0.1)} ${r1(a + R * 0.3)} ${r1(b - R * 0.42)}Q${a} ${r1(b - R * 0.08)} ${r1(a - R * 0.32)} ${r1(b - R * 0.42)}Q${r1(a - R * 0.6)} ${r1(b - R * 0.15)} ${r1(a - R * 0.88)} ${r1(b - R * 0.46)}z"/>`; };
  const pine = (x, y, z, k = 1) => shade(x, y, z, 0.6 * k) + drum(C.wood, x, y, z, 0.13 * k, 0.6 * k) + cone(LEAF[0], x, y, z + 0.5 * k, 0.72 * k, 1.5 * k) + cone(LEAF[1], x, y, z + 1.2 * k, 0.56 * k, 1.3 * k) + (WINTER ? cone(C.snow, x, y, z + 1.95 * k, 0.32 * k, 0.6 * k) : "");
  const puffs = (x, y, z, k = 1) => { const [a, b] = xy(x, y, z); return `<g transform="translate(${a} ${b})" fill="${c.night ? "#8f94e4" : "#ffffff"}">${[0, 1, 2].map((i) => `<circle class="puff" style="animation-delay:${r1(-i * 1.4)}s" r="${r1(k * u * 0.5)}"/>`).join("")}</g>`; };
  // A pebble: a smooth closed coast, given a thickness.
  const coast = (id, size, z) => {
    const seed = hash(id) % 100, points = Array.from({ length: 24 }, (_, i) => {
      const turn = (i / 24) * Math.PI * 2, far = size * (1 + 0.05 * Math.sin(turn * 2 + seed) + 0.035 * Math.sin(turn * 3 + seed * 1.7));
      return xy(far * Math.cos(turn), far * Math.sin(turn), z);
    });
    const middle = (p, q) => `${r1((p[0] + q[0]) / 2)} ${r1((p[1] + q[1]) / 2)}`;
    return { points, d: `M${middle(points[23], points[0])}${points.map((p, i) => `Q${p.join(" ")} ${middle(p, points[(i + 1) % 24])}`).join("")}z` };
  };
  const pebble = (id, size, z, h, top, side) => {
    const low = coast(id, size, z), high = coast(id, size, z + h), xs = low.points.map((p) => p[0]);
    const L = low.points[xs.indexOf(Math.min(...xs))], R = low.points[xs.indexOf(Math.max(...xs))], up = r1(h * u);
    return `<path fill="${tone(side)}" d="${low.d}M${L[0] + 0.8} ${L[1]}V${r1(L[1] - up)}H${R[0] - 0.8}V${R[1]}z"/><path fill="${tone(top)}" d="${high.d}"/>`;
  };
  return { k: u / 10, tone, xy, pt, poly, oval, shade, glow, box, drum, dome, cone, ball, roof, pane, house, tree, pine, puffs, coast, pebble };
}

const TOP = 1.25; // height of the grass
const LANDMARKS = {
  [MAIN]: (t) => {
    const H = TOP + 0.8, stripes = [0, 1, 2, 3, 4];
    return t.tree(-6, -2.6, TOP, 1.1) + t.pebble("knoll", 4.6, TOP, 0.8, C.hill, C.grassSide) + t.pine(-3, -2.6, H, 1.25) + t.pine(-1.8, -3.6, H, 1) + t.tree(2.6, -2.8, H, 0.95, 1) +
      t.shade(0, 0, H, 2) + t.drum(C.stone, 0, 0, H, 1.75, 0.5) + stripes.map((i) => t.drum(i % 2 ? C.pink : C.white, 0, 0, H + 0.5 + i * 1.65, 1.4 - i * 0.11, 1.65, 1.29 - i * 0.11)).join("") +
      t.poly(t.tone(C.lilac, 0.1), [[0.35, 1.25, H + 0.6], [0.95, 1, H + 0.6], [0.95, 1, H + 1.7], [0.35, 1.25, H + 1.7]], 3) + t.pane(-0.2, 1.05, H + 4.4, 0.5, 0.6) + t.pane(-0.1, 0.9, H + 7.4, 0.45, 0.55) +
      t.drum(C.lilac, 0, 0, H + 8.75, 1.25, 0.35) + t.drum(C.butter, 0, 0, H + 9.1, 0.72, 1.2) + t.dome(C.lilac, 0, 0, H + 10.3, 0.95, 0.9) + t.ball(C.butter, 0, 0, H + 11.75, 0.22) +
      t.house(C.butter, 5, -2.9, TOP, 2, 1.8, 1.3) + t.house(C.pink, 4, 0.6, TOP, 2.5, 2.2, 1.6) + "" + t.tree(6.6, -1.6, TOP, 1) + t.tree(4.8, 3.8, TOP, 0.85, 1) + t.pine(-5.4, 0.4, TOP, 1) +
      "";
  },
  reactor: (t) => {
    const tower = (x, y, k) => t.shade(x, y, TOP, 1.1 * k) + t.drum(C.white, x, y, TOP, 1.05 * k, 1.5 * k, 0.72 * k) + t.drum(C.white, x, y, TOP + 1.5 * k, 0.72 * k, 1.1 * k, 0.86 * k) + t.drum(C.pink, x, y, TOP + 2.6 * k, 0.88 * k, 0.45 * k, 0.94 * k, C.dark) + t.puffs(x, y, TOP + 3.3 * k, k);
    return tower(-0.9, -1.7, 1.15) + tower(1.7, -1.1, 0.9) + t.tree(2.9, 0.8, TOP, 0.7);
  },
  looprelay: (t) => t.pine(-2.2, -1.2, TOP, 0.95) + t.shade(0.6, -0.9, TOP, 1) + t.drum(C.stone, 0.6, -0.9, TOP, 1.05, 0.35) + t.drum(C.white, 0.6, -0.9, TOP + 0.35, 0.42, 3.4, 0.2) + t.dome(C.sky, 0.6, -0.9, TOP + 0.35, 0.85, 0.75) + t.ball(C.pink, 0.6, -0.9, TOP + 4.1, 0.42) +
    [1, 1.6].map((r, i) => t.oval("none", 0.6, -0.9, TOP + 4.1, r, `class="ping" style="animation-delay:${-i * 1.1}s" stroke="${t.tone(C.pink)}" stroke-width="2.5"`)).join("") + t.tree(2.6, 0.7, TOP, 0.75, 1),
  "muse-agent": (t) => t.tree(-2, -1.5, TOP, 0.9) + t.shade(0.6, -0.7, TOP, 1.4) + t.glow(0.5, 0.9, TOP, 1.2) + t.drum(C.white, 0.6, -0.7, TOP, 0.95, 1.5, 0.85) + t.poly(t.tone(C.wood), [[0.5, 0.45, TOP + 0.05], [1.05, 0.2, TOP + 0.05], [1.05, 0.2, TOP + 1], [0.5, 0.45, TOP + 1]], 3) + t.pane(-0.3, 0.3, TOP + 0.6, 0.4, 0.5) +
    t.dome(C.pink, 0.6, -0.7, TOP + 1.4, 1.65, 1.75, false) + [[-0.35, 0.35, 2.05, 0.2], [0.75, 0.5, 1.9, 0.24], [0.2, -0.3, 3, 0.2], [1.7, -0.3, 2.2, 0.17]].map(([x, y, z, r]) => t.oval(t.tone(C.snow), x, y, TOP + z, r)).join("") + t.tree(2.9, 0.3, TOP, 0.6, 1),
  attunegraph: (t) => {
    const rod = (a, b) => `<path d="M${t.pt(...a)}L${t.pt(...b)}" stroke="${t.tone(C.white, 0.08)}" stroke-width="5" stroke-linecap="round"/>`, A = [-1.3, -1.3, TOP + 2.5], B = [1.9, -1.3, TOP + 3.2], D = [0.9, 0.4, TOP + 1.3];
    return t.pine(-2.4, 0, TOP, 0.75) + t.shade(-1.3, -1.3, TOP, 0.6) + t.shade(1.9, -1.3, TOP, 0.6) + t.shade(0.9, 0.4, TOP, 0.6) + t.drum(C.white, -1.3, -1.3, TOP, 0.2, 2) + t.drum(C.white, 1.9, -1.3, TOP, 0.2, 2.6) + rod(A, B) + rod(A, D) + rod(B, D) + t.ball(C.lilac, ...A, 0.85) + t.ball(C.butter, ...B, 0.75) + t.ball(C.pink, ...D, 0.7);
  },
  framo: (t) => t.tree(-2.3, -1.4, TOP, 0.85) + t.shade(0.6, -0.8, TOP, 1.5) + t.drum(C.wood, -0.9, -0.9, TOP, 0.12, 1) + t.drum(C.wood, 2, -0.9, TOP, 0.12, 1) + t.box(C.lilac, -1.5, -1.2, TOP + 0.9, 4, 0.35, 2.7, 5) + t.poly(t.tone(C.white), [[-1.2, -0.8, TOP + 1.2], [2.2, -0.8, TOP + 1.2], [2.2, -0.8, TOP + 3.3], [-1.2, -0.8, TOP + 3.3]], 3) +
    [[C.pink, 0.8], [C.butter, 1.3], [C.mint, 1.7]].map(([color, h], i) => t.poly(color, [[-0.75 + i, -0.78, TOP + 1.4], [-0.25 + i, -0.78, TOP + 1.4], [-0.25 + i, -0.78, TOP + 1.4 + h], [-0.75 + i, -0.78, TOP + 1.4 + h]], 2.5)).join("") + [0, 1].map((i) => t.shade(0.7 + i * 1.5, 1, TOP, 0.35) + t.drum([C.pink, C.sky][i], 0.7 + i * 1.5, 1, TOP, 0.36, 0.45)).join(""),
  dorandoran: (t) => t.tree(-2.2, -1.6, TOP, 0.85, 1) + t.shade(0, -1.7, TOP, 1.4) + t.cone(C.white, 0, -1.7, TOP, 1.35, 2.9) + (() => { const [a, b] = t.xy(0, -1.7, TOP), R = 1.35 * 1.414; const k = t.xy(1, 0, 0)[0]; return `<path fill="${t.tone(C.pink)}" d="M${r1(a - R * k * 0.55)} ${r1(b + R * k * 0.41)}Q${r1(a - R * k * 0.3)} ${r1(b + R * k * 0.5)} ${a} ${r1(b + R * k * 0.5)}L${a} ${r1(b - 2.95 * k)}z"/>`; })() + t.ball(C.butter, 0, -1.7, TOP + 3.1, 0.18) +
    t.glow(1.5, 0.3, TOP, 1.6) + t.drum(C.wood, 0.4, 1.1, TOP, 0.32, 0.45) + t.drum(C.wood, 3, 0, TOP, 0.32, 0.45) + t.drum(C.stone, 1.6, 0.3, TOP, 0.6, 0.18) + (() => { const [a, b] = t.xy(1.6, 0.3, TOP + 0.2); return `<g transform="translate(${a} ${b}) scale(${t.k})"><g class="fire"><path fill="#ff9d6b" d="M-7 0C-11 -9 -3 -12 -2 -22C5 -17 10 -8 7 0Q0 5 -7 0z"/><path fill="#ffe08f" d="M-3.5 1C-5 -5 0 -7 0 -12C4 -8 5 -3 3.500 1Q0 3 -3.500 1z"/></g></g>`; })(),
  dockline: (t) => t.shade(-0.9, -1.3, TOP, 1.5) + t.box(C.pink, -2, -2, TOP, 2.2, 1.1, 1) + t.box(C.sky, -2, -2, TOP + 1.1, 2.2, 1.1, 1) + t.box(C.butter, -1.8, -0.6, TOP, 2, 1.1, 1) + t.shade(2.2, -1.3, TOP, 0.6) + t.drum(C.white, 2.2, -1.3, TOP, 0.34, 3.9) + t.box(C.lilac, 1.9, -1.9, TOP + 3.9, 0.6, 4, 0.5, 3) + t.ball(C.pink, 2.2, -1.3, TOP + 4.8, 0.4) +
    `<g class="sway"><path d="M${t.pt(2.2, 1.5, TOP + 3.9)}L${t.pt(2.2, 1.5, TOP + 2.7)}" stroke="${t.tone(C.dark)}" stroke-width="1.6"/>${t.box(C.mint, 1.5, 1.05, TOP + 1.8, 1.4, 0.9, 0.85)}</g>`,
  shoot: (t) => {
    const says = (x, y, z, color) => { const [a, b] = t.xy(x, y, z); return `<g transform="translate(${a} ${b}) scale(${t.k})"><path fill="${t.tone(color)}" d="M-11 -20h22a7 7 0 0 1 7 7v5a7 7 0 0 1 -7 7h-9l-6 7v-7h-7a7 7 0 0 1 -7 -7v-5a7 7 0 0 1 7 -7z"/><circle cx="-7.500" cy="-10.500" r="2.300" fill="#fff"/><circle cy="-10.500" r="2.300" fill="#fff"/><circle cx="7.500" cy="-10.500" r="2.300" fill="#fff"/></g>`; };
    return t.house(C.sky, -1.7, -2.4, TOP, 1.9, 1.7, 1.2) + t.house(C.pink, 1.2, -0.7, TOP, 1.9, 1.7, 1.2) + `<g class="say1">${says(-1, -1.6, TOP + 3, C.sky)}</g><g class="say2">${says(2.2, 0, TOP + 3, C.pink)}</g>`;
  },
  "stark-bank": (t) => t.shade(0.6, -0.7, TOP, 1.7) + t.box(C.stone, -1.5, -2.2, TOP, 3.9, 3, 0.3, 4) + t.box(C.white, -1, -1.9, TOP + 0.3, 2.9, 1.8, 1.7) + t.pane(0.2, -0.05, TOP + 0.4, 0.7, 1.2) + [-0.95, 0.05, 1.05, 2.05].map((x) => t.drum(C.white, x, 0.4, TOP + 0.3, 0.2, 1.75)).join("") + t.box(C.stone, -1.4, -2, TOP + 2.05, 3.7, 2.7, 0.3, 4) + t.roof(C.butter, -1.3, -1.9, TOP + 2.4, 3.5, 2.5, 1.1) +
    (() => { const [a, b] = t.xy(0.45, -0.65, TOP + 5); return `<g transform="translate(${a} ${b}) scale(${t.k})"><g class="coin"><circle r="8" fill="#f0b64f"/><circle r="5.500" fill="#ffd67f"/><path d="M0 -3v6" stroke="#f0b64f" stroke-width="2.200" stroke-linecap="round"/></g></g>`; })(),
  "grpc-server-example": (t) => {
    const keep = (x, y, h, color) => t.shade(x, y, TOP, 0.9) + t.glow(x, y + 1, TOP, 0.9) + t.drum(C.white, x, y, TOP, 0.82, h, 0.76) + t.pane(x - 0.25, y + 0.75, TOP + h - 0.9, 0.45, 0.6) + t.cone(color, x, y, TOP + h, 1.05, 1.7) + t.ball(C.butter, x, y, TOP + h + 1.85, 0.16);
    return keep(-1.2, -1.6, 2.7, C.lilac) + t.box(C.peach, -0.5, -1.7, TOP + 1.2, 1.9, 0.6, 0.35, 4) + keep(1.9, -1.2, 2.1, C.mint) + t.tree(2.9, 0.9, TOP, 0.65);
  },
};
// What Moru holds or wears at each stop.
const hat = `<path fill="#ffd67f" d="M-9 -32C-8 -43 13 -43 15 -31z"/><path d="M-12 -31.500H18" stroke="#f0b64f" stroke-width="3" stroke-linecap="round"/>`;
const PROPS = {
  [MAIN]: `<g transform="rotate(-6 24 -6)"><path fill="#fffaf3" stroke="#a59cf5" stroke-width="1.500" stroke-linejoin="round" d="M14 -13l7 3l7 -3l7 3v13l-7 -3l-7 3l-7 -3z"/><path d="M18 -5l5 -2l4 3l5 -3" fill="none" stroke="#ff9fae" stroke-width="1.800" stroke-linecap="round"/></g>`,
  reactor: hat, dockline: hat,
  looprelay: `<path fill="#5c5a94" d="M18 -13h15a2 2 0 0 1 2 2v9h-19v-9a2 2 0 0 1 2 -2z"/><path fill="#8fe0ff" d="M19 -10.500h13v6h-13z"/><path fill="#a59cf5" d="M13 -2h25v3h-25z"/>`,
  framo: `<path d="M20 -6L36 -22" stroke="#e0a878" stroke-width="2.500" stroke-linecap="round"/><circle cx="36.500" cy="-22.500" r="2.600" fill="#ff9fae"/>`,
  dorandoran: `<path d="M20 -5L38 -15" stroke="#c98f62" stroke-width="2" stroke-linecap="round"/><rect x="34" y="-21" width="8" height="8" rx="3" fill="#fffaf3" stroke="#f3dcc4"/>`,
  shoot: `<path class="beat" fill="#ff8ba0" d="M29 -20c-3 -6 -11 -3 -8 3c1 3 5 5 8 8c3 -3 7 -5 8 -8c3 -6 -5 -9 -8 -3z"/>`,
  "stark-bank": `<circle cx="28" cy="-7" r="7" fill="#f0b64f"/><circle cx="28" cy="-7" r="4.600" fill="#ffd67f"/>`,
  "grpc-server-example": `<path d="M27 2V-24" stroke="#fffaf3" stroke-width="2.500" stroke-linecap="round"/><path fill="#7ed8c3" d="M28 -24l13 4.500l-13 4.500z"/>`,
  attunegraph: `<path d="M22 -2l6 -7" stroke="#e0a878" stroke-width="3.500" stroke-linecap="round"/><circle cx="32" cy="-14" r="6.500" fill="#dff5ff" fill-opacity=".8" stroke="#a59cf5" stroke-width="2.500"/>`,
  "muse-agent": `<path fill="#ff9fae" d="M15 -11q6 -3 11 0q6 -3 11 0v12q-6 -3 -11 0q-5 -3 -11 0z"/><path fill="#fffaf3" d="M17 -12q5 -2 9 1v10q-4 -3 -9 -1zM35 -12q-5 -2 -9 1v10q4 -3 9 -1z"/>`,
};

function draw(layout, c) {
  const { w, h, unit, card, title, boat, legend, clouds, at } = layout;
  const t = toys(unit, c), sizeOf = (id) => (id === MAIN ? 9 : 4.1);
  for (const id of islands.keys()) if (!at[id] || !LANDMARKS[id] || !PROPS[id] || !VOYAGE.includes(id)) throw new Error(`${id} needs a place in LAYOUTS, a LANDMARK, a PROP and a stop in VOYAGE`);
  const place = ([x, y], what, extra = "") => `<g transform="translate(${x} ${y})" ${extra}>${what}</g>`;

  const water = [...islands.keys()].map((id) => place(at[id], `<path fill="${c.deep}" d="${t.coast(id, sizeOf(id) + 2, 0).d}"/><path fill="${c.shoal}" d="${t.coast(id, sizeOf(id) + 1.1, 0).d}"/><path class="foam" fill="none" stroke="${c.foam}" stroke-width="2.500" d="${t.coast(id, sizeOf(id) + 0.5, 0).d}"/>`)).join("");
  const land = [...islands.keys()].sort((a, b) => at[a][1] - at[b][1]).map((id) => {
    const size = sizeOf(id), [top, side] = GROUND[id] ?? [C.grass, C.grassSide], [fx, fy] = t.xy(...(id === MAIN ? [-4.6, 3.4] : [-3, 0.6]), TOP);
    const drift = (hash(id) % 7) * 0.12;
    const snow = WINTER ? [[2.35 + drift, 0.62, 0.17], [2.7 + drift, 0.66, 0.2], [3.05 + drift, 0.62, 0.15], [1.2 - drift, 0.62, 0.13], [0.95 - drift, 0.66, 0.1], [1.75, 0.3, 0.05], [2.1, 0.22, 0.035]].map(([turn, far, r]) => t.oval(t.tone("#f3fbff"), Math.cos(turn) * far * size, Math.sin(turn) * far * size, TOP + 0.01, r * size)).join("") : [[-0.2, 0.5], [0.05, 0.62], [0.5, 0.42], [-0.45, 0.2]].map(([x, y], i) => t.oval(t.tone([C.white, LEAF[1], C.butter, C.white][i]), x * size, y * size, TOP + 0.01, 0.16)).join("");
    const flag = activity.repos[id].changed ? place([fx, fy], `<g transform="scale(${t.k})"><path d="M0 0V-34" stroke="${t.tone(C.white)}" stroke-width="3" stroke-linecap="round"/><path class="wave" fill="${C.mint}" d="M1.500 -34Q9 -38 14 -33T26 -32V-20Q20 -17 14 -21T1.500 -21z"/></g>`) : "";
    return place(at[id], t.pebble(id, size, 0, 0.6, C.sand, C.sandSide) + t.pebble(id, size - 0.65, 0.6, TOP - 0.6, top, side) + snow + LANDMARKS[id](t) + flag + (id === MAIN ? pier() : ""));
  }).join("\n");

  // The pier: one stack for each of the last seven full days of merged changes.
  function pier() {
    const days = activity.merged, most = Math.max(1, ...days.map((d) => d.count)), step = 1.62, start = 8.2;
    const stacks = days.map(({ day, count }, i) => {
      const y = start + 1.6 + step * (days.length - 1 - i), tall = 0.3 + (count / most) * 4, [a, b] = t.xy(0, y, 0.75 + tall), [p, q] = t.xy(1.5, y, 0.3);
      return { solid: t.drum([C.lilac, C.pink, C.butter, C.mint, C.sky, C.peach, C.lilac][i], 0, y, 0.75, 0.52, tall), text: `<text x="${a}" y="${r1(b - 9)}" text-anchor="middle" font-size="11" font-weight="500" fill="${c.ink}">${count}</text><text x="${p}" y="${r1(q + 8)}" text-anchor="middle" font-size="10" font-weight="600" fill="${c.soft}">${new Date(day).toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" })}</text>` };
    });
    return [2, 6].map((i) => t.drum(C.wood, 0.7, start + 1 + i * step, -0.4, 0.14, 0.8)).join("") + t.box(C.wood, -0.95, start, 0.4, 1.9, step * 7 + 1.4, 0.35, 4) + [...stacks].reverse().map((k) => k.solid).join("") + (w > 500 ? stacks.map((k) => k.text).join("") : "");
  }

  // Moru's voyage: rest, hop in, swim, hop out.
  const stand = (id) => (id === MAIN ? [at[id][0] - 3.7 * unit, at[id][1] + 3.3 * unit] : [at[id][0] - 1.9 * unit, at[id][1] + 0.8 * unit]);
  const HOP = 0.55, SPEED = 95, STAY = 4, track = [], stops = [], splashes = [];
  let now = 0;
  VOYAGE.forEach((id, i) => {
    stops.push({ id, from: now, to: now + STAY });
    track.push([now, ...stand(id), 1, "rest"]);
    now += STAY;
    const next = VOYAGE[(i + 1) % VOYAGE.length], [ax, ay] = stand(id), [bx, by] = stand(next), long = Math.hypot(bx - ax, by - ay), face = bx >= ax ? 1 : -1, ux = (bx - ax) / long, uy = (by - ay) / long;
    const out = (sizeOf(id) + 1.6) * unit * (id === MAIN && ux > 0 ? 1.75 : 1.15), back = (sizeOf(next) + 1.6) * unit * 0.95;
    // The far side of an island is hidden by what stands on it, so Moru uses the beach at the side there.
    const beach = (place) => [at[place][0] + (sizeOf(place) + 1.6) * unit * (at[place][0] < w / 4 ? 1.25 : -1.25), at[place][1] + unit];
    const from = uy < -0.4 ? beach(id) : [ax + ux * out, ay + uy * out * 0.85], to = uy > 0.4 ? beach(next) : [bx - ux * back, by - uy * back * 0.85];
    const hop = (p, q) => { for (let k = 0; k < 8; k++) track.push([now + (HOP * k) / 8, p[0] + ((q[0] - p[0]) * k) / 8, p[1] + ((q[1] - p[1]) * k) / 8 - 34 * Math.sin((Math.PI * k) / 8), face, "hop"]); now += HOP; };
    hop([ax, ay], from);
    splashes.push(now);
    const swim = Math.max(0.6, Math.hypot(to[0] - from[0], to[1] - from[1]) / SPEED);
    for (let k = 0; k < 6; k++) track.push([now + (swim * k) / 6, from[0] + ((to[0] - from[0]) * k) / 6, from[1] + ((to[1] - from[1]) * k) / 6, face, "swim"]);
    now += swim;
    splashes.push(now - 0.1);
    hop(to, [bx, by]);
  });
  const total = now;
  track.push([total, ...stand(MAIN), 1, "rest"]);

  const pct = (when) => `${Math.round((when / total) * 1e5) / 1e3}%`;
  const steps = (points) => points.map(([when, on]) => `${pct(when)}{visibility:${on ? "visible" : "hidden"}}`).join("");
  const span = (from, to) => steps(from ? [[0, 0], [from, 1], [to, 0], [total, 0]] : [[0, 1], [to, 0], [total, 0]]);
  const during = (mode) => steps(track.map((p) => [p[0], p[4] === mode]).filter((p, i, all) => !i || i === all.length - 1 || all[i - 1][1] !== p[1]));
  const put = (x, y) => `translate(${r1(x)}px,${r1(y)}px)`;
  const loop = `${r1(total)}s`;
  const css = [
    `@font-face{font-family:Fredoka;font-weight:400 600;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:Fredoka,ui-rounded,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}`,
    `.a{animation-duration:${loop};animation-iteration-count:infinite;animation-timing-function:step-end;visibility:hidden}.a.s{visibility:visible}`,
    `.w{animation:w ${loop} linear infinite;transform:${put(...stand(MAIN))}}@keyframes w{${track.map(([when, x, y]) => `${pct(when)}{transform:${put(x, y)}}`).join("")}}`,
    `.f{animation:f ${loop} step-end infinite}@keyframes f{${track.map(([when, , , d]) => `${pct(when)}{transform:scaleX(${d})}`).join("")}}`,
    `.land{animation-name:land}@keyframes land{${during("rest")}}.air{animation-name:air}@keyframes air{${during("hop")}}.swim{animation-name:swim}@keyframes swim{${during("swim")}}`,
    `.splash{animation-name:splash}@keyframes splash{${steps([[0, 0], ...splashes.flatMap((when) => [[when, 1], [when + 0.35, 0]]), [total, 0]])}}`,
    `.squish{animation:squish 1.6s ease-in-out infinite}@keyframes squish{0%,100%{transform:scale(1,1)}50%{transform:scale(1.04,.95)}}`,
    `.bob{animation:bob 1s ease-in-out infinite alternate}@keyframes bob{from{transform:rotate(-3deg)}to{transform:translateY(2.500px) rotate(3deg)}}`,
    `.blink{animation:blink 3.4s step-end infinite;transform-box:fill-box;transform-origin:50% 50%}@keyframes blink{0%{transform:scaleY(1)}92%{transform:scaleY(.12)}96%,100%{transform:scaleY(1)}}`,
    `.foam{animation:foam 3s ease-in-out infinite alternate}@keyframes foam{from{opacity:.35}to{opacity:1}}`,
    `.puff{animation:puff 4.2s linear infinite;opacity:0}@keyframes puff{0%{transform:scale(.4);opacity:0}15%{opacity:.95}100%{transform:translate(10px,-26px) scale(1.5);opacity:0}}`,
    `.ping{animation:ping 2.2s ease-out infinite;transform-box:fill-box;transform-origin:50% 50%}@keyframes ping{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.3);opacity:0}}`,
    `.fire{animation:fire .8s ease-in-out infinite alternate}@keyframes fire{from{transform:scale(1,1)}to{transform:scale(.9,1.14)}}`,
    `.say1{animation:say 4s ease-in-out infinite}.say2{animation:say 4s ease-in-out -2s infinite}@keyframes say{0%,45%{opacity:1}55%,92%{opacity:0}100%{opacity:1}}`,
    `.coin{animation:coin 3s ease-in-out infinite}@keyframes coin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.15)}}.beat{animation:beat .9s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 50%}@keyframes beat{to{transform:scale(1.18)}}`,
    `.sway{animation:sway 2.6s ease-in-out infinite alternate}@keyframes sway{from{transform:translateY(-3px)}to{transform:translateY(4px)}}.ship{animation:ship 2.4s ease-in-out infinite alternate}@keyframes ship{from{transform:rotate(-2deg)}to{transform:translateY(2px) rotate(2deg)}}`,
    `.drift{animation:drift 14s ease-in-out infinite alternate}@keyframes drift{from{transform:translateX(-9px)}to{transform:translateX(9px)}}.wave{animation:wave 1.4s ease-in-out infinite alternate}@keyframes wave{from{transform:skewY(-3deg)}to{transform:skewY(4deg)}}`,
    `.twinkle{animation:twinkle 2.8s ease-in-out infinite alternate}@keyframes twinkle{from{opacity:.25}to{opacity:1}}.beam{animation:beam 11s linear infinite}@keyframes beam{to{transform:rotate(360deg)}}`,
  ];
  stops.forEach(({ from, to }, i) => css.push(`.n${i}{animation-name:n${i}}@keyframes n${i}{${span(from, to)}}.c${i}{animation-name:c${i}}@keyframes c${i}{${span(from, stops[i + 1]?.from ?? total)}}`));
  css.push(`@media(prefers-reduced-motion:reduce){*{animation:none!important}}`);

  const face = `<ellipse class="blink" cx="6" cy="-19" rx="2.100" ry="3" fill="#33345c"/><ellipse class="blink" cx="19" cy="-19" rx="2.100" ry="3" fill="#33345c"/><ellipse cx="12.500" cy="-14.500" rx="2.200" ry="1.500" fill="#33345c"/><path d="M9.500 -11.500q1.500 2 3 0q1.500 2 3 0" fill="none" stroke="#33345c" stroke-width="1.300" stroke-linecap="round"/><ellipse cx="1.500" cy="-12.500" rx="3" ry="1.900" fill="#ffb3bd"/><ellipse cx="22.500" cy="-12.500" rx="2.600" ry="1.900" fill="#ffb3bd"/>`;
  const scarf = WINTER ? `<path fill="#ff8ba0" d="M-19 -9C-8 -3 14 -4 25 -8.500L25.500 -4C14 1 -8 1.500 -21 -3.500z"/><path fill="#ff8ba0" d="M-13 -4l7 2l-2 10l-7 -2z"/>` : "";
  const body = `<path fill="#8f8bf0" d="M-20 -5C-30 -4 -36 -11 -37 -19C-31 -19 -28 -17 -26 -14C-26 -19 -23 -23 -18 -24C-16 -17 -15 -10 -20 -5z"/><path fill="#e3e1ee" d="M-25 0C-30 -22 -14 -36 3 -36C19 -36 29 -23 28 -8C28 -1 25 2 20 2H-18C-22 2 -24 2 -25 0z"/><path fill="#fff6e8" d="M-7 2C-11 -13 0 -23 12 -23C22 -23 28 -16 28 -8C28 -1 25 2 20 2z"/><path fill="#fff" fill-opacity=".7" d="M-13 -21C-11 -26 -6 -30 -1 -31C-3 -27 -8 -25 -13 -21z"/>${face}${scarf}`;
  const feet = `<ellipse cx="-9" cy="2.500" rx="8" ry="4" fill="#8f8bf0"/><ellipse cx="15" cy="3" rx="8" ry="4" fill="#8f8bf0"/>`;
  const splash = `<g fill="${c.foam}"><circle cx="-22" cy="-6" r="3"/><circle cx="-14" cy="-17" r="2.400"/><circle cx="24" cy="-8" r="3"/><circle cx="17" cy="-19" r="2.200"/><circle cx="1" cy="-25" r="2.600"/></g>`;
  const walker = `<g class="w"><g transform="scale(${Math.max(0.78, unit * 0.108)})"><g class="f"><g class="a splash">${splash}</g><g class="a land s"><ellipse cy="4" rx="30" ry="7" fill="#5a4fa8" fill-opacity=".16"/><g class="squish">${body}${feet}</g></g><g class="a air">${body}${feet}</g><g class="a swim"><ellipse cy="-1" rx="36" ry="9" fill="${c.foam}" fill-opacity=".45"/><g clip-path="url(#sea)"><g class="bob"><g transform="translate(0 7)">${body}</g></g></g><path d="M-34 0q6 5 12 0t12 0t12 0t12 0t12 0" fill="none" stroke="${c.foam}" stroke-width="3" stroke-linecap="round"/></g></g>${stops.map(({ id }, i) => `<g class="a n${i}${i ? "" : " s"}"><g class="squish">${PROPS[id]}</g></g>`).join("")}</g></g>`;

  const label = (id, on) => {
    const text = islands.get(id).title, size = (id === MAIN ? 15 : 12.5) - (w > 500 ? 0 : 1), wide = text.length * size * 0.57 + 22, x = at[id][0] + (id !== MAIN ? 0 : w > 500 ? 3 * unit : 2), y = at[id][1] + sizeOf(id) * unit * 0.72 + 5;
    return `<rect x="${r1(x - wide / 2)}" y="${r1(y + 2)}" width="${r1(wide)}" height="${size + 11}" rx="${(size + 11) / 2}" fill="${c.drop}" fill-opacity=".25"/><rect x="${r1(x - wide / 2)}" y="${r1(y)}" width="${r1(wide)}" height="${size + 11}" rx="${(size + 11) / 2}" fill="${on ? c.on : c.pill}"/><text x="${r1(x)}" y="${r1(y + size + 3)}" text-anchor="middle" font-size="${size}" font-weight="500" fill="${on ? c.onInk : c.ink}">${esc(text)}</text>`;
  };
  const route = `<path d="M${VOYAGE.map((id) => stand(id).map(r1).join(" ")).join("L")}z" fill="none" stroke="${c.dot}" stroke-width="3.500" stroke-dasharray=".1 12" stroke-linecap="round" stroke-opacity=".9"/>`;
  const bridges = [...islands.values()].flatMap((n) => n.dependsOn.map((other) => {
    const [[ax, ay], [bx, by]] = [at[n.id], at[other]], bend = `M${ax} ${ay}Q${(ax + bx) / 2} ${(ay + by) / 2 - 16} ${bx} ${by}`;
    return `<path d="${bend}" transform="translate(0 4)" fill="none" stroke="${t.tone(C.wood, 0.25)}" stroke-width="11"/><path d="${bend}" fill="none" stroke="${t.tone(C.wood)}" stroke-width="11"/><path d="${bend}" fill="none" stroke="${t.tone(C.peach)}" stroke-width="9" stroke-dasharray="5 2.500"/>`;
  })).join("");
  const puffy = clouds.map(([x, y, k], i) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="6" cy="34" rx="34" ry="7" fill="${c.drop}" fill-opacity=".16"/><g class="drift" style="animation-delay:${-i * 5}s" fill="${c.cloud}"><circle cx="-20" cy="2" r="13"/><circle cx="-2" cy="-7" r="19"/><circle cx="20" cy="1" r="14"/><rect x="-33" y="0" width="67" height="15" rx="7.500"/></g></g>`).join("");
  const sparkle = Array.from({ length: Math.round((w * h) / 15000) }, (_, i) => [((i * 197 + 61) % (w - 40)) + 20, ((i * 331 + 97) % (h - 40)) + 20]).filter(([x, y]) => !Object.entries(at).some(([id, [a, b]]) => Math.hypot(x - a, (y - b) * 1.6) < (sizeOf(id) + 2.5) * unit * 1.45) && !(x > title[0] - 20 && x < title[0] + 220 && y < title[1] + 40) && !(x > card.x - 24 && y > card.y - 12) && Math.abs(y - legend[1]) > 14)
    .map(([x, y], i) => (c.night ? `<path class="twinkle" style="animation-delay:${-(i % 5) * 0.7}s" fill="#c7caff" d="M${x} ${y - 4}q.7 3.300 4 4q-3.300 .7 -4 4q-.7 -3.300 -4 -4q3.300 -.7 4 -4z"/>` : `<path class="twinkle" style="animation-delay:${-(i % 5) * 0.7}s" d="M${x} ${y}q5 -5 10 0t10 0" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>`)).join("");

  const { release, stars } = activity.repos[MAIN], tag = (release ?? "").length * 7.4 + 20;
  const ship = !release ? "" : place(boat, `<ellipse cy="9" rx="40" ry="11" fill="${c.shoal}"/><g class="ship"><path d="M2 -10V-46" stroke="${t.tone(C.wood)}" stroke-width="3" stroke-linecap="round"/><path fill="${t.tone(C.white)}" stroke="${t.tone(C.white)}" stroke-width="3" stroke-linejoin="round" d="M7 -43Q26 -30 25 -15H7z"/><path fill="${t.tone(C.pink)}" stroke="${t.tone(C.pink)}" stroke-width="3" stroke-linejoin="round" d="M-3 -39Q-18 -27 -18 -15H-3z"/><path fill="${t.tone(C.lilac)}" d="M-30 -10H32Q30 11 14 12H-12Q-27 11 -30 -10z"/><path fill="${t.tone(C.white)}" d="M-31 -12H33a2 2 0 0 1 0 5H-31a2 2 0 0 1 0 -5z"/><circle cx="-10" cy="2" r="2.800" fill="${c.window}"/><circle cx="1" cy="2" r="2.800" fill="${c.window}"/><circle cx="12" cy="2" r="2.800" fill="${c.window}"/></g><rect x="${r1(-tag / 2)}" y="22" width="${r1(tag)}" height="22" rx="11" fill="${c.pill}"/><text y="37" text-anchor="middle" font-size="12" font-weight="500" fill="${c.ink}">${esc(release)}</text>`);

  const week = activity.merged.reduce((n, d) => n + d.count, 0);
  const heading = `<text x="${title[0]}" y="${title[1]}" font-size="${w > 500 ? 32 : 26}" font-weight="600" fill="${c.ink}">Stark’s Atlas</text><text x="${title[0] + 1}" y="${title[1] + 23}" font-size="14" font-weight="500" fill="${c.soft}">${week} changes merged in 7 days</text>`;
  const chips = [
    [`<path d="M-3 6V-7" stroke="${c.soft}" stroke-width="2" stroke-linecap="round"/><path fill="${C.mint}" d="M-2 -7h11v7h-11z"/>`, "changed in 7 days", 142],
    [`<path d="M-5 3Q3 -6 11 3" fill="none" stroke="${C.wood}" stroke-width="4.500"/>`, "depends on", 100],
    [`<path fill="${C.lilac}" d="M-5 0h16q-1 7 -5 7h-6q-4 0 -5 -7z"/><path fill="${C.pink}" d="M2 -1v-8q6 3 6 8z"/>`, "latest release", 0],
  ];
  let along = 0;
  const legendRow = chips.map(([mark, text, wide]) => { const spot = [legend[0] + along, legend[1]]; along += wide; return place(spot, `${mark}<text x="18" y="4.500" font-size="12" font-weight="600" fill="${c.soft}">${text}</text>`); }).join("");

  const px = card.x + 20, chars = Math.floor((card.w - 40) / 6.4), tint = { "agent-tools": C.lilac, "apps-and-games": C.pink, "server-projects": C.mint };
  const cards = stops.map(({ id }, i) => {
    const n = islands.get(id), group = groups.get(n.domain).title, wide = group.length * 6.7 + 20;
    let y = card.y + 16;
    const right = (text) => `<text x="${card.x + card.w - 20}" y="${y + 15}" text-anchor="end" font-size="13" font-weight="400" fill="${c.soft}">${text}</text>`;
    const out = [`<rect x="${px}" y="${y}" width="${r1(wide)}" height="21" rx="10.500" fill="${tint[n.domain] ?? C.sky}"/><text x="${r1(px + wide / 2)}" y="${y + 14.8}" text-anchor="middle" font-size="11.500" font-weight="500" fill="#33345c">${esc(group)}</text>`];
    const [how, other] = n.dependsOn.length ? ["Depends on", n.dependsOn[0]] : ["Used by", [...islands.values()].find((m) => m.dependsOn.includes(id))?.id];
    if (id === MAIN) out.push(right(`<tspan fill="#ffc34d">★</tspan> <tspan fill="${c.ink}" font-weight="500">${stars}</tspan>`));
    else if (other) out.push(right(`${how} <tspan fill="${c.on}" font-weight="500">${esc(islands.get(other).title)}</tspan>`));
    out.push(`<text x="${px}" y="${(y += 46)}" font-size="21" font-weight="600" fill="${c.ink}">${esc(n.title)}</text>`);
    y += 4;
    for (const line of wrap(n.text, chars)) out.push(`<text x="${px}" y="${(y += 18)}" font-size="13" font-weight="400" fill="${c.soft}">${esc(line)}</text>`);
    const tall = y + 19 - card.y;
    return `<g class="a c${i}${i ? "" : " s"}"><rect x="${card.x}" y="${card.y + 4}" width="${card.w}" height="${tall}" rx="22" fill="${c.drop}" fill-opacity=".22"/><rect x="${card.x}" y="${card.y}" width="${card.w}" height="${tall}" rx="22" fill="${c.card}"/>${out.join("")}</g>`;
  }).join("\n");
  const [lx, ly] = t.xy(0, 0, TOP + 0.8 + 9.7);
  const beam = c.night && activity.repos[MAIN].changed ? place([r1(at[MAIN][0] + lx), r1(at[MAIN][1] + ly)], `<g transform="scale(1 .5)"><g class="beam" fill="#ffe9a8" fill-opacity=".13"><path d="M0 0L170 -34Q184 0 170 34zM0 0L-170 -34Q-184 0 -170 34z"/><path d="M0 0L105 -21Q114 0 105 21zM0 0L-105 -21Q-114 0 -105 21z"/></g></g>`) : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>A small sea of Stark's projects</title>
<!-- Lettering: Fredoka, Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One), SIL Open Font License 1.1: https://openfontlicense.org, full text in fredoka-OFL.txt. The drawing itself is original. -->
<style>${css.join("")}</style>
<defs><clipPath id="all"><rect width="${w}" height="${h}" rx="24"/></clipPath><clipPath id="sea"><rect x="-50" y="-60" width="100" height="60"/></clipPath></defs><g clip-path="url(#all)">
<rect width="${w}" height="${h}" fill="${c.sea}"/>${sparkle}${water}${route}${bridges}
${land}
${ship}${beam}${heading}${legendRow}
${[...islands.keys()].map((id) => label(id, false)).join("")}${stops.map(({ id }, i) => `<g class="a n${i}${i ? "" : " s"}">${label(id, true)}</g>`).join("")}
${puffy}
${cards}
${walker}
</g></svg>
`.replace(/(\d\.\d)00\b/g, "$1");
}

for (const [size, layout] of Object.entries(LAYOUTS))
  for (const [theme, colors] of Object.entries(THEMES)) writeFileSync(new URL(`${size}-${theme}.svg`, here), draw(layout, colors));
