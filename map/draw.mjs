// Draws the profile map from the Markdown in ../atlas and the counts in activity.json. Run: node map/draw.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const here = new URL("./", import.meta.url);
const vault = new URL("../atlas/", here);
const activity = JSON.parse(readFileSync(new URL("activity.json", here), "utf8"));
const moru = JSON.parse(readFileSync(new URL("moru.json", here), "utf8"));

const read = (file) => {
  const [, head, body] = readFileSync(new URL(file, vault), "utf8").split(/^---$/m);
  const field = (name) => head.match(new RegExp(`^${name}: (.+)$`, "m"))?.[1];
  const list = (name) => (field(name) ?? "[]").slice(1, -1).split(", ").filter(Boolean);
  return {
    file, slug: field("slug"), kind: field("kind"), title: field("title"), domain: field("domain"),
    dependsOn: list("dependencies"), text: body.trim().split("\n\n")[0],
  };
};
const folder = (name) => readdirSync(new URL(`${name}/`, vault)).filter((f) => f.endsWith(".md")).map((f) => read(`${name}/${f}`));
const nodes = new Map([read("stark.md"), ...folder("domains"), ...folder("capabilities")].map((n) => [n.slug.split("/").pop(), n]));
const key = (slug) => slug.split("/").pop();

const LAYOUTS = {
  wide: {
    w: 846, h: 480, panel: { x: 580, y: 24, w: 242, h: 262 }, week: { x: 580, y: 298, w: 242, h: 158 }, legend: [28, 424],
    at: {
      stark: [290, 262], "agent-tools": [176, 196], "apps-and-games": [424, 178], "server-projects": [382, 352],
      "ontology-atlas": [82, 108], looprelay: [232, 92], "muse-agent": [58, 244], attunegraph: [88, 372], reactor: [212, 338],
      framo: [368, 84], dorandoran: [498, 100], dockline: [520, 236], shoot: [508, 332], "stark-bank": [464, 418], "grpc-server-example": [300, 418],
    },
  },
  narrow: {
    w: 390, h: 850, panel: { x: 14, y: 452, w: 362, h: 218 }, week: { x: 14, y: 682, w: 362, h: 154 }, legend: [18, 388],
    at: {
      stark: [200, 236], "agent-tools": [128, 172], "apps-and-games": [292, 160], "server-projects": [262, 322],
      "ontology-atlas": [62, 86], looprelay: [174, 82], "muse-agent": [42, 216], attunegraph: [62, 330], reactor: [138, 290],
      framo: [252, 76], dorandoran: [340, 84], dockline: [342, 240], shoot: [346, 324], "stark-bank": [322, 392], "grpc-server-example": [216, 392],
    },
  },
};
const THEMES = {
  dark: { bg: "#0a0a0d", grid: "#141419", line: "#3b3b45", stroke: "#80808c", fill: "#1c1c22", dot: "#5d5d66", name: "#a3a3ac", domain: "#d2d0c9", root: "#d4b478", ink: "#f3f2ee", soft: "#a4a29b", on: "#9aa0f0", panel: "#17171c", edge: "#2b2b33", fresh: "#3fbfae" },
  light: { bg: "#fafaf8", grid: "#efefec", line: "#c9c9cf", stroke: "#8a8a96", fill: "#ffffff", dot: "#b4b4bd", name: "#5f5f6a", domain: "#2f2f36", root: "#8a6420", ink: "#18181c", soft: "#5f5f66", on: "#5e6ad2", panel: "#ffffff", edge: "#dcdce0", fresh: "#16897b" },
};

// The walk: each stop is opened when Moru reaches it. Nodes between stops are only passed.
const START = "ontology-atlas";
const WALK = [
  START, "agent-tools", "looprelay!", "agent-tools", "muse-agent!", "attunegraph!", "agent-tools", "reactor!", "agent-tools", "stark", "apps-and-games", "framo!",
  "apps-and-games", "dorandoran!", "apps-and-games", "dockline!", "apps-and-games", "stark", "server-projects", "shoot!", "server-projects", "stark", "agent-tools", START,
];
const SPEED = 120, STAY = 4, FIRST_STAY = 5.4;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const r1 = (n) => Math.round(n * 10) / 10;
const radius = (id) => ({ project: 15, domain: 15 })[nodes.get(id).kind] ?? (id === START ? 15 : 9);

function wrap(text, max) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (lines[last] && lines[last].length + 1 + word.length > max) lines.push(word);
    else lines[last] += (lines[last] ? " " : "") + word;
  }
  return lines;
}

function draw({ w, h, panel, week, legend, at }, c) {
  for (const id of nodes.keys()) if (!at[id]) throw new Error(`No place on the map for ${id}: add it to LAYOUTS in map/draw.mjs`);

  const edges = [];
  for (const [id, n] of nodes) {
    if (n.kind === "domain") edges.push(["stark", id, "part"]);
    if (n.domain) edges.push([key(n.domain), id, "part"]);
    for (const d of n.dependsOn) edges.push([id, key(d), "needs"]);
  }
  const bend = ([a, b]) => {
    const [ax, ay] = at[a], [bx, by] = at[b];
    return [(ax + bx) / 2 - (by - ay) * 0.12, (ay + by) / 2 + (bx - ax) * 0.12];
  };
  const curve = (e) => `M${at[e[0]]}Q${bend(e).map(r1)} ${at[e[1]]}`;
  const between = (a, b) => edges.find((e) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));

  // Moru's timeline: [seconds, x, y, facing, walking]
  const track = [], stops = [];
  let t = 0;
  const stand = (id) => [at[id][0], at[id][1] - radius(id)];
  stops.push({ id: START, from: 0, to: FIRST_STAY });
  track.push([0, ...stand(START), 1, 0]);
  t = FIRST_STAY;
  for (let i = 1; i < WALK.length; i++) {
    const a = WALK[i - 1].replace("!", ""), b = WALK[i].replace("!", "");
    const e = between(a, b);
    if (!e) throw new Error(`The walk goes from ${a} to ${b}, but no line joins them`);
    const [p, q, s] = [at[a], bend(e), at[b]];
    const face = s[0] >= p[0] ? 1 : -1;
    const time = Math.hypot(s[0] - p[0], s[1] - p[1]) / SPEED;
    track.push([t, ...stand(a), face, 1]);
    for (let k = 1; k <= 6; k++) {
      const u = k / 6, v = 1 - u;
      const lift = radius(a) * Math.max(0, 1 - u * 3) + radius(b) * Math.max(0, 1 - v * 3);
      track.push([t + time * u, v * v * p[0] + 2 * u * v * q[0] + u * u * s[0], v * v * p[1] + 2 * u * v * q[1] + u * u * s[1] - lift, face, 1]);
    }
    t += time;
    if (WALK[i].endsWith("!")) {
      track.push([t, ...stand(b), face, 0]);
      stops.push({ id: b, from: t, to: t + STAY });
      t += STAY;
    }
  }
  const total = t;
  const pct = (s) => `${Math.round((s / total) * 1e5) / 1e3}%`;
  const place = (x, y) => `translate(${r1(x - 32)}px,${r1(y - 49)}px)`;

  const shown = (name, from, to) => {
    const f = 0.25;
    if (from === 0) return `@keyframes ${name}{0%,${pct(to)}{opacity:1}${pct(to + f)},${pct(total - f)}{opacity:0}100%{opacity:1}}`;
    return `@keyframes ${name}{0%,${pct(from - f)}{opacity:0}${pct(from)},${pct(to)}{opacity:1}${pct(Math.min(total, to + f))},100%{opacity:0}}`;
  };
  const steps = (points) => points.map(([at, on]) => `${pct(at)}{visibility:${on ? "visible" : "hidden"}}`).join("");
  // At each stop Moru plays the clip for that project, stretched to the length of the stay.
  const acts = stops.map(({ id, from, to }) => {
    const clip = moru.clips[id], long = clip.reduce((sum, [ms]) => sum + ms, 0);
    let at = from;
    return clip.map(([ms, picture]) => ({ from: at, to: (at += (ms / long) * (to - from)), picture }));
  });
  const standing = [[0, 0], [total, 1]];
  const css = [
    `text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Helvetica,Arial,sans-serif}`,
    `.m{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}`,
    `.o{opacity:0}.o.s{opacity:1}.o,.w,.f,.go,.st,.k{animation-duration:${r1(total)}s;animation-iteration-count:infinite;animation-timing-function:linear}`,
    `.w{transform:${place(...stand(START))};animation-name:w}.f{transform-origin:32px 0;animation-name:f;animation-timing-function:step-end}`,
    `.go,.k,.p{visibility:hidden}.go{animation-name:go;animation-timing-function:step-end}.st{animation-name:st;animation-timing-function:step-end}.k{animation-timing-function:step-end}`,
    `@keyframes w{${track.map(([s, x, y]) => `${pct(s)}{transform:${place(x, y)}}`).join("")}}`,
    `@keyframes f{${track.map(([s, , , d]) => `${pct(s)}{transform:scaleX(${d})}`).join("")}}`,
    `@keyframes go{${steps(track.map(([at, , , , g]) => [at, g]))}}`,
    `@keyframes st{${steps(standing)}}`,
    `.p{animation:p .96s step-end infinite}@keyframes p{0%{visibility:visible}12.5%,100%{visibility:hidden}}`,
  ];
  stops.forEach((s, i) => {
    css.push(shown(`n${i}`, s.from, s.to), shown(`c${i}`, s.from, stops[i + 1]?.from - 0.25 || total - 0.25));
    css.push(`.n${i}{animation-name:n${i}}.c${i}{animation-name:c${i}}`);
  });
  acts.forEach((act, i) => act.forEach((f, j) => {
    css.push(`@keyframes k${i}_${j}{${steps(f.from ? [[0, 0], [f.from, 1], [f.to, 0], [total, 0]] : [[0, 1], [f.to, 0], [total, 0]])}}.k${i}_${j}{animation-name:k${i}_${j}}`);
  }));
  css.push(`@media(prefers-reduced-motion:reduce){*{animation:none!important}}`);

  const sprite = (f) => Object.entries(f).map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join("");
  const label = (id, fill, weight) => {
    const n = nodes.get(id), size = n.kind === "capability" ? (id === START ? 14 : 12.5) : 14;
    return `<text x="${at[id][0]}" y="${at[id][1] + radius(id) + size + 5}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}" stroke="${c.bg}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${esc(n.title)}</text>`;
  };
  const grid = [];
  for (let x = 40; x < w; x += 40) grid.push(`M${x} 0V${h}`);
  for (let y = 40; y < h; y += 40) grid.push(`M0 ${y}H${w}`);

  const rest = [...nodes.keys()].map((id) => {
    const n = nodes.get(id), [x, y] = at[id], r = radius(id);
    const stroke = n.kind === "project" ? c.root : c.stroke;
    const name = n.kind === "project" ? c.root : n.kind === "domain" ? c.domain : c.name;
    const fresh = activity.repos[id]?.changed ? `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="none" stroke="${c.fresh}" stroke-width="1.5"/>` : "";
    return `${fresh}<circle cx="${x}" cy="${y}" r="${r}" fill="${c.fill}" stroke="${stroke}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="${c.dot}"/>${label(id, name, n.kind === "capability" && id !== START ? 400 : 600)}`;
  });

  const lit = stops.map(({ id }, i) => {
    const [x, y] = at[id], r = radius(id);
    const lines = edges.filter((e) => e[1] === id || (e[2] === "needs" && e[0] === id));
    const ends = lines.map((e) => (e[0] === id ? e[1] : e[0]));
    const others = ends.map((o) => `<circle cx="${at[o][0]}" cy="${at[o][1]}" r="${radius(o)}" fill="${c.fill}" stroke="${c.on}" stroke-width="1.5"/><circle cx="${at[o][0]}" cy="${at[o][1]}" r="${radius(o) * 0.45}" fill="${c.on}"/>${label(o, c.domain, nodes.get(o).kind === "capability" ? 400 : 600)}`);
    return `<g class="o n${i}${i ? "" : " s"}">${lines.map((e) => `<path d="${curve(e)}" fill="none" stroke="${c.on}" stroke-width="2"/>`).join("")}${others.join("")}<circle cx="${x}" cy="${y}" r="${r}" fill="${c.bg}" stroke="${c.on}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r - 4}" fill="${c.on}"/>${label(id, c.ink, 600)}</g>`;
  });

  const pad = 20, px = panel.x + pad, chars = Math.floor((panel.w - pad * 2) / 6.9);
  const cards = stops.map(({ id }, i) => {
    const n = nodes.get(id);
    let y = panel.y + 30;
    const { language, stars, release } = activity.repos[id];
    const out = [`<text x="${px}" y="${y}" font-size="12.5" fill="${c.soft}">${esc([nodes.get(key(n.domain)).title, language].filter(Boolean).join(" · "))}</text>`];
    y += 28;
    out.push(`<text x="${px}" y="${y}" font-size="20" font-weight="600" fill="${c.ink}">${esc(n.title)}</text>`);
    y += 8;
    for (const l of wrap(n.text, chars)) out.push(`<text x="${px}" y="${(y += 20)}" font-size="14" fill="${c.soft}">${esc(l)}</text>`);
    const links = [...n.dependsOn.map((d) => ["Depends on", key(d)]), ...[...nodes].filter(([, m]) => m.dependsOn.some((d) => key(d) === id)).map(([m]) => ["Used by", m])];
    for (const [how, other] of links) out.push(`<text x="${px}" y="${(y += 30)}" font-size="13" fill="${c.soft}">${how} <tspan fill="${c.on}" font-weight="600">${esc(nodes.get(other).title)}</tspan></text>`);
    if (id === START) out.push(`<text x="${px}" y="${(y += 30)}" font-size="13" font-weight="600" fill="${c.ink}">★ ${stars}<tspan dx="14">${esc(release ?? "")}</tspan></text>`);
    out.push(`<text class="m" x="${px}" y="${panel.y + panel.h - 18}" font-size="11" fill="${c.soft}">${esc(n.file)}</text>`);
    return `<g class="o c${i}${i ? "" : " s"}">${out.join("")}</g>`;
  });

  const legendRows = ["part of", "depends on", "changed in 7 days"].map((text, i) => {
    const [x, y] = [legend[0], legend[1] + i * 20];
    const mark = i === 2 ? `<circle cx="${x + 12}" cy="${y - 4}" r="6" fill="none" stroke="${c.fresh}" stroke-width="1.5"/>`
      : `<path d="M${x} ${y - 4}h24" stroke="${c.stroke}" stroke-width="1.5"${i ? ' stroke-dasharray="4 4"' : ""}/>`;
    return `${mark}<text x="${x + 32}" y="${y}" font-size="12" fill="${c.soft}">${text}</text>`;
  }).join("");

  // The week: pull requests merged into the main project, one bar per full day.
  const merged = activity.merged, sum = merged.reduce((n, d) => n + d.count, 0), most = Math.max(1, ...merged.map((d) => d.count));
  const slot = (week.w - pad * 2) / merged.length, base = week.y + week.h - 32, tall = week.h - 104;
  const bars = merged.map(({ day, count }, i) => {
    const x = week.x + pad + slot * i, bw = Math.min(24, slot - 8), bh = Math.round((count / most) * tall), left = r1(x + (slot - bw) / 2), rr = Math.min(4, bh);
    const name = new Date(day).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" });
    return `${bh ? `<path fill="${c.on}" d="M${left} ${base}v${-(bh - rr)}q0 ${-rr} ${rr} ${-rr}h${bw - rr * 2}q${rr} 0 ${rr} ${rr}v${bh - rr}z"/>` : ""}<text x="${r1(x + slot / 2)}" y="${base - bh - 5}" text-anchor="middle" font-size="11" fill="${c.soft}">${count}</text><text x="${r1(x + slot / 2)}" y="${base + 16}" text-anchor="middle" font-size="11" fill="${c.soft}">${name}</text>`;
  }).join("");
  const weekPanel = `<rect x="${week.x}" y="${week.y}" width="${week.w}" height="${week.h}" rx="10" fill="${c.panel}" stroke="${c.edge}"/><text x="${week.x + pad}" y="${week.y + 30}" font-size="14" fill="${c.soft}"><tspan font-size="20" font-weight="600" fill="${c.ink}">${sum}</tspan> changes merged</text><text x="${week.x + pad}" y="${week.y + 48}" font-size="12" fill="${c.soft}">Ontology Atlas, last 7 days</text><path d="M${week.x + pad} ${base + 0.5}h${week.w - pad * 2}" stroke="${c.edge}"/>${bars}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>A map of Stark's projects</title><style>${css.join("")}</style>
<rect width="${w}" height="${h}" rx="12" fill="${c.bg}"/><path d="${grid.join("")}" stroke="${c.grid}"/><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="11.5" fill="none" stroke="${c.edge}"/>
${edges.map((e) => `<path d="${curve(e)}" fill="none" stroke="${c.line}" stroke-width="1.5"${e[2] === "needs" ? ' stroke-dasharray="4 4"' : ""}/>`).join("")}
${rest.join("\n")}
${lit.join("\n")}
<rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="10" fill="${c.panel}" stroke="${c.edge}"/>
${cards.join("\n")}
${legendRows}${weekPanel}
<g class="w"><g class="f" shape-rendering="crispEdges"><g class="go">${moru.walk.map((f, i) => `<g class="p" style="animation-delay:${i * 0.12 - 0.96}s">${sprite(f)}</g>`).join("")}</g><g class="st">${sprite(moru.stand)}</g>${acts.map((act, i) => act.map((f, j) => `<g class="k k${i}_${j}">${sprite(f.picture)}</g>`).join("")).join("")}</g></g>
</svg>
`;
}

for (const [size, layout] of Object.entries(LAYOUTS))
  for (const [theme, colors] of Object.entries(THEMES)) writeFileSync(new URL(`${size}-${theme}.svg`, here), draw(layout, colors));
