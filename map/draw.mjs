// Draws the profile as a sea sketched in pen: one island for each project in ../atlas, and Moru swimming between them.
// Counts come from activity.json. Run: node map/draw.mjs, or node map/draw.mjs _site to build the map page too.
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { shore } from "./shore.mjs";

const here = new URL("./", import.meta.url);
const vault = new URL("../atlas/", here);
const font = readFileSync(new URL("gamja-flower.woff2", here)).toString("base64"); // Gamja Flower, SIL Open Font License: gamja-flower-OFL.txt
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
    w: 966, h: 572, k: 1, card: { x: 628, y: 356, w: 318 }, title: [34, 62, 46], dock: [20, 496], boat: [280, 490], legend: [36, 556], sky: [304, 46],
    at: { [MAIN]: [182, 300], reactor: [402, 256], looprelay: [402, 104], framo: [556, 100], dorandoran: [710, 106], dockline: [864, 102], shoot: [862, 252], "stark-bank": [708, 256], "grpc-server-example": [556, 252], attunegraph: [552, 446], "muse-agent": [398, 448] },
    floats: { raft: [192, 490], boat: [298, 414], bottle: [106, 178] }, bottle: [44, 160],
    extras: [["fish", 344, 356], ["fish", 480, 350], ["gull", 262, 152], ["gull", 240, 164]],
  },
  narrow: {
    w: 390, h: 566, k: 0.74, card: { x: 18, w: 350 }, title: [22, 46, 38], dock: [12, 247], boat: [60, 325], legend: [24, 545], sky: [240, 34],
    at: { [MAIN]: [176, 170], reactor: [326, 84], looprelay: [326, 180], framo: [326, 274], dorandoran: [200, 292], dockline: [66, 405], shoot: [198, 392], "stark-bank": [326, 376], "grpc-server-example": [326, 482], attunegraph: [198, 487], "muse-agent": [68, 487] },
    extras: [["fish", 262, 330], ["gull", 34, 108]],
  },
};
// The map page fills a phone's screen, which a README picture should not.
const TALL = {
  w: 390, h: 712, k: 0.8, card: { x: 18, w: 350 }, title: [22, 48, 40], dock: [12, 364], boat: [60, 446], legend: [24, 703], sky: [258, 36],
  at: { [MAIN]: [150, 244], reactor: [326, 130], looprelay: [326, 244], framo: [326, 358], dorandoran: [198, 388], dockline: [66, 542], shoot: [198, 498], "stark-bank": [326, 474], "grpc-server-example": [326, 588], attunegraph: [198, 636], "muse-agent": [68, 636] },
  floats: { raft: [160, 364], boat: [142, 456], bottle: [88, 174] }, bottle: [34, 160],
  extras: [],
};
const THEMES = {
  day: { sea: "#3d6fe3", chalk: "#fff8e6", mark: "#ffd84d", night: 0, window: "#3d6fe3" },
  night: { sea: "#27337c", chalk: "#fff3d2", mark: "#ffd84d", night: 1, window: "#ffd84d" },
};
const SEASON = ["winter", "spring", "summer", "autumn"][Math.floor((Number(activity.drawn.slice(5, 7)) % 12) / 3)]; // redrawn daily, so it follows Seoul
const WINTER = SEASON === "winter";
// A few flat inks, as a small print shop would have.
const INK = "#1a1f4b", PAPER = "#fff6df", SAND = "#e9c98d", RED = "#f2583e", YELLOW = "#ffcb3d", GREEN = "#2f9461", BLUE = "#4a64d8", GREY = "#cfd3e2", WOOD = "#c98a4b", PINK = "#ffa3b1";
const GRASS = WINTER ? "#ffffff" : { spring: "#b9dc7c", summer: "#8ccb6b", autumn: "#e3c565" }[SEASON];
const LEAF = { winter: GREEN, spring: PINK, summer: GREEN, autumn: "#ee8a35" }[SEASON];

const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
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

// A pen that is never quite straight. Colour is laid down apart from the line, so it misses by a little.
let state = 1, edge = "";
const start = (seed) => (state = seed || 1);
const rand = () => ((state = (state * 48271) % 2147483647) / 2147483647);
const jog = (by) => (rand() - 0.5) * 2 * by;
const smooth = (points, closed) => {
  const mid = (p, q) => `${r1((p[0] + q[0]) / 2)} ${r1((p[1] + q[1]) / 2)}`, at = (p) => `${r1(p[0])} ${r1(p[1])}`, n = points.length;
  if (closed) return `M${mid(points[n - 1], points[0])}${points.map((p, i) => `Q${at(p)} ${mid(p, points[(i + 1) % n])}`).join("")}z`;
  return `M${at(points[0])}${points.slice(1, -1).map((p, i) => `Q${at(p)} ${mid(p, points[i + 2])}`).join("")}L${at(points[n - 1])}`;
};
const edges = (points, closed, by) => {
  const out = [];
  points.slice(0, closed ? undefined : -1).forEach((a, i) => {
    const b = points[(i + 1) % points.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, near = Math.min(1.4 / long, 0.2), n = Math.max(1, Math.round(long / 17));
    const on = (t, j) => [a[0] + (b[0] - a[0]) * t + jog(j), a[1] + (b[1] - a[1]) * t + jog(j)];
    out.push([a[0] + jog(by * 0.6), a[1] + jog(by * 0.6)], on(near, 0.2));
    for (let k = 1; k < n; k++) out.push(on(k / n, by));
    out.push(on(1 - near, 0.2));
  });
  if (!closed) out.push(points.at(-1));
  return out;
};
const fill = (color, points, { soft = false, dx = 1.8, dy = 1.4, by = 1 } = {}) => `<path fill="${color}" d="${smooth((soft ? points.map(([x, y]) => [x + jog(by), y + jog(by)]) : edges(points, true, by)).map(([x, y]) => [x + dx, y + dy]), true)}"/>`;
const line = (points, { soft = false, closed = false, w = 2, color = INK, by = 0.9, extra = "", tall = false } = {}) => {
  const d = smooth(soft ? points.map(([x, y]) => [x + jog(by), y + jog(by)]) : edges(points, closed, by), closed), path = (stroke, width) => `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra} d="${d}"/>`;
  return (tall && edge ? path(edge, w + 2.6) : "") + path(color, w);
};
const form = (color, points, o = {}) => fill(color, points, o) + line(points, { ...o, closed: true });
const box = (color, x, y, w, h, o) => form(color, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o);
const ring = (x, y, rx, ry, n = 10) => Array.from({ length: n }, (_, i) => [x + rx * Math.cos((i / n) * 6.283 - 1.9), y + ry * Math.sin((i / n) * 6.283 - 1.9)]);
// A circle whose ends cross, as they do when drawn in one go.
const round = (color, x, y, rx, ry = rx, o = {}) => { const p = ring(x, y, rx, ry); return (color ? fill(color, p, { soft: true, by: rx * 0.05, ...o }) : "") + line([...p, p[0], p[1], p[2]].map(([a, b], i) => (i > 9 ? [a + 0.6, b + 1.2] : [a, b])), { soft: true, by: Math.min(1, rx * 0.06), ...o }); };
const dot = (x, y, r = 1.8, color = INK) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${color}"/>`;
const hatch = (x, y, w, h, n = 5, color = INK) => line(Array.from({ length: n * 2 }, (_, i) => [x + (w * i) / (n * 2 - 1), y + (i % 2 ? 0 : h)]), { w: 1.3, color, by: 0.6 });
const place = ([x, y], what, k = 1) => `<g transform="translate(${r1(x)} ${r1(y)})${k === 1 ? "" : ` scale(${k})`}">${what}</g>`;
const write = (x, y, size, color, text, extra = "") => `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" fill="${color}" stroke="${color}" stroke-width="${r1(size * 0.022)}" ${extra}>${text}</text>`;
const MID = 'text-anchor="middle"';

const pine = (x, y, h = 34) => line([[x, y], [x, y - 8]], { w: 3 }) + form(LEAF, [[x - h * 0.36, y - 6], [x - h * 0.16, y - h * 0.42], [x - h * 0.25, y - h * 0.42], [x, y - h], [x + h * 0.25, y - h * 0.42], [x + h * 0.16, y - h * 0.42], [x + h * 0.36, y - 6]]) + (WINTER ? fill("#ffffff", [[x - h * 0.17, y - h * 0.62], [x, y - h * 1.02], [x + h * 0.17, y - h * 0.62], [x + h * 0.05, y - h * 0.7], [x - h * 0.04, y - h * 0.58]], { dx: 0, dy: 0 }) : "");
const bare = (x, y, h) => line([[x, y], [x + 1, y - h]], { w: 2.8, tall: true }) + [[-0.34, 0.86, 0.45], [0.36, 0.95, 0.55], [-0.2, 1.05, 0.72]].map(([dx, up, from]) => line([[x, y - h * from], [x + h * dx, y - h * up]], { w: 2, tall: true }) + line([[x + h * dx * 0.5, y - h * (from + up) * 0.5 - 2], [x + h * dx, y - h * up - 2.5]], { w: 2.8, color: "#ffffff", by: 0.3 })).join("");
const tree = (x, y, h = 32) => (WINTER ? bare(x, y, h) : line([[x, y], [x + 1, y - h * 0.5]], { w: 3 }) + round(LEAF, x, y - h * 0.68, h * 0.33, h * 0.36) + [[-0.14, 0.76], [0.08, 0.6], [0.1, 0.84]].map(([dx, up]) => line([[x + h * dx, y - h * up], [x + h * dx + 3, y - h * up + 3]], { w: 1.3 })).join(""));
const house = (color, x, y, w, h, c) => box(PAPER, x, y - h, w, h) + form(color, [[x - 5, y - h + 1], [x + w * 0.48, y - h - w * 0.52], [x + w + 5, y - h - 1]]) + (WINTER ? fill("#ffffff", [[x + w * 0.2, y - h - w * 0.24], [x + w * 0.48, y - h - w * 0.55], [x + w * 0.78, y - h - w * 0.24], [x + w * 0.6, y - h - w * 0.2], [x + w * 0.46, y - h - w * 0.3], [x + w * 0.32, y - h - w * 0.17]], { dx: 0, dy: 0 }) : "") + box(c.window, x + w * 0.16, y - h * 0.72, w * 0.24, h * 0.32, { w: 1.5 }) + box(BLUE, x + w * 0.58, y - h * 0.62, w * 0.24, h * 0.62, { w: 1.5 });
const says = (x, y, text) => fill(PAPER, ring(x, y, 17, 11), { soft: true }) + line([...ring(x, y, 17, 11), [x - 6, y - 11]], { soft: true }) + line([[x - 6, y + 10], [x - 11, y + 18], [x + 2, y + 11]]) + write(x, y + 5, 17, INK, text, MID);

const LANDMARKS = {
  [MAIN]: (c) => {
    const side = (t) => [[-19 + 8 * t, -8 - 92 * t], [19 - 5 * t, -8 - 92 * t]], band = (a, b) => fill(RED, [side(a)[0], side(a)[1], side(b)[1], side(b)[0]], { dx: 1.4, dy: 0.5 });
    return pine(-60, -20, 40) + tree(-36, -30, 32) + tree(44, -26, 32) + house(YELLOW, 66, -14, 27, 18, c) + pine(106, -8, 30) +
      fill(PAPER, [...side(0), ...side(1).reverse()]) + band(0.02, 0.2) + band(0.41, 0.6) + band(0.8, 1) + line([side(0)[0], side(1)[0]]) + line([side(0)[1], side(1)[1]]) + [0.2, 0.41, 0.6, 0.8].map((t) => line(side(t), { w: 1.4 })).join("") + line([[-22, -7], [0, -4], [23, -8]], { soft: true }) +
      box(INK, -4, -27, 10, 20, { w: 1.4 }) + box(c.window, -3, -57, 7, 9, { w: 1.5 }) + box(c.window, 0, -84, 6, 8, { w: 1.5 }) + box(PAPER, -17, -108, 38, 8) + [-10, -2, 6, 14].map((x) => line([[x, -108], [x, -101]], { w: 1.2 })).join("") +
      box(YELLOW, -8, -125, 20, 17) + line([[2, -125], [2, -108]], { w: 1.2 }) + form(RED, [[-14, -124], [2, -142], [18, -125]]) + dot(2, -145, 2.6) + house(RED, 36, 14, 38, 24, c) + tree(92, 16, 28) + [[4, 4], [8, 12], [3, 20], [9, 29]].map(([x, y]) => line([[x, y], [x + 7, y + 1]], { w: 1.8 })).join("");
  },
  reactor: () => { const l = [[-6, 0], [2, -24], [-1, -48]], r = [[41, 0], [32, -24], [36, -48]]; return tree(48, 2, 22) + fill(PAPER, [l[0], [l[1][0] + 1, l[1][1]], l[2], r[2], r[1], r[0]]) + fill(RED, [[-0.5, -40], [-1, -48], [36, -48], [35, -39]]) + line(l, { soft: true }) + line(r, { soft: true }) + line([l[0], r[0]]) + round(INK, 17.5, -48, 18, 4.5, { w: 1.6 }) + hatch(24, -20, 7, 14, 3) + [0, 1, 2].map((i) => `<g transform="translate(18 -54)"><g class="puff" style="animation-delay:${r1(-i * 1.4)}s">${round(PAPER, 0, 0, 7, 6, { w: 1.6 })}</g></g>`).join(""); },
  looprelay: () => line([[4, 0], [17, -52], [30, 0]], { tall: true }) + line([[8, -14], [27, -14]], { w: 1.6 }) + line([[8, -14], [23, -30], [12, -30], [27, -14]], { w: 1.6 }) + round(RED, 17, -57, 5) + [0, 1].map((i) => `<g class="ping" style="animation-delay:${-i * 1.1}s">${line([[4 - i * 7, -48], [0 - i * 8, -57], [4 - i * 7, -67]], { soft: true, color: RED, w: 2.4 })}${line([[30 + i * 7, -48], [34 + i * 8, -57], [30 + i * 7, -67]], { soft: true, color: RED, w: 2.4 })}</g>`).join("") + pine(42, 2, 26),
  framo: () => line([[0, -14], [-6, 2]]) + line([[38, -14], [45, 1]]) + line([[19, -50], [19, -58]], { tall: true }) + box(PAPER, -8, -52, 54, 38) + box(RED, -1, -30, 9, 11, { w: 1.4 }) + box(YELLOW, 13, -37, 9, 18, { w: 1.4 }) + box(BLUE, 27, -44, 9, 25, { w: 1.4 }) + line([[-2, -40], [8, -44]], { w: 1.5 }),
  dorandoran: () => form(YELLOW, [[-6, 0], [18, -42], [44, -1]]) + form(INK, [[10, 0], [18, -36], [27, 0]], { w: 1.4 }) + line([[18, -42], [15, -49]], { tall: true }) + line([[18, -42], [22, -49]], { tall: true }) + `<g transform="translate(-14 12)">${line([[-9, 0], [9, -4]], { w: 3 })}${line([[-9, -4], [9, 0]], { w: 3 })}<g class="fire">${form(RED, [[-7, -4], [-8, -12], [-2, -10], [1, -23], [7, -12], [6, -4]], { soft: true, w: 1.7 })}${fill(YELLOW, [[-3, -4], [-1, -11], [4, -4]], { soft: true })}</g></g>`,
  dockline: () => { const crate = (color, x, y) => box(color, x, y - 15, 27, 15) + [6, 13, 20].map((a) => line([[x + a, y - 12], [x + a, y - 3]], { w: 1.2 })).join(""); return round("#8fbf5a", 8, -36, 8, 8) + dot(5, -38, 1.6) + dot(11, -37, 2.4) + line([[4, -32], [7, -33], [9, -31], [12, -32]], { w: 1.3 }) + crate(RED, -8, -14) + crate(YELLOW, -14, 1) + crate(BLUE, 14, 2) + line([[44, 2], [44, -58]], { w: 2.6, tall: true }) + line([[50, -52], [8, -60]], { w: 2.6, tall: true }) + line([[44, -40], [30, -56]], { w: 1.6, tall: true }) + `<g class="sway">${line([[14, -59], [14, -51]], { w: 1.4, tall: true })}${line([[14, -51], [17, -48], [13, -46]], { soft: true, w: 1.8, tall: true })}</g>`; },
  shoot: () => { const bird = (x, color, f) => `<g transform="translate(${x} -22) scale(${f} 1)">${form(color, [[-10, 6], [-17, 3], [-10, -2], [-4, -10], [5, -10], [10, -3], [8, 6], [0, 9]], { soft: true })}${form(YELLOW, [[8, -5], [15, -3], [8, 0]], { w: 1.4 })}${dot(4, -4)}${line([[-6, 0], [-2, 4], [2, 0]], { soft: true, w: 1.5 })}</g>`; return line([[-14, -11], [52, -13]], { w: 2.6 }) + line([[-8, -11], [-8, 1]]) + line([[46, -12], [46, 1]]) + bird(4, PAPER, 1) + bird(34, RED, -1) + `<g class="say1">${says(-4, -48, "hi")}</g><g class="say2">${says(40, -48, "hi!")}</g>`; },
  "stark-bank": () => line([[4, -4], [4, 3]], { w: 4 }) + line([[30, -4], [30, 3]], { w: 4 }) + form(PINK, [[-6, -14], [-2, -30], [16, -36], [36, -29], [43, -14], [33, -3], [14, -1], [0, -4]], { soft: true }) + form(PINK, [[2, -29], [2, -40], [12, -33]], { w: 1.8 }) + round(PINK, -6, -14, 5, 6, { w: 1.8 }) + dot(-8, -14, 1.1) + dot(-5, -13, 1.1) + dot(5, -22) + line([[14, -35], [23, -35]], { w: 3 }) + line([[42, -18], [49, -22], [46, -27], [51, -29]], { soft: true, tall: true }) + `<g transform="translate(18 -42)"><g class="coin">${round(YELLOW, 0, -8, 7, 7)}${line([[0, -11], [0, -5]], { w: 1.6 })}</g></g>`,
  "grpc-server-example": () => { const pole = (x, h) => line([[x, 1], [x + 1, -h]], { w: 3, tall: true }) + line([[x - 8, -h + 6], [x + 9, -h + 5]], { w: 2.4, tall: true }); return pole(-8, 48) + pole(44, 46) + line([[-14, -43], [16, -31], [38, -41]], { soft: true, w: 1.5, tall: true }) + line([[-1, -43], [22, -33], [51, -41]], { soft: true, w: 1.5, tall: true }) + `<g class="sway">${box(PAPER, 9, -34, 20, 14)}${line([[9, -34], [19, -26], [29, -34]], { w: 1.5 })}${dot(19, -25, 2.4, RED)}</g>` + tree(20, 4, 20); },
  attunegraph: () => line([[0, 0], [0, -34]], { tall: true }) + line([[36, 1], [36, -44]], { tall: true }) + line([[18, 6], [18, -12]]) + line([[0, -36], [36, -47]], { w: 1.6, tall: true }) + line([[0, -36], [18, -14]], { w: 1.6, tall: true }) + line([[36, -47], [18, -14]], { w: 1.6, tall: true }) + round(RED, 0, -37, 8) + round(YELLOW, 36, -48, 9) + round(PAPER, 18, -15, 7),
  "muse-agent": () => box(BLUE, -8, -9, 40, 9) + box(PAPER, -4, -18, 34, 9) + box(RED, -7, -27, 37, 9) + box(YELLOW, 0, -34, 27, 7) + line([[46, 1], [50, -26], [36, -50]], { w: 2.4, tall: true }) + form(YELLOW, [[31, -56], [42, -52], [36, -36], [16, -45]]) + line([[38, 1], [54, 1]], { w: 3.4 }),
};
// What Moru holds or wears at each stop.
const helmet = () => form(YELLOW, [[0, -35], [3, -46], [16, -50], [28, -45], [32, -34]], { soft: false }) + line([[-4, -34], [37, -33]], { w: 2.6 });
const PROPS = {
  [MAIN]: () => box(PAPER, 28, -10, 27, 18) + line([[37, -10], [37, 8]], { w: 1.2 }) + line([[46, -10], [46, 8]], { w: 1.2 }) + line([[31, 4], [37, -4], [43, 1], [52, -6]], { color: RED }),
  reactor: helmet, dockline: helmet,
  looprelay: () => form(GREY, [[28, -15], [50, -17], [52, 0], [28, 0]]) + line([[22, 2], [54, 2]], { w: 3 }) + round(RED, 40, -8, 2.5),
  framo: () => line([[28, -6], [50, -27]], { w: 2.6 }) + dot(51, -28, 2.6, RED),
  dorandoran: () => line([[28, -6], [48, -19]]) + box(PAPER, 45, -27, 10, 9),
  shoot: () => says(50, -42, "yo"),
  "stark-bank": () => round(YELLOW, 38, -7, 8) + line([[38, -11], [38, -3]], { w: 1.6 }),
  "grpc-server-example": () => box(PAPER, 28, -14, 24, 16) + line([[28, -14], [40, -5], [52, -14]], { w: 1.6 }),
  attunegraph: () => round(PAPER, 45, -20, 9) + line([[38, -13], [30, -3]], { w: 3.4 }),
  "muse-agent": () => form(RED, [[24, -13], [38, -9], [53, -14], [53, 1], [38, 5], [24, 2]]) + line([[38, -9], [38, 5]]),
};
const TAIL = [[-28, -5], [-40, -7], [-50, -17], [-52, -26], [-44, -24], [-41, -31], [-34, -26], [-30, -15]], BODY = [[-27, 0], [-34, -11], [-29, -26], [-14, -36], [8, -39], [26, -34], [35, -20], [33, -5], [22, 1], [0, 2]];
const moru = (seed, swims) => {
  start(seed);
  const scarf = WINTER && !swims ? fill(RED, [[-4, -10], [14, -5], [33, -9], [32, -3], [14, 1], [-5, -4]], { dx: 0.8, dy: 0.5 }) + line([[-4, -10], [14, -5], [33, -9]], { soft: true, w: 1.6 }) + form(RED, [[-3, -7], [-12, 4], [-5, 7], [3, -4]], { w: 1.6 }) : "";
  return form(BLUE, TAIL, { soft: true }) + form("#eef0f7", BODY, { soft: true }) + line([[-20, -17], [-15, -15]], { w: 1.4 }) + line([[-14, -23], [-9, -21]], { w: 1.4 }) + dot(9, -23, 2.2) + dot(28, -22, 2.2) + round(INK, 19, -18, 2.6, 1.6, { w: 1, dx: 0, dy: 0 }) + line([[14, -14], [17, -12.5], [19, -16], [21, -12.5], [24, -14]], { w: 1.5, by: 0.3 }) +
    [[5, -17, -5, -19], [5, -14, -4, -12], [31, -17, 40, -20], [31, -14, 40, -13]].map(([a, b, x, y]) => line([[a, b], [x, y]], { w: 1.1, by: 0.5 })).join("") + scarf + (swims ? "" : form(BLUE, [[-14, 0], [-24, 5], [-8, 7], [-2, 1]], { soft: true, w: 1.8 }) + form(BLUE, [[16, 1], [14, 7], [30, 7], [27, 0]], { soft: true, w: 1.8 }));
};

const REPO = "https://github.com/wlsdks/";
const SITES = { [MAIN]: ["Website", "https://ontologyatlas.com/en/"], framo: ["Try it", "https://wlsdks.github.io/framo/"] };

// Draws one picture. With `live` it draws the scene of the map page instead, where site/sea.js moves Moru.
function draw(layout, c, live = false) {
  const { w, h, k, card, title, dock, boat, legend, sky, extras, at } = layout;
  for (const id of islands.keys()) if (!at[id] || !LANDMARKS[id] || !PROPS[id] || !VOYAGE.includes(id)) throw new Error(`${id} needs a place in LAYOUTS, a LANDMARK, a PROP and a stop in VOYAGE`);
  const wideOf = (id) => (id === MAIN ? 122 : 54), highOf = (id) => (id === MAIN ? 50 : 21);
  edge = c.night ? "#a9b4f2" : "";
  const draws = (id, what) => (start(hash(id + what) % 1e6), "");

  const drawn = [...islands.keys()].sort((a, b) => at[a][1] - at[b][1]).map((id) => {
    draws(id, "land");
    const n = id === MAIN ? 15 : 10, coast = ring(0, 0, wideOf(id), highOf(id), n).map(([x, y]) => { const s = 1 + jog(0.07); return [x * s, y * s]; }), low = coast.map(([x, y]) => [x * 0.98, y + 9]);
    const foam = line(ring(0, 6, wideOf(id) + 13, highOf(id) + 12, n + 2), { soft: true, closed: true, color: c.chalk, w: 1.8, by: 2, extra: 'stroke-dasharray="26 11" stroke-opacity=".75"' });
    const ticks = coast.filter(([x, y]) => y > highOf(id) * 0.3).map(([x, y]) => line([[x * 0.96, y + 3], [x * 0.95, y + 8]], { w: 1.2 })).join("");
    const patch = fill(GRASS, coast.map(([x, y]) => [x * 0.84, y * 0.76 - 1]), { soft: true, dx: 2.5, dy: 0, by: 2.5 });
    const blades = Array.from({ length: id === MAIN ? 9 : 3 }, () => { const a = rand() * 6.28, r = 0.3 + rand() * 0.4, x = Math.cos(a) * r * wideOf(id), y = Math.sin(a) * r * highOf(id); return WINTER ? dot(x, y, 1.1, GREY) : line([[x - 3, y - 4], [x, y], [x + 3, y - 5]], { w: 1.2 }); }).join("");
    const flag = activity.repos[id].changed ? place(id === MAIN ? [-100, 4] : [-36, -6], line([[0, 0], [0, -36]], { w: 2.4, tall: true }) + `<g class="wave">${form(RED, [[1, -36], [24, -29], [1, -20]])}</g>`) : "";
    return [id, place(at[id], foam + form(SAND, low, { soft: true }) + form(PAPER, coast, { soft: true, dx: 0.8, dy: 0.6 }) + ticks + patch + blades + flag + LANDMARKS[id](c), k)];
  });
  const land = drawn.map(([, picture]) => picture).join("\n");

  // A raft with one pile for each of the last seven full days of merged changes, a crate for every ten.
  draws(MAIN, "dock");
  // A busy week gets bigger crates, so a stack never grows into the islands.
  const most = Math.max(...activity.merged.map((d) => d.count)), crate = [10, 20, 30, 50, 100, 200].find((n) => most / n <= (k < 1 ? 5 : 8)) ?? 500;
  const raft = place(dock, [14, 62, 110].map((x) => line([[x, 8], [x + 1, 17]], { w: 3 })).join("") + box(WOOD, 0, 0, 128, 9) + [30, 62, 96].map((x) => line([[x, 1], [x, 8]], { w: 1.2 })).join("") + activity.merged.map(({ day, count }, i) => {
    const x = 5 + i * 17.3, crates = Math.ceil(count / crate);
    return Array.from({ length: crates }, (_, j) => box([RED, YELLOW, PAPER, BLUE][(i * 3 + j * (1 + (i % 2))) % 4], x + jog(1), -8 * (j + 1), 13, 7.6, { w: 1.4, by: 0.5, dx: 0.9, dy: 0.5 })).join("") + write(x + 7, -8 * crates - 5, 15, c.chalk, count, MID) + write(x + 7, 27, 14, c.chalk, new Date(day).toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" }), MID);
  }).join(""), k);

  // Moru's voyage: rest, hop in, swim, hop out.
  const stand = (id) => (id === MAIN ? [at[id][0] - 42 * k, at[id][1] + 27 * k] : [at[id][0] - 27 * k, at[id][1] + 10 * k]);
  const reach = (id) => (wideOf(id) + 24) * k;
  const each = (what) => Object.fromEntries([...islands.keys()].map((id) => [id, what(id)])), chart = { at, stands: each(stand), reach: each(reach), k, w };
  const HOP = 0.55, SPEED = 95, track = [], stops = [], splashes = [];
  let now = 0;
  VOYAGE.forEach((id, i) => {
    const stay = id === MAIN ? 7 : 5;
    stops.push({ id, from: now, to: now + stay });
    track.push([now, ...stand(id), 1, "rest"]);
    now += stay;
    const next = VOYAGE[(i + 1) % VOYAGE.length], [ax, ay] = stand(id), [bx, by] = stand(next), long = Math.hypot(bx - ax, by - ay), face = bx >= ax ? 1 : -1, ux = (bx - ax) / long, uy = (by - ay) / long;
    const from = shore(chart, id, ux, uy, true), to = shore(chart, next, ux, uy, false);
    const hop = (p, q, high = 34) => { for (let j = 0; j < 8; j++) track.push([now + (HOP * j) / 8, p[0] + ((q[0] - p[0]) * j) / 8, p[1] + ((q[1] - p[1]) * j) / 8 - high * Math.sin((Math.PI * j) / 8), face, "hop"]); now += HOP; };
    // With another island in the way there is no water to swim in, so Moru leaps the whole gap.
    if (Object.entries(at).some(([other, [x, y]]) => other !== id && other !== next && Math.abs(to[0] - x) < (wideOf(other) + 30) * k && Math.abs(to[1] - y) < 45 * k)) return hop([ax, ay], [bx, by], 46);
    hop([ax, ay], from);
    splashes.push(now);
    const swim = Math.max(0.6, Math.hypot(to[0] - from[0], to[1] - from[1]) / SPEED);
    for (let j = 0; j < 6; j++) track.push([now + (swim * j) / 6, from[0] + ((to[0] - from[0]) * j) / 6, from[1] + ((to[1] - from[1]) * j) / 6, face, "swim"]);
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
    `@font-face{font-family:Gamja Flower;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:"Gamja Flower",ui-rounded,"Comic Sans MS",sans-serif}`,
    `.a{animation-duration:${loop};animation-iteration-count:infinite;animation-timing-function:step-end;visibility:hidden}.a.s{visibility:visible}`,
    `.w{animation:w ${loop} linear infinite;transform:${put(...stand(MAIN))}}@keyframes w{${track.map(([when, x, y]) => `${pct(when)}{transform:${put(x, y)}}`).join("")}}`,
    `.f{animation:f ${loop} step-end infinite}@keyframes f{${track.map(([when, , , d]) => `${pct(when)}{transform:scaleX(${d})}`).join("")}}`,
    `.land{animation-name:land}@keyframes land{${during("rest")}}.air{animation-name:air}@keyframes air{${during("hop")}}.swim{animation-name:swim}@keyframes swim{${during("swim")}}`,
    `.splash{animation-name:splash}@keyframes splash{${steps([[0, 0], ...splashes.flatMap((when) => [[when, 1], [when + 0.35, 0]]), [total, 0]])}}`,
  ];
  const living = [
    // Two drawings of the same thing, swapped: the line shivers as it does in a flip book.
    `.k1{animation:k .7s step-end infinite}.k2{animation:k .7s step-end -.35s infinite;opacity:0}@keyframes k{0%{opacity:1}50%,100%{opacity:0}}`,
    `.bob{animation:bob .7s step-end infinite}@keyframes bob{0%{transform:rotate(-3deg)}50%{transform:translateY(2px) rotate(3deg)}}`,
    `.puff{animation:puff 4.2s linear infinite;opacity:0}@keyframes puff{0%{transform:scale(.4);opacity:0}10%,70%{opacity:1}100%{transform:translate(10px,-17px) scale(1);opacity:0}}`,
    `.ping{animation:ping 1.4s step-end infinite}@keyframes ping{0%{opacity:1}50%,100%{opacity:0}}`,
    `.fire{animation:fire .6s step-end infinite}@keyframes fire{0%{transform:scale(1,1)}50%{transform:scale(-.9,1.12)}}`,
    `.say1{animation:say 4s step-end infinite}.say2{animation:say 4s step-end -2s infinite}@keyframes say{0%{opacity:1}50%,100%{opacity:0}}`,
    `.coin{animation:coin 2.4s ease-in infinite}@keyframes coin{0%{transform:translateY(-10px);opacity:1}45%,60%{transform:translateY(0);opacity:1}75%,100%{transform:translateY(12px);opacity:0}}`,
    `.sway{animation:sway 1.6s ease-in-out infinite alternate}@keyframes sway{from{transform:translate(-2px,-1px)}to{transform:translate(3px,3px)}}.ship{animation:ship 1.4s step-end infinite}@keyframes ship{0%{transform:rotate(-2deg)}50%{transform:translateY(2px) rotate(2deg)}}`,
    `.wave{animation:wave .8s step-end infinite}@keyframes wave{0%{transform:skewY(-3deg)}50%{transform:skewY(6deg)}}.beam{animation:beam 11s linear infinite}@keyframes beam{to{transform:rotate(360deg)}}`,
  ];
  css.push(...living);
  stops.forEach(({ from, to }, i) => css.push(`.n${i}{animation-name:n${i}}@keyframes n${i}{${span(from, to)}}.c${i}{animation-name:c${i}}@keyframes c${i}{${span(from, stops[i + 1]?.from ?? total)}}`));
  css.push(`@media(prefers-reduced-motion:reduce){*{animation:none!important}}`);

  const twice = (what) => `<g class="k1">${what(11)}</g><g class="k2">${what(77)}</g>`;
  const wavelet = (seed) => (start(seed), line([[-46, 1], [-36, 6], [-26, 0], [-14, 6], [-2, 0], [10, 6], [22, 0], [32, 6], [42, 1]], { soft: true, color: c.chalk, w: 2.6 }));
  const drops = [[-30, -8, -38, -18], [-16, -20, -19, -32], [4, -24, 5, -37], [22, -20, 27, -32], [36, -8, 45, -17]];
  start(5);
  const splash = drops.map(([a, b, x, y]) => line([[a, b], [x, y]], { color: c.chalk, w: 2.6 })).join("");
  const walker = `<g class="w"><g transform="scale(${Math.max(0.8, k * 0.94)})"><g class="f"><g class="a splash">${splash}</g><g class="a land s">${twice((n) => moru(n, false))}</g><g class="a air">${moru(11, false)}</g><g class="a swim"><g clip-path="url(#sea)"><g class="bob"><g transform="translate(0 8)">${moru(11, true)}</g></g></g>${twice(wavelet)}</g></g>${stops.map(({ id }, i) => `<g class="a n${i}${i ? "" : " s"}">${twice((n) => (start(n), PROPS[id]()))}</g>`).join("")}</g></g>`;

  const label = (id, on) => {
    draws(id, "label");
    const text = islands.get(id).title, size = (id === MAIN ? 25 : 19) * (k < 1 ? 0.86 : 1), x = at[id][0] + (id === MAIN ? 26 * k : 0), y = at[id][1] + (highOf(id) + 12) * k + size * 0.95, wide = text.length * size * 0.41;
    return (on ? "" : `<text x="${r1(x)}" y="${r1(y)}" font-size="${r1(size)}" stroke="${c.sea}" stroke-width="7" stroke-linejoin="round" ${MID}>${esc(text)}</text>`) + write(x, y, r1(size), on ? c.mark : c.chalk, esc(text), MID) + (on ? line([[x - wide / 2 - 2, y + 6], [x, y + 4], [x + wide / 2 + 3, y + 6], [x - wide / 4, y + 10]], { soft: true, color: c.mark, w: 2.6 }) : "");
  };
  start(3);
  const route = `<path d="${smooth(VOYAGE.map((id) => [at[id][0], at[id][1] + 6]).concat([at[MAIN]]), false)}" fill="none" stroke="${c.chalk}" stroke-width="2" stroke-dasharray="7 10" stroke-linecap="round" stroke-opacity=".6"/>`;
  const bridges = [...islands.values()].flatMap((n) => n.dependsOn.map((other) => {
    const [[ax, ay], [bx, by]] = [at[n.id], at[other]], arc = (d) => [0, 0.25, 0.5, 0.75, 1].map((t) => [ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(Math.PI * t) * 12 * k + d]), a = arc(-5), b = arc(6), count = Math.round(Math.hypot(bx - ax, by - ay) / 9);
    return fill(WOOD, [...a, ...b.reverse()], { soft: true }) + line(a, { soft: true }) + line(arc(6), { soft: true }) + Array.from({ length: count }, (_, i) => { const t = i / count, x = ax + (bx - ax) * t, y = ay + (by - ay) * t - Math.sin(Math.PI * t) * 11 * k; return line([[x, y - 5], [x + 1, y + 6]], { w: 1.3 }); }).join("");
  })).join("");

  start(21);
  const clear = (x, y) => !Object.entries(at).some(([id, [a, b]]) => Math.abs(x - a) < (wideOf(id) + 30) * k && y > b - 75 * k && y < b + (highOf(id) + 36) * k) && !(x < title[0] + 220 && y < title[1] + (live ? 70 : 44)) && !(card.y && x > card.x - 24 && y > card.y - 14) && Math.abs(y - legend[1]) > 16 && !(x < dock[0] + 150 * k && y > dock[1] - 104 * k && y < dock[1] + 70 * k) && Math.hypot(x - boat[0], y - boat[1]) > 80 * k && Math.hypot(x - sky[0], y - sky[1]) > 52 * k && !extras.some(([, a, b]) => Math.hypot(x - a, y - b) < 30);
  const scatter = (i) => [(i * 0.7548777) % 1, (i * 0.5698403) % 1];
  const inside = Array.from({ length: Math.round((w * h) / 5200) }, (_, i) => (live ? [scatter(i + 1)[0] * (w - 40) + 20, scatter(i + 1)[1] * (h - 40) + 20] : [((i * 197 + 61) % (w - 40)) + 20, ((i * 331 + 97) % (h - 40)) + 20])).filter(([x, y]) => clear(x, y));
  // On the map page the sea goes on to the edges of the window.
  const beyond = Array.from({ length: live ? Math.round((w * h) / 900) : 0 }, (_, i) => [scatter(i)[0] * w * 2.4 - w * 0.7, scatter(i)[1] * h * 2.4 - h * 0.7]).filter(([x, y]) => x < -14 || x > w + 14 || y < -10 || y > h + 10);
  const marks = [...inside, ...beyond].map(([x, y], i) => (c.night && i % 2 ? line([[x - 3, y], [x + 3, y]], { color: c.mark, w: 1.6 }) + line([[x, y - 3], [x, y + 3]], { color: c.mark, w: 1.6 }) : line([[x - 8, y], [x - 4, y - 4], [x, y], [x + 4, y - 4], [x + 8, y]], { soft: true, color: c.chalk, w: 1.8, extra: 'stroke-opacity=".7"' }))).join("");
  const creature = { fish: () => form(YELLOW, [[-9, 0], [-2, -6], [8, -3], [12, 0], [7, 4], [-2, 5]], { soft: true, w: 1.7 }) + form(YELLOW, [[-8, 0], [-16, -6], [-15, 6]], { w: 1.7 }) + dot(6, -1, 1.3), gull: () => (c.night ? "" : line([[-9, -3], [-4, -7], [0, 0], [5, -7], [10, -4]], { soft: true, color: c.chalk })) };
  const animals = extras.filter(([kind]) => !live || kind !== "fish").map(([kind, x, y]) => place([x, y], creature[kind](), k)).join("");
  const above = place(sky, c.night ? fill(YELLOW, [[4, -18], [-10, -13], [-15, 2], [-7, 15], [8, 17], [15, 9], [2, 7], [-4, -4]], { soft: true, dx: 0, dy: 0 }) : round(YELLOW, 0, 0, 14, 14, { color: c.chalk }) + Array.from({ length: 9 }, (_, i) => { const a = i * 0.7; return line([[Math.cos(a) * 20, Math.sin(a) * 20], [Math.cos(a) * 27, Math.sin(a) * 27]], { color: YELLOW, w: 2.4 }); }).join(""), k);

  const { release, stars } = activity.repos[MAIN];
  const ship = !release ? "" : place(boat, `<g class="ship">${line([[0, -10], [1, -58]], { w: 2.6, tall: true })}${form(PAPER, [[4, -54], [32, -18], [4, -17]])}${form(RED, [[-3, -46], [-22, -18], [-3, -17]])}${form(PAPER, [[-38, -11], [39, -12], [27, 11], [-27, 11]])}${write(0, 6, 17, INK, esc(release), MID)}</g>${line([[-46, 12], [-34, 17], [-22, 11], [-10, 17], [2, 11], [14, 17], [26, 11], [38, 17], [48, 12]], { soft: true, color: c.chalk, w: 2.4 })}${write(0, 34, 16, c.chalk, "latest release", MID)}`, k < 1 ? 0.86 : 1);

  const week = activity.merged.reduce((n, d) => n + d.count, 0);
  const heading = write(title[0], title[1], title[2], c.chalk, "Stark’s Atlas") + write(title[0] + 2, title[1] + 22, 18, c.chalk, `${week} ${k < 1 ? "" : "changes "}merged in 7 days`);
  const key = place(legend, line([[0, 4], [0, -13]], { color: c.chalk }) + form(RED, [[1, -13], [13, -9], [1, -4]], { w: 1.4 })) + write(legend[0] + 20, legend[1] + 4, 16, c.chalk, "changed in 7 days") + place([legend[0] + 142, legend[1]], [0, 5, 10].map((x) => box(YELLOW, 0, 2 - x * 1.3, 11, 6, { w: 1.3, by: 0.4 })).slice(0, 2).join("")) + write(legend[0] + 160, legend[1] + 4, 16, c.chalk, `${crate} changes`);

  const px = card.x + 20, chars = Math.floor((card.w - 38) / 6.8);
  const sheet = (points) => form(PAPER, points, { w: 2.4, by: 1.3, dx: 4, dy: 4 }), end = 'text-anchor="end"';
  const go = ([text, url], x, y) => `<a class="go" href="${url}"><rect x="${x - 8}" y="${y - 24}" width="${r1(text.length * 7.4 + 14)}" height="36" fill="transparent"/>${write(x, y, 18, BLUE, text)}${line([[x, y + 5], [x + text.length * 7.3, y + 4]], { color: BLUE, w: 1.8 })}</a>`;
  // In the wide map notes open in the corner. On a phone a note opens beside `x`, under `foot` or over `head`.
  const note = (cls, { title, rows, tag, right, links = [], x, foot, head }) => {
    const left = card.x, far = card.x + card.w, more = links.length ? 34 : 0;
    const body = (y) => line([[px - 2, y - 3], [px + title.length * 6, y - 5], [px + title.length * 12.5, y - 3]], { soft: true, color: YELLOW, w: 9 }) + write(px, y, 30, INK, esc(title)) + rows.map((row, j) => write(px, y + 25 + j * 20, 17.5, INK, esc(row))).join("");
    const ways = (y) => { let at = px; return links.map((way) => { const drawn = go(way, r1(at), y + 34 + rows.length * 20); at += way[0].length * 7.4 + 28; return drawn; }).join(""); };
    if (card.y) {
      const low = card.y + 78 + rows.length * 20 + more;
      return `<g class="${cls}">${sheet([[left, card.y], [far, card.y], [far, low], [left, low]])}${write(px, card.y + 26, 17, RED, esc(tag))}${right && write(far - 20, card.y + 26, 17, INK, right, end)}${body(card.y + 57)}${ways(card.y + 57)}</g>`;
    }
    const tall = 52 + rows.length * 20 + more, below = foot + tall < h - 8, top = below ? foot : head - tall, low = top + tall;
    const points = below ? [[left, top], [x - 9, top], [x, top - 12], [x + 9, top], [far, top], [far, low], [left, low]] : [[left, top], [far, top], [far, low], [x + 9, low], [x, low + 12], [x - 9, low], [left, low]];
    return `<g class="${cls}">${sheet(points)}${right && write(far - 20, top + 30, 17, INK, right, end)}${body(top + 32)}${ways(top + 32)}</g>`;
  };
  const spoken = (id, title, text) => `note" data-id="${id}" data-says="${esc(`${title}. ${text}`).replace(/"/g, "&quot;").replace(/\s+/g, " ")}`;
  const cards = stops.map(({ id }, i) => {
    draws(id, "card");
    const n = islands.get(id), [how, other] = n.dependsOn.length ? ["needs", n.dependsOn[0]] : ["used by", [...islands.values()].find((m) => m.dependsOn.includes(id))?.id], [x, y] = at[id];
    return note(live ? spoken(id, n.title, n.text) : card.y ? `a c${i}${i ? "" : " s"}` : `a n${i}${i ? "" : " s"}`, {
      title: n.title, rows: wrap(n.text, chars), tag: groups.get(n.domain).title.toLowerCase() + (live && activity.repos[id].language ? `, in ${activity.repos[id].language}` : ""),
      right: id === MAIN ? `★ ${stars}` : other ? `${how} ${esc(islands.get(other).title)}` : "", links: live ? [["Open on GitHub", REPO + id], SITES[id]].filter(Boolean) : [],
      x, foot: y + (highOf(id) + 12) * k + (id === MAIN ? 46 : 38), head: y - 66 * k - 12,
    });
  }).join("\n");
  const beam = c.night && activity.repos[MAIN].changed ? place([at[MAIN][0] + 2 * k, at[MAIN][1] - 116 * k], `<g transform="scale(1 .45)"><g class="beam" fill="${YELLOW}" fill-opacity=".2"><path d="M0 0L170 -38L176 34z"/><path d="M0 0L-172 -34L-168 38z"/></g></g>`) : "";

  if (live) {
    const size = Math.max(0.8, k * 0.94), hint = write(title[0] + 2, title[1] + 44, 17, c.mark, k < 1 ? "Tap an island, or drag to sail" : "Click, drag or use arrow keys", 'id="hint"');
    const isle = ([id, picture]) => { const [x, y] = at[id], half = wideOf(id) * k, top = (id === MAIN ? 150 : 66) * k; return `<g class="isle" data-id="${id}" tabindex="0" role="button" aria-label="${esc(islands.get(id).title)}"><rect x="${r1(x - half)}" y="${r1(y - top)}" width="${r1(half * 2)}" height="${r1(top + (highOf(id) + 12) * k + 28)}" fill="transparent"/>${picture}<g class="off">${label(id, false)}</g><g class="on">${label(id, true)}</g></g>`; };
    const seal = `<g id="moru" class="rest"><g transform="scale(${size})"><g class="turn"><g class="splash">${splash}</g><g class="land">${twice((n) => moru(n, false))}</g><g class="air">${moru(11, false)}</g><g class="swim"><g clip-path="url(#sea)"><g class="bob"><g transform="translate(0 8)">${moru(11, true)}</g></g></g>${twice(wavelet)}</g></g>${VOYAGE.map((id) => `<g class="prop" data-id="${id}">${twice((n) => (start(n), PROPS[id]()))}</g>`).join("")}</g></g>`;
    const s = k < 1 ? 0.86 : 1, { floats } = layout;
    const clip = (text, most) => { const [row, ...rest] = wrap(text[0].toUpperCase() + text.slice(1).replace(/[^ -~]/g, ""), most); return rest.length ? `${row.replace(/[ ,.:]+$/, "")}...` : row; };
    const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const flask = place(layout.bottle, `<g class="ship"><g transform="rotate(24)">${form(c.night ? "#8fb7d6" : "#bfe3ea", [[-8, 14], [-9, -8], [-4, -16], [-4, -25], [4, -25], [4, -16], [9, -8], [8, 14]], { soft: true })}${form(PAPER, [[-4, 8], [-4, -9], [4, -10], [4, 7]], { w: 1.5 })}${line([[-4, -1], [4, -2]], { color: RED, w: 1.8 })}${form(WOOD, [[-3, -25], [-3, -31], [3, -31], [3, -25]], { w: 1.7 })}</g></g>${line([[-26, 12], [-16, 17], [-6, 11], [4, 17], [14, 11], [24, 16]], { soft: true, color: c.chalk, w: 2.4 })}`, s);
    const spots = [
      { id: "raft", name: "This week", picture: raft, x: dock[0] + 64 * s, foot: dock[1] + 42 * s, head: dock[1] - 92 * s, box: [dock[0] - 6, dock[1] - 84 * s, 142 * s, 116 * s], under: [dock[0] + 20 * s, dock[1] + 31 * s, 88 * s],
        tag: "the raft", text: `${week} changes in 7 days. Newest features:`, list: activity.news ?? [], links: [["See them all", `${REPO}${MAIN}/pulls?q=is%3Apr+is%3Amerged`]] },
      release && { id: "boat", name: release, picture: ship, x: boat[0], foot: boat[1] + 56 * s, head: boat[1] - 74 * s, box: [boat[0] - 48 * s, boat[1] - 62 * s, 98 * s, 102 * s], under: [boat[0] - 42 * s, boat[1] + 41 * s, 84 * s],
        tag: "latest release", text: `The newest Ontology Atlas${activity.repos[MAIN].released ? `, out since ${day(activity.repos[MAIN].released)}` : ""}. For macOS, Linux and Windows (beta).`, links: [["Release notes", `${REPO}${MAIN}/releases/latest`], ["Download", "https://ontologyatlas.com/en/download/"]] },
      { id: "bottle", name: "Say hello", picture: flask, x: layout.bottle[0], foot: layout.bottle[1] + 42 * s, head: layout.bottle[1] - 48 * s, box: [layout.bottle[0] - 28 * s, layout.bottle[1] - 38 * s, 62 * s, 64 * s], under: [layout.bottle[0] - 20 * s, layout.bottle[1] + 26 * s, 42 * s],
        tag: "a message in a bottle", text: "I am Stark, and I build what is on these islands. My blog is in Korean.", links: [["Blog", "https://curiousjinan.tistory.com/"], ["X", "https://x.com/stark9777"], ["GitHub", "https://github.com/wlsdks"]] },
    ].filter(Boolean);
    const buoy = ({ id, name, picture, box: [x, y, wide, high], under: [a, b, long] }) => `<g class="isle" data-id="${id}" tabindex="0" role="button" aria-label="${esc(name)}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(wide)}" height="${r1(high)}" fill="transparent"/>${picture}<g class="on">${line([[a, b], [a + long / 2, b - 2], [a + long, b], [a + long * 0.3, b + 4]], { soft: true, color: c.mark, w: 2.6 })}</g></g>`;
    const letters = spots.map(({ id, name, text, list = [], ...rest }) => note(spoken(id, name, [text, ...list].join(" ")), { ...rest, title: name, right: "", rows: [...wrap(text, chars), ...list.map((item) => `- ${clip(item, chars - 5)}`)] })).join("");
    const pools = Array.from({ length: 400 }, (_, i) => [scatter(i + 7)[0] * (w - 60) + 30, scatter(i + 7)[1] * (h - 60) + 30]).filter(([x, y]) => clear(x, y) && !Object.entries(at).some(([id, [a, b]]) => Math.abs(x - a) < (wideOf(id) + 24) * k && y > b - (id === MAIN ? 170 : 80) * k && y < b + (highOf(id) + 58) * k) && !(x < title[0] + 262 && y < title[1] + 74) && !Object.values(floats).some(([a, b]) => Math.hypot(x - a, y - b) < 60 * k) && Math.hypot(x - layout.bottle[0], y - layout.bottle[1]) > 50 * k).map((p) => p.map(r1));
    const shoal = Array.from({ length: k < 1 ? 3 : 4 }, () => `<g class="fish" aria-hidden="true"><circle r="24" fill="transparent"/><g class="drift">${place([0, 0], creature.fish(), Math.max(k, 0.9))}</g></g>`).join("");
    const svg = `<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="Stark's Atlas: a map of ${islands.size} projects"><style>${living.join("")}</style><defs><clipPath id="sea"><rect x="-70" y="-70" width="140" height="73"/></clipPath></defs>${marks}${animals}${route}${shoal}<g id="under"></g>${bridges}${drawn.map(isle).join("")}${spots.map(buoy).join("")}<g class="still">${beam}${heading}${hint}${key}</g><g class="lamp" tabindex="0" role="button" aria-label="${c.night ? "Switch to day" : "Switch to night"}"><circle cx="${sky[0]}" cy="${sky[1]}" r="30" fill="transparent"/>${above}</g>${cards}${letters}<g id="over">${seal}</g></svg>`;
    return { ...chart, h, sea: c.sea, floats, pools, wide: each((id) => (wideOf(id) + 18) * k), high: each((id) => (highOf(id) + 24) * k), svg };
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>A small sea of Stark's projects</title>
<!-- Lettering: Gamja Flower, Copyright (c) YoonDesign Inc., SIL Open Font License 1.1: https://openfontlicense.org, full text in gamja-flower-OFL.txt. The drawing itself is original. -->
<style>${css.join("")}</style>
<defs><clipPath id="all"><rect width="${w}" height="${h}" rx="6"/></clipPath><clipPath id="sea"><rect x="-70" y="-70" width="140" height="73"/></clipPath></defs><g clip-path="url(#all)">
<rect width="${w}" height="${h}" fill="${c.sea}"/>${marks}${above}${animals}${route}${bridges}
${land}
${raft}${ship}${beam}${heading}${key}
${[...islands.keys()].map((id) => `<g>${label(id, false)}</g>`).join("")}${stops.map(({ id }, i) => `<g class="a n${i}${i ? "" : " s"}">${label(id, true)}</g>`).join("")}
${cards}
${walker}
</g></svg>
`;
}

for (const [size, layout] of Object.entries(LAYOUTS))
  for (const [theme, colors] of Object.entries(THEMES)) writeFileSync(new URL(`${size}-${theme}.svg`, here), draw(layout, colors));

if (process.argv[2]) {
  const out = new URL(`${process.argv[2]}/`, `file://${process.cwd()}/`);
  mkdirSync(out, { recursive: true });
  cpSync(new URL("../site/", here), out, { recursive: true });
  for (const file of ["shore.mjs", "gamja-flower.woff2", "gamja-flower-OFL.txt"]) cpSync(new URL(file, here), new URL(file, out));
  edge = "";
  writeFileSync(new URL("moru.svg", out), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-56 -62 96 96">${moru(11, false)}</svg>`);
  for (const [size, layout] of Object.entries({ wide: LAYOUTS.wide, narrow: TALL }))
    for (const [theme, colors] of Object.entries(THEMES)) writeFileSync(new URL(`${size}-${theme}.json`, out), JSON.stringify(draw(layout, colors, true)));
}
