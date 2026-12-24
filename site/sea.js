// Moves Moru around the map page. The scenes are drawn by map/draw.mjs.
import { shore } from "./shore.mjs";

const HOME = "ontology-atlas";
const stage = document.querySelector("main"), said = document.querySelector(".said");
const still = matchMedia("(prefers-reduced-motion: reduce)"), dark = matchMedia("(prefers-color-scheme: dark)");
const shape = () => (innerWidth / innerHeight < 1.05 ? "narrow" : "wide");
const remembered = () => { try { return localStorage.getItem("theme"); } catch { return null; } };

let theme = remembered() ?? (dark.matches ? "night" : "day");
let chart, size, moru, on = null, spot = [0, 0], open = null, voyage = 0, showing = 0;

const scenes = new Map();
function scene(name) {
  if (!scenes.has(name)) scenes.set(name, fetch(`${name}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${name}: ${r.status}`)))).catch((error) => { scenes.delete(name); throw error; }));
  return scenes.get(name);
}

const find = (selector) => stage.querySelector(selector);
const put = (x, y) => { spot = [x, y]; moru.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
const face = (dx) => find(".turn").setAttribute("transform", `scale(${dx < 0 ? -1 : 1} 1)`);
// Moru swims under islands and hops over them.
const pose = (name) => { moru.setAttribute("class", name); const layer = find(name === "afloat" ? "#under" : "#over"); if (moru.parentNode !== layer) layer.append(moru); };

function close() {
  open = null;
  stage.querySelectorAll(".note.open, .prop.held, .isle.here").forEach((node) => node.classList.remove("open", "held", "here"));
}
function arrive(id, { note = true, focus = false } = {}) {
  on = id;
  put(...chart.stands[id]);
  face(1);
  pose("rest");
  find(`.prop[data-id="${id}"]`).classList.add("held");
  find(`.isle[data-id="${id}"]`).classList.add("here");
  if (!note) return;
  const sheet = find(`.note[data-id="${id}"]`);
  sheet.classList.add("open");
  open = id;
  said.textContent = sheet.dataset.says;
  if (focus) sheet.querySelector(".go").focus();
}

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
async function sail({ id, at, focus }) {
  const trip = ++voyage, end = id ? chart.stands[id] : at;
  close();
  if (still.matches) {
    if (id) return arrive(id, { focus });
    on = null;
    pose("afloat");
    return put(...end);
  }
  const hop = (to, ms = 480, high = 34) => (pose("hop"), glide(trip, to, ms, high));
  const dx = end[0] - spot[0], dy = end[1] - spot[1], long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long;
  face(dx);
  const from = on ? shore(chart, on, ux, uy, true) : spot, to = id ? shore(chart, id, ux, uy, false) : end;
  // Between close neighbours there is no water to swim in: one leap.
  const leap = id && on && (to[0] - from[0]) * ux + (to[1] - from[1]) * uy < 20 * chart.k;
  if (!leap) {
    if (on && !(await hop(from))) return;
    on = null;
    pose("afloat wet");
    setTimeout(() => trip === voyage && moru.classList.remove("wet"), 300);
    const far = Math.hypot(to[0] - spot[0], to[1] - spot[1]);
    face(to[0] - spot[0] || dx);
    if (!(await glide(trip, to, Math.min(2400, Math.max(300, (far / chart.k) * 5))))) return;
  }
  on = null;
  if (id && (await hop(end, leap ? 620 : 480, leap ? 46 : 34))) arrive(id, { focus });
}

function visit(id, focus) {
  if (on === id && open !== id) { close(); arrive(id, { focus }); }
  else if (open === id) { close(); arrive(id, { note: false }); }
  else sail({ id, focus });
  history.replaceState(null, "", open || on !== id ? `#${id}` : location.pathname + location.search);
}

async function show({ note } = {}) {
  const turn = ++showing, wanted = shape(), next = await scene(`${wanted}-${theme}`);
  if (turn !== showing) return;
  const same = size === wanted, afloat = same && !on && chart ? spot : null, keep = on ?? HOME, noted = note ?? open !== null;
  voyage++;
  chart = next;
  size = wanted;
  document.documentElement.style.background = chart.sea;
  document.querySelector("meta[name=theme-color]").content = chart.sea;
  stage.innerHTML = chart.svg;
  moru = find("#moru");
  if (afloat) { put(...afloat); pose("afloat"); } else arrive(keep, { note: noted });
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
  if (focus) return;
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(find("svg").getScreenCTM().inverse());
  sail({ at: [x, y] });
}
stage.addEventListener("click", (event) => chart && press(event));
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && open) { const id = open; close(); arrive(id, { note: false }); find(`.isle[data-id="${id}"]`).focus(); }
  if ((event.key === "Enter" || event.key === " ") && event.target.closest?.(".isle, .lamp")) { event.preventDefault(); press(event, true); }
});
addEventListener("resize", () => size && shape() !== size && show());
dark.addEventListener("change", () => { if (!remembered()) { theme = dark.matches ? "night" : "day"; show(); } });

const asked = decodeURIComponent(location.hash.slice(1));
try {
  if ((await scene(`${shape()}-${theme}`)).stands[asked]) on = asked;
  // A phone starts with the whole map in view; a wide screen has room for the first note.
  await show({ note: on !== null || shape() === "wide" });
} catch {
  stage.innerHTML = '<p class="trouble">The map did not load. All the projects are at <a href="https://github.com/wlsdks">github.com/wlsdks</a>.</p>';
}
