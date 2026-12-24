// Draws the profile as a sea chart: one island for each project in ../atlas, and Moru swimming between them.
// Counts come from activity.json. Run: node map/draw.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const here = new URL("./", import.meta.url);
const vault = new URL("../atlas/", here);
const activity = JSON.parse(readFileSync(new URL("activity.json", here), "utf8"));
const moru = JSON.parse(readFileSync(new URL("moru.json", here), "utf8"));

const key = (slug) => slug.split("/").pop();
const read = (file) => {
  const [, head, body] = readFileSync(new URL(file, vault), "utf8").split(/^---$/m);
  const field = (name) => head.match(new RegExp(`^${name}: (.+)$`, "m"))?.[1];
  const list = (name) => (field(name) ?? "[]").slice(1, -1).split(", ").filter(Boolean).map(key);
  return { file, id: key(field("slug")), title: field("title"), domain: field("domain") && key(field("domain")), dependsOn: list("dependencies"), text: body.trim().split("\n\n")[0] };
};
const folder = (name) => new Map(readdirSync(new URL(`${name}/`, vault)).filter((f) => f.endsWith(".md")).map((f) => read(`${name}/${f}`)).map((n) => [n.id, n]));
const seas = folder("domains"), islands = folder("capabilities");

const MAIN = "ontology-atlas";
const VOYAGE = [MAIN, "reactor", "looprelay", "framo", "dorandoran", "dockline", "shoot", "stark-bank", "grpc-server-example", "attunegraph", "muse-agent"];
const LAYOUTS = {
  wide: {
    w: 846, h: 600, unit: 7, panel: { x: 588, y: 338, w: 230, h: 234 }, compass: [66, 520], legend: [122, 512], title: [36, 58], ship: [66, 292],
    at: { [MAIN]: [236, 172], reactor: [392, 256], looprelay: [410, 104], framo: [552, 96], dorandoran: [716, 112], dockline: [670, 256], shoot: [528, 300], "stark-bank": [466, 416], "grpc-server-example": [470, 530], attunegraph: [268, 398], "muse-agent": [92, 382] },
    seas: { "agent-tools": [212, 318], "apps-and-games": [626, 182], "server-projects": [396, 344] },
  },
  narrow: {
    w: 390, h: 1056, unit: 6, panel: { x: 24, y: 836, w: 342, h: 196 }, compass: [62, 778], legend: [112, 758], title: [28, 50], ship: [58, 236],
    at: { [MAIN]: [226, 136], reactor: [312, 268], looprelay: [198, 330], framo: [318, 392], dorandoran: [196, 446], dockline: [316, 512], shoot: [192, 572], "stark-bank": [312, 632], "grpc-server-example": [186, 690], attunegraph: [70, 510], "muse-agent": [72, 372] },
    seas: {},
  },
};
const THEMES = {
  day: { sea: "#bccbf2", shoal: "#d6e0fa", wave: "#93a6de", route: "#7486c8", frame: "#39406f", ink: "#1d2140", soft: "#525a86", name: "#fbfbff", nameInk: "#1d2140", seaName: "#7f90cd", on: "#4d58c4", card: "#fbfbff", edge: "#a9b7e4", light: 1, window: "#50569c", beam: 0 },
  night: { sea: "#0e1130", shoal: "#1a1f4a", wave: "#2f3670", route: "#525ba4", frame: "#8d94d6", ink: "#f4f2ea", soft: "#abb0dc", name: "#1a1e45", nameInk: "#d9dbf3", seaName: "#4a5296", on: "#a5abff", card: "#151939", edge: "#343b78", light: 0.68, window: "#ffe2a0", beam: 0.13 },
};
const PAINT = { sand: "#f6e3bd", grass: "#9cc79a", trunk: "#a5785a", wall: "#fff6e6", stone: "#c3c5d3", roof: "#6d73d2", coral: "#ee8d84", dark: "#50569c", wood: "#cf9f74", gold: "#f2c46d", teal: "#3fbfae" };

// The chart is redrawn every day, so the islands follow the seasons in Seoul.
const SEASON = ["winter", "spring", "summer", "autumn"][Math.floor((Number(activity.drawn.slice(5, 7)) % 12) / 3)];
const LEAF = { winter: "#5f967c", spring: "#f0a9bd", summer: "#5fa37b", autumn: "#e0934f" }[SEASON];
const TUFT = { winter: "#fbfcff", spring: "#f3bccb", summer: "#86b888", autumn: "#d9b36a" }[SEASON];
const GROUND = { dockline: "#b4b8cc", reactor: "#a9a3bd", dorandoran: "#eccb93", "stark-bank": "#b9cf98", attunegraph: "#86bdb0", "grpc-server-example": "#a8c78c" };

const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");

function wrap(text, max) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (lines[last] && lines[last].length + 1 + word.length > max) lines.push(word);
    else lines[last] += (lines[last] ? " " : "") + word;
  }
  return lines;
}

// Solid shapes on a 2:1 grid: x runs down to the right, y down to the left, z up.
function solids(unit, c) {
  const at = (x, y, z) => `${r1((x - y) * unit)} ${r1(((x + y) * unit) / 2 - z * unit)}`;
  const face = (color, shade, ...points) => `<path fill="${mix("#13174a", mix(color, "#2a2f6b", shade), c.light)}" d="M${points.map((p) => at(...p)).join("L")}z"/>`;
  const flat = (color, ...points) => `<path fill="${color}" d="M${points.map((p) => at(...p)).join("L")}z"/>`;
  const box = (color, x, y, z, w, d, h) =>
    face(color, 0.16, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]) +
    face(color, 0.34, [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]) +
    face(color, 0, [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]);
  const gable = (color, x, y, z, w, d, h) =>
    face(color, 0.05, [x - 0.2, y + d + 0.2, z], [x + w + 0.2, y + d + 0.2, z], [x + w + 0.2, y + d / 2, z + h], [x - 0.2, y + d / 2, z + h]) +
    (SEASON === "winter" ? face(TUFT, 0, [x - 0.2, y + d * 0.8, z + h * 0.45], [x + w * 0.3, y + d * 0.86, z + h * 0.34], [x + w * 0.6, y + d * 0.76, z + h * 0.52], [x + w + 0.2, y + d * 0.82, z + h * 0.42], [x + w + 0.2, y + d / 2, z + h], [x - 0.2, y + d / 2, z + h]) : "") +
    face(color, 0.34, [x + w + 0.2, y - 0.2, z], [x + w + 0.2, y + d + 0.2, z], [x + w + 0.2, y + d / 2, z + h]);
  const spire = (color, x, y, z, w, h) =>
    face(color, 0.05, [x, y + w, z], [x + w, y + w, z], [x + w / 2, y + w / 2, z + h]) + face(color, 0.34, [x + w, y, z], [x + w, y + w, z], [x + w / 2, y + w / 2, z + h]);
  const windowLeft = (x, y, z, w = 0.6, h = 0.7) => flat(c.window, [x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]);
  const windowRight = (x, y, z, w = 0.6, h = 0.7) => flat(c.window, [x, y, z], [x, y + w, z], [x, y + w, z + h], [x, y, z + h]);
  const tree = (x, y, z = 1.2) => box(PAINT.trunk, x + 0.3, y + 0.3, z, 0.4, 0.4, 0.6) + box(LEAF, x, y, z + 0.6, 1, 1, 1) + box(SEASON === "winter" ? TUFT : LEAF, x + 0.2, y + 0.2, z + 1.6, 0.6, 0.6, SEASON === "winter" ? 0.4 : 0.7);

  const slab = (tiles, color, z, h) => {
    const has = new Set(tiles.map(String)), sides = [], tops = [];
    for (const [x, y] of tiles) {
      if (!has.has(`${x},${y + 1}`)) sides.push(face(color, 0.2, [x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + h], [x, y + 1, z + h]));
      if (!has.has(`${x + 1},${y}`)) sides.push(face(color, 0.38, [x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + h], [x + 1, y, z + h]));
      tops.push(`M${[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map((p) => at(...p, z + h)).join("L")}z`);
    }
    const top = mix("#13174a", color, c.light);
    return sides.join("") + `<path fill="${top}" stroke="${top}" stroke-width=".5" d="${tops.join("")}"/>`;
  };
  const patches = (tiles, color, z) => {
    const top = mix("#13174a", color, c.light);
    return `<path fill="${top}" stroke="${top}" stroke-width=".5" d="${tiles.map(([x, y]) => `M${[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map((p) => at(...p, z)).join("L")}z`).join("")}"/>`;
  };
  return { patches, at, box, gable, spire, windowLeft, windowRight, tree, slab, flat, face };
}

const hash = (text) => [...text].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
// Soft-edged patches of snow, blossom or fallen leaves.
function drift(id, x, y) {
  const seed = hash(id) % 97, wave = Math.sin(x * 0.9 + seed) + Math.sin(y * 1.1 + seed * 2.3) + Math.sin((x + y) * 0.7 + seed * 0.7);
  const grain = Math.abs(Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5) % 1;
  return wave + grain * 1.5 > 1.75;
}
function shore(id, size) {
  const seed = hash(id), tiles = [];
  for (let x = -12; x < 12; x++) for (let y = -12; y < 12; y++) {
    const turn = Math.atan2(y + 0.5, x + 0.5);
    const edge = size + 0.5 * Math.sin(turn * 3 + seed) + 0.35 * Math.sin(turn * 5 + seed * 1.7);
    if (Math.hypot(x + 0.5, y + 0.5) < edge) tiles.push([x, y]);
  }
  return tiles;
}

// What stands on each island. Buildings keep to the back right; Moru needs the front left.
const G = 1.2; // height of the grass
const LANDMARKS = {
  [MAIN]: (s) => s.tree(-4, -3) + s.tree(-2.4, -4.4) +
    s.box(PAINT.stone, -1, -3.4, G, 3.4, 3.4, 0.8) +
    [0, 1, 2, 3, 4].map((i) => s.box(i % 2 ? PAINT.roof : PAINT.wall, -0.5 + i * 0.12, -2.9 + i * 0.12, G + 0.8 + i * 1.5, 2.4 - i * 0.24, 2.4 - i * 0.24, 1.5)).join("") +
    s.box(PAINT.dark, -0.3, -2.7, G + 8.3, 2, 2, 0.3) + s.box(PAINT.gold, 0.1, -2.3, G + 8.6, 1.2, 1.2, 1.1) + s.spire(PAINT.coral, -0.2, -2.6, G + 9.7, 1.8, 1.3) +
    s.box(PAINT.wall, 3, -1.8, G, 2, 1.8, 1.5) + s.windowLeft(3.6, 0, G + 0.4) + s.windowRight(5, -1.2, G + 0.4) + s.gable(PAINT.roof, 3, -1.8, G + 1.5, 2, 1.8, 1.1),
  reactor: (s) => s.box(PAINT.stone, -1.2, -2.8, G, 1.7, 1.7, 3.2) + s.box(PAINT.coral, -1.2, -2.8, G + 3.2, 1.7, 1.7, 0.5) + s.box(PAINT.stone, 1, -2.6, G, 1.7, 1.7, 2.3) + s.box(PAINT.coral, 1, -2.6, G + 2.3, 1.7, 1.7, 0.5) + s.box(PAINT.wall, 0.4, -0.7, G, 2.2, 1, 1) + s.windowLeft(0.8, 0.3, G + 0.25) + s.windowLeft(1.7, 0.3, G + 0.25),
  looprelay: (s) => s.box(PAINT.stone, 0, -2.2, G, 2, 2, 0.6) + s.box(PAINT.wall, 0.7, -1.5, G + 0.6, 0.6, 0.6, 4.6) + s.box(PAINT.coral, 0.1, -1.4, G + 2.4, 1.8, 0.4, 0.3) + s.box(PAINT.coral, 0.3, -1.4, G + 3.8, 1.4, 0.4, 0.3) + s.box(PAINT.roof, 0.6, -1.6, G + 5.2, 0.8, 0.8, 0.7) + s.tree(-1.8, -2.4),
  "muse-agent": (s) => s.tree(-1.6, -2.8) + s.box(PAINT.wall, 0, -2.2, G, 2.4, 2.2, 1.7) + s.windowLeft(0.4, 0, G + 0.5) + s.windowLeft(1.4, 0, G + 0.5) + s.windowRight(2.4, -1.4, G + 0.5) + s.box(PAINT.stone, 0.3, -1.8, G + 1.7, 0.5, 0.5, 1.7) + s.gable(PAINT.coral, 0, -2.2, G + 1.7, 2.4, 2.2, 1.3),
  attunegraph: (s) => s.box(PAINT.stone, -1.2, -2.6, G, 1, 1, 2.8) + s.box(PAINT.roof, -1.4, -2.8, G + 2.8, 1.4, 1.4, 1) + s.box(PAINT.wood, -0.1, -2.2, G + 3.1, 1.9, 0.3, 0.3) + s.box(PAINT.stone, 1.9, -2.6, G, 1, 1, 2.8) + s.box(PAINT.coral, 1.7, -2.8, G + 2.8, 1.4, 1.4, 1) + s.box(PAINT.stone, 1.2, -0.6, G, 0.9, 0.9, 1) + s.box(PAINT.gold, 1, -0.8, G + 1, 1.3, 1.3, 0.9),
  framo: (s) => s.box(PAINT.wood, -0.9, -1.6, G, 0.3, 0.3, 1.2) + s.box(PAINT.wood, 2.1, -1.6, G, 0.3, 0.3, 1.2) + s.box(PAINT.dark, -1.3, -1.7, G + 1.1, 4.1, 0.4, 3) + s.flat("#fff6e6", [-1, -1.3, G + 1.4], [2.5, -1.3, G + 1.4], [2.5, -1.3, G + 3.8], [-1, -1.3, G + 3.8]) + s.flat("#6d73d2", [-0.6, -1.3, G + 1.7], [0, -1.3, G + 1.7], [0, -1.3, G + 2.6], [-0.6, -1.3, G + 2.6]) + s.flat("#ee8d84", [0.3, -1.3, G + 1.7], [0.9, -1.3, G + 1.7], [0.9, -1.3, G + 3.4], [0.3, -1.3, G + 3.4]) + s.flat("#3fbfae", [1.2, -1.3, G + 1.7], [1.8, -1.3, G + 1.7], [1.8, -1.3, G + 3], [1.2, -1.3, G + 3]),
  dorandoran: (s) => s.tree(-1.8, -2.8) + s.box(PAINT.wood, 0.2, -2.9, G, 1.8, 0.6, 0.6) + s.box(PAINT.wood, 2.6, -1.6, G, 0.6, 1.8, 0.6) + s.box(PAINT.trunk, 0.5, -1.2, G, 1.4, 0.4, 0.3) + s.box(PAINT.trunk, 1, -1.7, G, 0.4, 1.4, 0.3) + `<g class="fl"><path fill="#f2894f" d="M${s.at(0.5, -1, G + 0.3)}L${s.at(1.2, -1, G + 2.3)}L${s.at(1.9, -1, G + 0.3)}z"/><path fill="#ffd97a" d="M${s.at(0.85, -1, G + 0.3)}L${s.at(1.2, -1, G + 1.4)}L${s.at(1.55, -1, G + 0.3)}z"/></g>`,
  dockline: (s) => s.box(PAINT.coral, -1.4, -2.8, G, 2, 1, 1) + s.box(PAINT.roof, -1.4, -2.8, G + 1, 2, 1, 1) + s.box(PAINT.gold, 0.4, -0.9, G, 2, 1, 1) + s.box(PAINT.dark, 1.6, -2.8, G, 0.6, 0.6, 5) + s.box(PAINT.gold, 1.6, -3, G + 5, 0.6, 4.6, 0.5) + s.box(PAINT.dark, 1.8, 0.9, G + 3.4, 0.15, 0.15, 1.6) + s.box(PAINT.teal, 1.3, 0.5, G + 2.6, 1.1, 0.9, 0.8),
  shoot: (s) => s.box(PAINT.wall, -0.8, -2.8, G, 1.5, 1.5, 1.5) + s.windowLeft(-0.4, -1.3, G + 0.4) + s.gable(PAINT.roof, -0.8, -2.8, G + 1.5, 1.5, 1.5, 0.9) + s.box(PAINT.wall, 1.6, -1.2, G, 1.5, 1.5, 1.5) + s.windowLeft(2, 0.3, G + 0.4) + s.gable(PAINT.coral, 1.6, -1.2, G + 1.5, 1.5, 1.5, 0.9) + s.box(PAINT.wall, 0.2, -2, G + 3.8, 2.2, 0.3, 1.3) + s.flat("#50569c", [0.6, -1.7, G + 4.3], [0.9, -1.7, G + 4.3], [0.9, -1.7, G + 4.6], [0.6, -1.7, G + 4.6]) + s.flat("#50569c", [1.2, -1.7, G + 4.3], [1.5, -1.7, G + 4.3], [1.5, -1.7, G + 4.6], [1.2, -1.7, G + 4.6]) + s.flat("#50569c", [1.8, -1.7, G + 4.3], [2.1, -1.7, G + 4.3], [2.1, -1.7, G + 4.6], [1.8, -1.7, G + 4.6]),
  "stark-bank": (s) => s.box(PAINT.stone, -0.8, -2.8, G, 3.6, 3, 0.5) + s.box(PAINT.stone, -0.4, -2.6, G + 0.5, 2.8, 1.9, 1.9) + [0, 1, 2, 3].map((i) => s.box(PAINT.wall, -0.5 + i * 0.95, -0.5, G + 0.5, 0.4, 0.4, 1.9)).join("") + s.box(PAINT.wall, -0.8, -2.8, G + 2.4, 3.6, 3, 0.4) + s.gable(PAINT.gold, -0.6, -2.6, G + 2.8, 3.2, 2.6, 1.1),
  "grpc-server-example": (s) => s.box(PAINT.wall, -1.4, -2.6, G, 1.3, 1.3, 3) + s.spire(PAINT.roof, -1.6, -2.8, G + 3, 1.7, 1.4) + s.box(PAINT.wood, -0.1, -2.1, G + 1.6, 2, 0.5, 0.3) + s.box(PAINT.wall, 1.9, -2.6, G, 1.3, 1.3, 3) + s.windowLeft(2.2, -1.3, G + 1.9) + s.windowLeft(-1.1, -1.3, G + 1.9) + s.spire(PAINT.coral, 1.7, -2.8, G + 3, 1.7, 1.4),
};
const sizeOf = (id) => (id === MAIN ? 6.4 : 4.3);

function draw(layout, c) {
  const { w, h, unit, panel, compass, legend, title, ship, at } = layout;
  const s = solids(unit, c);
  for (const id of islands.keys()) if (!at[id] || !LANDMARKS[id] || !moru.clips[id] || !VOYAGE.includes(id)) throw new Error(`${id} needs a place in LAYOUTS, a LANDMARK, a stop in VOYAGE and a clip in moru.json`);

  const main = sizeOf(MAIN);
  const land = [...islands.keys()].sort((a, b) => at[a][1] - at[b][1]).map((id) => {
    const size = sizeOf(id), changed = activity.repos[id].changed;
    const flag = changed ? s.box(PAINT.wall, -size + 1.6, -1.2, G, 0.25, 0.25, 3) + s.flat(PAINT.teal, [-size + 1.85, -1, G + 3], [-size + 3.5, -1, G + 2.5], [-size + 1.85, -1, G + 2]) : "";
    return `<g transform="translate(${at[id]})"><ellipse cx="0" cy="2" rx="${r1((size + 1.6) * unit * 1.35)}" ry="${r1((size + 1.6) * unit * 0.68)}" fill="${c.shoal}"/>${rocks(id, size)}${s.slab(shore(id, size), PAINT.sand, 0, 0.6)}${s.slab(shore(id, size - 0.9), GROUND[id] ?? PAINT.grass, 0.6, 0.6)}${s.patches(shore(id, size - 0.9).filter(([x, y]) => drift(id, x, y)), TUFT, G)}${id === MAIN ? pier() + flag + LANDMARKS[id](s) : `${flag}<g transform="translate(${-unit * 0.3} ${-unit * 0.35}) scale(1.2) translate(0 ${unit * 0.2})">${LANDMARKS[id](s)}</g>`}</g>`;
  });

  function rocks(id, size) {
    const turn = 2.1 + (hash(id) % 60) / 100, x = (size + 0.9) * Math.cos(turn), y = (size + 0.9) * Math.sin(turn);
    return s.box(PAINT.stone, x, y, -0.2, 0.9, 0.8, 0.7) + s.box(PAINT.stone, x - 0.2, y + 1, -0.2, 0.6, 0.6, 0.4);
  }

  // The pier of the main island: one stack of cargo for each of the last seven full days.
  function pier() {
    const days = activity.merged, most = Math.max(1, ...days.map((d) => d.count)), step = 2.2, start = main - 0.4;
    const far = start + step * days.length + 0.6;
    const posts = [3, 6].map((i) => s.box(PAINT.trunk, 1.2, start + i * step, -0.6, 0.4, 0.4, 0.8)).join("");
    const stacks = days.map(({ day, count }, i) => {
      const y = start + 1.2 + step * (days.length - 1 - i), tall = (count / most) * 6.5;
      const [x0, y0] = s.at(0.2, y + 0.7, 0.8 + tall).split(" ").map(Number);
      const [x1, y1] = s.at(1.9, y + 1.1, 0.4).split(" ").map(Number);
      const letter = new Date(day).toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" });
      return { solid: s.box([PAINT.roof, PAINT.gold, PAINT.coral][i % 3], -0.6, y, 0.6, 1.5, 1.5, tall), text: `<text x="${r1(x0)}" y="${r1(y0 - 7)}" text-anchor="middle" font-size="11" font-weight="600" fill="${c.ink}" stroke="${c.sea}" stroke-width="3" paint-order="stroke">${count}</text><text x="${r1(x1 + 7)}" y="${r1(y1 + 9)}" text-anchor="middle" font-size="10" fill="${c.soft}">${letter}</text>` };
    });
    return posts + s.box(PAINT.wood, -1, start, 0.2, 2.6, far - start, 0.4) + [...stacks].reverse().map((k) => k.solid).join("") + stacks.map((k) => k.text).join("");
  }

  // Where Moru stands, and the way there: hop in, swim, hop out.
  const stand = (id) => [at[id][0] - unit * (id === MAIN ? 2.4 : 3.6), at[id][1] + unit * (id === MAIN ? 1.6 : 1.2)];
  const HOP = 0.45, SPEED = 105, STAY = 4;
  const track = [], stops = [], splashes = [];
  let t = 0;
  VOYAGE.forEach((id, i) => {
    stops.push({ id, from: t, to: t + STAY });
    track.push([t, ...stand(id), 1, "act"]);
    t += STAY;
    const next = VOYAGE[(i + 1) % VOYAGE.length], [ax, ay] = stand(id), [bx, by] = stand(next), long = Math.hypot(bx - ax, by - ay), face = bx >= ax ? 1 : -1;
    const out = (sizeOf(id) + 2.4) * unit * 0.85, back = (sizeOf(next) + 2.4) * unit * 0.85;
    const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
    const from = [ax + ux * out, ay + uy * out * 0.8], to = [bx - ux * back, by - uy * back * 0.8];
    const hop = (p, q) => { for (let k = 0; k < 5; k++) track.push([t + (HOP * k) / 5, p[0] + ((q[0] - p[0]) * k) / 5, p[1] + ((q[1] - p[1]) * k) / 5 - 26 * Math.sin((Math.PI * k) / 5), face, "hop"]); t += HOP; };
    hop([ax, ay], from);
    splashes.push(t);
    const swim = Math.max(0.5, Math.hypot(to[0] - from[0], to[1] - from[1]) / SPEED);
    for (let k = 0; k < 8; k++) track.push([t + (swim * k) / 8, from[0] + ((to[0] - from[0]) * k) / 8, from[1] + ((to[1] - from[1]) * k) / 8 + (k % 2 ? 2 : 0), face, "swim"]);
    t += swim;
    splashes.push(t - 0.15);
    hop(to, [bx, by]);
  });
  const total = t;
  track.push([total, ...stand(MAIN), 1, "act"]);

  const pct = (at) => `${Math.round((at / total) * 1e5) / 1e3}%`;
  const steps = (points) => points.map(([when, on]) => `${pct(when)}{visibility:${on ? "visible" : "hidden"}}`).join("");
  const during = (mode) => steps(track.map((p) => [p[0], p[4] === mode]).filter((p, i, all) => !i || i === all.length - 1 || all[i - 1][1] !== p[1]));
  const span = (from, to) => steps(from ? [[0, 0], [from, 1], [to, 0], [total, 0]] : [[0, 1], [to, 0], [total, 0]]);
  const put = (x, y) => `translate(${r1(x - 32)}px,${r1(y - 49)}px)`;
  const css = [
    `text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Helvetica,Arial,sans-serif}`,
    `.m{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.sea{font-family:Georgia,"Times New Roman",serif;font-style:italic;letter-spacing:2px}`,
    `.a{animation-duration:${r1(total)}s;animation-iteration-count:infinite;animation-timing-function:step-end;visibility:hidden}.a.s{visibility:visible}`,
    `.w{animation:w ${r1(total)}s linear infinite;transform:${put(...stand(MAIN))}}@keyframes w{${track.map(([when, x, y]) => `${pct(when)}{transform:${put(x, y)}}`).join("")}}`,
    `.f{animation:f ${r1(total)}s step-end infinite;transform-origin:32px 0}@keyframes f{${track.map(([when, , , d]) => `${pct(when)}{transform:scaleX(${d})}`).join("")}}`,
    `.hop{animation-name:hop}@keyframes hop{${during("hop")}}.swim{animation-name:swim}@keyframes swim{${during("swim")}}`,
    `.splash{animation-name:splash}@keyframes splash{${steps([[0, 0], ...splashes.flatMap((when) => [[when, 1], [when + 0.3, 0]]), [total, 0]])}}`,
    `.v1{animation:v 2.4s step-end infinite}.v2{animation:v 2.4s step-end -1.2s infinite}@keyframes v{0%{opacity:1}50%,100%{opacity:.35}}`,
    `.fl{animation:fl .7s step-end infinite;transform-box:fill-box;transform-origin:50% 100%}@keyframes fl{0%{transform:scale(1,1)}33%{transform:scale(.86,1.14)}66%,100%{transform:scale(1.08,.88)}}`,
    `.boat{animation:boat 3.6s ease-in-out infinite alternate}@keyframes boat{from{transform:translateY(-1px)}to{transform:translateY(2px)}}`,
    `.beam{animation:beam 9s linear infinite}@keyframes beam{to{transform:rotate(360deg)}}`,
  ];
  stops.forEach(({ from, to }, i) => css.push(`.n${i}{animation-name:n${i}}@keyframes n${i}{${span(from, to)}}.c${i}{animation-name:c${i}}@keyframes c${i}{${span(from, stops[i + 1]?.from ?? total)}}`));
  const sprite = (picture) => Object.entries(picture).map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join("");
  const acts = stops.map(({ id, from, to }, i) => {
    const clip = moru.clips[id], long = clip.reduce((sum, [ms]) => sum + ms, 0);
    let when = from;
    return clip.map(([ms, picture], j) => {
      const start = when;
      when += (ms / long) * (to - from);
      css.push(`.k${i}_${j}{animation-name:k${i}_${j}}@keyframes k${i}_${j}{${span(start, when)}}`);
      return `<g class="a k${i}_${j}${i || j ? "" : " s"}">${sprite(picture)}</g>`;
    }).join("");
  });
  const strokes = moru.walk.filter((_, i) => i % 2 === 0).map((f, i, all) => {
    if (!i) css.push(`.p{visibility:hidden;animation:p .8s step-end infinite}@keyframes p{0%{visibility:inherit}${100 / all.length + 1}%,100%{visibility:hidden}}`);
    return `<g class="p" style="animation-delay:${r1(i * 0.2 - 0.8)}s">${sprite(f)}</g>`;
  }).join("");
  css.push(`@media(prefers-reduced-motion:reduce){*{animation:none!important}}`);

  // Labels, routes and the sea
  const label = (id, on) => {
    const { title } = islands.get(id), size = id === MAIN ? 14 : 12, wide = title.length * size * 0.56 + 18, y = at[id][1] + sizeOf(id) * unit * 0.62 + 12, x = at[id][0] + (id === MAIN ? 34 : 0);
    return `<rect x="${r1(x - wide / 2)}" y="${r1(y)}" width="${r1(wide)}" height="${size + 9}" rx="${(size + 9) / 2}" fill="${on ? c.on : c.name}"/><text x="${r1(x)}" y="${r1(y + size + 2.5)}" text-anchor="middle" font-size="${size}" font-weight="600" fill="${on ? c.sea : c.nameInk}">${esc(title)}</text>`;
  };
  const route = `<path d="M${VOYAGE.map((id) => stand(id).map(r1).join(" ")).join("L")}z" fill="none" stroke="${c.route}" stroke-width="1.8" stroke-dasharray="1 7" stroke-linecap="round"/>`;
  const bridges = [...islands.values()].flatMap((n) => n.dependsOn.map((other) => {
    const [[ax, ay], [bx, by]] = [at[n.id], at[other]];
    return `<path d="M${ax} ${ay}L${bx} ${by}" stroke="${mix("#0e1130", PAINT.trunk, c.light)}" stroke-width="7"/><path d="M${ax} ${ay}L${bx} ${by}" stroke="${mix("#0e1130", PAINT.wood, c.light)}" stroke-width="7" stroke-dasharray="4 1.5" transform="translate(0 -2)"/>`;
  }));
  const waves = [[], []];
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let tries = 0; tries < 700 && waves[0].length + waves[1].length < (w * h) / 8500; tries++) {
    const x = Math.round(24 + random() * (w - 60)), y = Math.round(24 + random() * (h - 48));
    const near = Object.entries(at).some(([id, [ix, iy]]) => Math.hypot(x + 7 - ix, (y - iy) * 1.7) < (sizeOf(id) + 3) * unit * 1.4);
    const written = [...Object.values(layout.seas).map(([sx, sy]) => [sx - 85, sy - 24, 170, 34]), [legend[0] - 14, legend[1] - 20, 260, 92], [ship[0] - 44, ship[1] - 50, 88, 90], [title[0] - 20, title[1] - 34, 190, 62], [compass[0] - 48, compass[1] - 58, 96, 100], [panel.x - 16, panel.y - 8, panel.w + 24, panel.h + 16], [at[MAIN][0] - 34 * unit, at[MAIN][1] - 10, 26 * unit, 18 * unit]]
      .some(([bx, by, bw, bh]) => x > bx && x < bx + bw && y > by && y < by + bh);
    if (!near && !written) waves[tries % 2].push(`M${x} ${y}h4v-2h5v2h4`);
  }
  const seaNames = Object.entries(layout.seas).map(([id, [x, y]]) => `<text class="sea" x="${x}" y="${y}" text-anchor="middle" font-size="${w > 500 ? 17 : 13}" fill="${c.seaName}">${esc(seas.get(id).title)}</text>`);
  // The ship at the pier carries the latest release of the main project.
  const { release } = activity.repos[MAIN];
  const tag = release && release.length * 7 + 16;
  const boat = !release ? "" : `<g transform="translate(${ship})"><ellipse cy="4" rx="${unit * 5}" ry="${unit * 2}" fill="${c.shoal}"/><g class="boat">${s.box(PAINT.dark, -1, -3, -0.3, 2, 6, 0.6)}${s.box(PAINT.coral, -1.2, -3.2, 0.3, 2.4, 6.4, 0.6)}${s.box(PAINT.wall, -0.7, -2.6, 0.9, 1.4, 1.5, 1.4)}${s.windowLeft(-0.4, -1.1, 1.3)}${s.box(PAINT.gold, -0.7, 0.9, 0.9, 1.4, 1.5, 0.9)}${s.box(PAINT.trunk, -0.1, -0.2, 0.9, 0.25, 0.25, 5.4)}${s.face(PAINT.wall, 0, [0.1, 0.2, 6], [0.1, 3, 2.4], [0.1, 0.2, 2.1])}${s.face(PAINT.roof, 0, [0.1, -0.4, 5.6], [0.1, -2.2, 2.9], [0.1, -0.4, 2.9])}</g><rect x="${-tag / 2}" y="${unit * 2.6}" width="${tag}" height="19" rx="9.5" fill="${c.name}"/><text y="${unit * 2.6 + 13.5}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${c.nameInk}">${esc(release)}</text></g>`;
  const drawn = new Date(activity.drawn).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const heading = `<text class="sea" x="${title[0]}" y="${title[1]}" font-size="${w > 500 ? 27 : 21}" style="letter-spacing:.5px" fill="${c.ink}">Stark’s Atlas</text><text x="${title[0] + 1}" y="${title[1] + 19}" font-size="11.5" fill="${c.soft}">${islands.size} projects · ${drawn}</text>`;
  const [cx, cy] = compass;
  const rose = [45, 135, 225, 315, 0, 90, 180, 270].map((turn, i) => {
    const long = i < 4 ? 19 : 33;
    return `<g transform="rotate(${turn})"><path d="M0 ${-long}L6 -6L0 0z" fill="${c.frame}"/><path d="M0 ${-long}L-6 -6L0 0z" fill="${turn ? c.name : PAINT.coral}" stroke="${c.frame}" stroke-width=".8"/></g>`;
  }).join("");
  const week = activity.merged.reduce((n, d) => n + d.count, 0);
  const key2 = [
    [`<path d="M0 -10v12M0 -10l10 3l-10 3z" fill="${PAINT.teal}" stroke="${PAINT.teal}" stroke-width="1.5"/>`, "changed in the last 7 days"],
    [`<path d="M-2 -3h14" stroke="${mix("#0e1130", PAINT.wood, c.light)}" stroke-width="6" stroke-dasharray="3.5 1.2"/>`, "a bridge: one depends on the other"],
    [`<path d="M-1 -9h9v9h-9z" fill="${mix("#0e1130", PAINT.roof, Math.max(c.light, 0.8))}"/>`, `cargo: ${week} changes merged in 7 days`],
    [`<path d="M-3 -4h14l-3 5h-8zM4 -5v-6l5 5z" fill="${mix("#13174a", PAINT.coral, Math.max(c.light, 0.8))}"/>`, "ship: the latest release"],
  ].map(([mark, text], i) => `<g transform="translate(${legend[0]} ${legend[1] + i * 20})">${mark}<text x="20" y="0" font-size="12" fill="${c.soft}">${text}</text></g>`).join("");

  const px = panel.x + 18, chars = Math.floor((panel.w - 36) / 6.7);
  const cards = stops.map(({ id }, i) => {
    const n = islands.get(id), { language, stars, release } = activity.repos[id];
    let y = panel.y + 28;
    const out = [`<text x="${px}" y="${y}" font-size="12" fill="${c.soft}">${esc([seas.get(n.domain).title, language].filter(Boolean).join(" · "))}</text>`];
    out.push(`<text x="${px}" y="${(y += 26)}" font-size="20" font-weight="700" fill="${c.ink}">${esc(n.title)}</text>`);
    y += 5;
    for (const line of wrap(n.text, chars)) out.push(`<text x="${px}" y="${(y += 18)}" font-size="13" fill="${c.soft}">${esc(line)}</text>`);
    const links = [...n.dependsOn.map((d) => ["Depends on", d]), ...[...islands.values()].filter((m) => m.dependsOn.includes(id)).map((m) => ["Used by", m.id])];
    for (const [how, other] of links) out.push(`<text x="${px}" y="${(y += 24)}" font-size="13" fill="${c.soft}">${how} <tspan fill="${c.on}" font-weight="600">${esc(islands.get(other).title)}</tspan></text>`);
    if (id === MAIN) out.push(`<text x="${px}" y="${(y += 25)}" font-size="13" font-weight="600" fill="${c.ink}">★ ${stars}<tspan dx="12">${esc(release ?? "")}</tspan></text>`);
    out.push(`<text x="${px}" y="${panel.y + panel.h - 16}" font-size="12" fill="${c.soft}">Next stop: ${esc(islands.get(VOYAGE[(i + 1) % VOYAGE.length]).title)}</text>`);
    return `<g class="a c${i}${i ? "" : " s"}">${out.join("")}</g>`;
  });
  const [lx, ly] = s.at(0.7, -1.7, G + 9.1).split(" ").map(Number);
  const beam = c.beam && activity.repos[MAIN].changed ? `<g transform="translate(${r1(at[MAIN][0] + lx)} ${r1(at[MAIN][1] + ly)}) scale(1 .5)"><g class="beam" fill="#ffe2a0" fill-opacity="${c.beam}"><path d="M0 0L190 -34V34zM0 0L-190 -34V34z"/><path d="M0 0L120 -21.5V21.5zM0 0L-120 -21.5V21.5z"/></g></g>` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>A sea chart of Stark's projects</title><style>${css.join("")}</style>
<defs><clipPath id="card"><rect width="${w}" height="${h}" rx="12"/></clipPath><clipPath id="water"><rect width="64" height="42"/></clipPath></defs><g clip-path="url(#card)">
<rect width="${w}" height="${h}" fill="${c.sea}"/>${waves.map((d, i) => `<path class="v${i + 1}" d="${d.join("")}" fill="none" stroke="${c.wave}" stroke-width="2"/>`).join("")}
${seaNames.join("")}${route}${bridges.join("")}
${land.join("\n")}
${boat}${beam}${heading}
${[...islands.keys()].map((id) => label(id, false)).join("")}${stops.map(({ id }, i) => `<g class="a n${i}${i ? "" : " s"}">${label(id, true)}</g>`).join("")}
<g transform="translate(${cx} ${cy})">${rose}<text y="-38" text-anchor="middle" font-size="12" font-weight="700" fill="${c.frame}">N</text></g>${key2}
<rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="10" fill="${c.card}" stroke="${c.edge}"/>${cards.join("\n")}
<rect x="7" y="7" width="${w - 14}" height="${h - 14}" rx="7" fill="none" stroke="${c.frame}" stroke-width="1"/><rect x="10.5" y="10.5" width="${w - 21}" height="${h - 21}" rx="4" fill="none" stroke="${c.frame}" stroke-width="3" stroke-dasharray="20 20"/><rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="2" fill="none" stroke="${c.frame}" stroke-width="1"/>
<g class="w"><g class="f" shape-rendering="crispEdges">${acts.join("")}<g class="a hop">${strokes}</g><g class="a swim"><g clip-path="url(#water)">${strokes}</g><path d="M4 43h12v2h32v-2h12" fill="none" stroke="${c.light === 1 ? "#ffffff" : c.wave}" stroke-width="2"/></g><path class="a splash" d="M6 38h3v3h-3zM12 28h3v4h-3zM20 20h3v4h-3zM42 20h3v4h-3zM50 28h3v4h-3zM56 38h3v3h-3zM0 32h2v3h-2zM62 32h2v3h-2z" fill="${c.light === 1 ? "#ffffff" : "#8f98de"}"/></g></g>
</g></svg>
`;
}

for (const [size, layout] of Object.entries(LAYOUTS))
  for (const [theme, colors] of Object.entries(THEMES)) writeFileSync(new URL(`${size}-${theme}.svg`, here), draw(layout, colors));
