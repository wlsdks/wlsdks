// Moves Moru around the map page. The scenes are drawn by map/draw.mjs.
import { shore } from "./shore.mjs";

const HOME = "ontology-atlas";
const stage = document.querySelector("main"), said = document.querySelector(".said");
const still = matchMedia("(prefers-reduced-motion: reduce)"), dark = matchMedia("(prefers-color-scheme: dark)");
const shape = () => (innerWidth / innerHeight < 1.05 ? "narrow" : "wide");
const remembered = () => { try { return localStorage.getItem("theme"); } catch { return null; } };

let theme = remembered() ?? (dark.matches ? "night" : "day");
let chart, size, moru, spot = [0, 0], voyage = 0, showing = 0;
// Where Moru is (an island, or something afloat), whose note is open, and how many fish are eaten.
let here = null, open = null, eaten = 0;

const scenes = new Map();
function scene(name) {
  if (!scenes.has(name)) scenes.set(name, fetch(`${name}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${name}: ${r.status}`)))).catch((error) => { scenes.delete(name); throw error; }));
  return scenes.get(name);
}

const find = (selector) => stage.querySelector(selector);
const isle = (id) => find(`.isle[data-id="${id}"]`);
const ashore = () => here !== null && Object.hasOwn(chart.stands, here);
const spotOf = (id) => chart.stands[id] ?? chart.floats[id];
const swimming = () => moru.classList.contains("afloat");
const apart = ([a, b], [x, y]) => Math.hypot(a - x, b - y);
const put = (x, y) => { spot = [x, y]; moru.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); if (swimming()) eat(); };
const face = (dx) => find(".turn").setAttribute("transform", `scale(${dx < 0 ? -1 : 1} 1)`);
// Moru swims under islands and hops over them.
const pose = (name) => { moru.setAttribute("class", name); const layer = find(name.startsWith("afloat") ? "#under" : "#over"); if (moru.parentNode !== layer) layer.append(moru); };
function splash() {
  const trip = voyage;
  pose("afloat wet");
  setTimeout(() => trip === voyage && moru.classList.remove("wet"), 300);
}

// Fish.
const homes = new Map();
function settle(fish) {
  const free = chart.pools.filter((p) => apart(p, spot) > 90 * chart.k && [...homes.values()].every((q) => apart(p, q) > 60 * chart.k));
  const home = free[Math.floor(Math.random() * free.length)];
  if (!home) return;
  homes.set(fish, home);
  fish.setAttribute("transform", `translate(${home.join(" ")})`);
  fish.classList.remove("gone");
}
function tally() {
  if (eaten) find("#hint").textContent = eaten === 1 ? "1 fish eaten" : `${eaten} fish eaten`;
}
function eat() {
  for (const [fish, home] of homes) {
    if (apart(home, spot) > 26 * chart.k + 4) continue;
    homes.delete(fish);
    fish.classList.add("gone");
    eaten++;
    tally();
    said.textContent = find("#hint").textContent;
    setTimeout(() => fish.isConnected && settle(fish), 5000);
  }
}

function close() {
  open = null;
  stage.querySelectorAll(".note.open, .prop.held, .isle.here").forEach((node) => node.classList.remove("open", "held", "here"));
}
function arrive(id, { note = true, focus = false } = {}) {
  here = id;
  if (ashore()) { pose("rest"); find(`.prop[data-id="${id}"]`).classList.add("held"); } else pose("afloat");
  put(...spotOf(id));
  face(ashore() ? 1 : -1);
  isle(id).classList.add("here");
  if (!note) return;
  const sheet = find(`.note[data-id="${id}"]`);
  sheet.classList.add("open");
  open = id;
  said.textContent = sheet.dataset.says;
  if (focus) sheet.querySelector(".go").focus();
}
const remember = () => history.replaceState(null, "", open ? `#${open}` : location.pathname + location.search);

// Resolves to false when another trip has begun.
function glide(trip, to, ms, high = 0) {
  const [x, y] = spot, began = performance.now();
  return new Promise((done) => {
    const step = (now) => {
      if (trip !== voyage) return done(false);
      const t = Math.min(1, Math.max(0, (now - began) / ms)), s = high ? t : t * t * (3 - 2 * t);
      put(x + (to[0] - x) * s, y + (to[1] - y) * s - high * Math.sin(Math.PI * t));
      if (t < 1) requestAnimationFrame(step);
      else done(true);
    };
    requestAnimationFrame(step);
  });
}
const hop = (trip, to, ms = 480, high = 34) => (pose("hop"), glide(trip, to, ms, high));

async function sail({ id, at, focus }) {
  const trip = ++voyage, end = id ? spotOf(id) : at, landing = id && Object.hasOwn(chart.stands, id);
  close();
  if (still.matches) {
    if (id) arrive(id, { focus });
    else { here = null; pose("afloat"); put(...end); }
    return remember();
  }
  const dx = end[0] - spot[0], dy = end[1] - spot[1], long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long;
  face(dx);
  const from = ashore() ? shore(chart, here, ux, uy, true) : spot, to = landing ? shore(chart, id, ux, uy, false) : end;
  // Between close neighbours there is no water to swim in: one leap.
  const leap = landing && ashore() && (to[0] - from[0]) * ux + (to[1] - from[1]) * uy < 20 * chart.k;
  if (!leap) {
    if (ashore() && !(await hop(trip, from))) return;
    here = null;
    splash();
    const far = apart(to, spot);
    face(to[0] - spot[0] || dx);
    if (!(await glide(trip, to, Math.min(2400, Math.max(300, (far / chart.k) * 5))))) return;
  }
  here = null;
  if (landing && !(await hop(trip, end, leap ? 620 : 480, leap ? 46 : 34))) return;
  if (id) arrive(id, { focus });
  remember();
}

function visit(id, focus) {
  if (here !== id) return sail({ id, focus });
  const noted = open === id;
  close();
  arrive(id, { note: !noted, focus: focus && !noted });
  remember();
}

// Steering, with the arrow keys or by dragging. `aim` is where the pointer is held.
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const keys = new Set();
let aim = null, steering = false;
const onMap = (x, y) => { const p = new DOMPoint(x, y).matrixTransform(find("svg").getScreenCTM().inverse()); return [p.x, p.y]; };
function heading() {
  let [x, y] = [0, 0];
  for (const key of keys) { x += ARROWS[key][0]; y += ARROWS[key][1]; }
  if (aim && !keys.size) { const to = onMap(...aim); if (apart(to, spot) > 8) [x, y] = [to[0] - spot[0], to[1] - spot[1]]; }
  const long = Math.hypot(x, y);
  return long ? [x / long, y / long] : null;
}
const within = (id, size) => (Object.hasOwn(chart.at, id) ? Math.hypot((spot[0] - chart.at[id][0]) / chart.wide[id], (spot[1] - chart.at[id][1]) / chart.high[id]) < size : apart(chart.floats[id], spot) < 26 * chart.k * size);

async function steer() {
  const way = heading();
  if (steering || !way) return;
  steering = true;
  const trip = ++voyage, places = [...Object.keys(chart.at), ...Object.keys(chart.floats)];
  let left = here;
  close();
  remember();
  face(way[0] || 1);
  if (ashore()) {
    const [x, y] = chart.at[here], edge = [x + way[0] * chart.wide[here], y + way[1] * chart.high[here]];
    if (still.matches) put(...edge);
    else if (!(await hop(trip, edge))) return void (steering = false);
  }
  here = null;
  splash();
  let last = performance.now(), found = null;
  while (!found && (keys.size || aim)) {
    const now = await new Promise(requestAnimationFrame);
    if (trip !== voyage) return void (steering = false);
    const go = heading(), step = Math.min(50, Math.max(0, now - last)) * 0.2 * chart.k;
    last = now;
    if (!go) continue;
    if (Math.abs(go[0]) > 0.15) face(go[0]);
    const [x0, y0] = onMap(24, 40), [x1, y1] = onMap(innerWidth - 24, innerHeight - 10);
    put(Math.min(x1, Math.max(x0, spot[0] + go[0] * step)), Math.min(y1, Math.max(y0, spot[1] + go[1] * step)));
    if (left && !within(left, 1.2)) left = null;
    found = places.find((id) => id !== left && within(id, 1)) ?? null;
  }
  steering = false;
  if (!found) return;
  // One press reaches one place; the next press leaves it.
  const keyed = keys.size > 0;
  keys.clear();
  aim = null;
  if (Object.hasOwn(chart.stands, found) && !still.matches && !(await hop(trip, spotOf(found)))) return;
  arrive(found, { focus: keyed });
  remember();
}

async function show({ note } = {}) {
  const turn = ++showing, wanted = shape(), next = await scene(`${wanted}-${theme}`);
  if (turn !== showing) return;
  const drift = size === wanted && !here && chart, noted = note ?? open !== null;
  voyage++;
  chart = next;
  size = wanted;
  document.documentElement.style.background = chart.sea;
  document.querySelector("meta[name=theme-color]").content = chart.sea;
  stage.innerHTML = chart.svg;
  moru = find("#moru");
  homes.clear();
  if (drift) { pose("afloat"); put(...spot); } else arrive(here ?? HOME, { note: noted });
  stage.querySelectorAll(".fish").forEach(settle);
  tally();
}
async function flip() {
  theme = theme === "day" ? "night" : "day";
  try { localStorage.setItem("theme", theme); } catch { /* a private window keeps no choice */ }
  const keyed = document.activeElement?.closest?.(".lamp");
  await show();
  if (keyed) find(".lamp").focus();
}

function press(event, focus = false) {
  const hit = event.target.closest?.(".go, .note, .lamp, .isle");
  if (hit?.matches(".go, .note")) return;
  if (hit?.matches(".lamp")) return flip();
  if (hit) return visit(hit.dataset.id, focus);
  if (!focus) sail({ at: onMap(event.clientX, event.clientY) });
}
let grip = null, dragged = false;
stage.addEventListener("pointerdown", (event) => { dragged = false; grip = chart && event.isPrimary && event.button === 0 && !event.target.closest?.(".note, .lamp") ? [event.clientX, event.clientY] : null; });
addEventListener("pointermove", (event) => {
  if (!grip || !event.isPrimary) return;
  if (!dragged && apart(grip, [event.clientX, event.clientY]) < 12) return;
  // After a landing the same drag does not set sail again.
  if (!dragged || aim) { dragged = true; aim = [event.clientX, event.clientY]; steer(); }
});
for (const end of ["pointerup", "pointercancel", "blur"]) addEventListener(end, () => { grip = aim = null; if (end === "blur") keys.clear(); });
stage.addEventListener("click", (event) => { if (dragged) { dragged = false; event.preventDefault(); } else if (chart) press(event); });
addEventListener("keydown", (event) => {
  if (!chart || event.metaKey || event.ctrlKey || event.altKey) return;
  if (ARROWS[event.key]) { event.preventDefault(); if (!event.repeat) { keys.add(event.key); steer(); } }
  if (event.key === "Escape" && open) { const id = open; close(); arrive(id, { note: false }); isle(id).focus(); remember(); }
  if ((event.key === "Enter" || event.key === " ") && event.target.closest?.(".isle, .lamp")) { event.preventDefault(); press(event, true); }
});
addEventListener("keyup", (event) => keys.delete(event.key));
addEventListener("resize", () => size && shape() !== size && show());
dark.addEventListener("change", () => { if (!remembered()) { theme = dark.matches ? "night" : "day"; show(); } });

const asked = decodeURIComponent(location.hash.slice(1));
try {
  const first = await scene(`${shape()}-${theme}`);
  if (Object.hasOwn(first.stands, asked) || Object.hasOwn(first.floats, asked)) here = asked;
  // A phone starts with the whole map in view; a wide screen has room for the first note.
  await show({ note: here !== null || shape() === "wide" });
} catch {
  stage.innerHTML = '<p class="trouble">The map did not load. All the projects are at <a href="https://github.com/wlsdks">github.com/wlsdks</a>.</p>';
}
