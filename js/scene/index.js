// Three.js scene: renderer, camera, shop, world; driven by snapshots on the bus.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { on } from "../bus.js";
import { buildShop } from "./shop.js";
import { World } from "./world.js";
import { createLighting } from "./lighting.js";
import { createEvents } from "./events.js";
import { createCounter } from "./counter.js";
import { live } from "../prepstate.js";

const container = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.append(renderer.domElement);

const scene = new THREE.Scene();
const V = 8.5;
const cam = new THREE.OrthographicCamera(-V * innerWidth / innerHeight, V * innerWidth / innerHeight, V, -V, 0.1, 200);
cam.position.set(34, 25, 34);
const controls = new OrbitControls(cam, renderer.domElement);
controls.target.set(-0.3, 0.9, 1.2);
Object.assign(controls, { enableDamping: !matchMedia("(prefers-reduced-motion: reduce)").matches, enablePan: false, enableZoom: false, maxPolarAngle: 1.25, minPolarAngle: 0.5, minAzimuthAngle: 0.1, maxAzimuthAngle: 1.45 });

// Auto-framing: fit the whole shop into the part of the window the panels leave free (between the
// HUD column, the ticket rail and the cup card), whatever the screen size or camera angle.
const SHOP_PTS = [];
for (const x of [-7, 7]) for (const z of [-5, 9.1]) SHOP_PTS.push(new THREE.Vector3(x, 0, z));
SHOP_PTS.push(new THREE.Vector3(-7, 4.2, -5), new THREE.Vector3(7, 4.2, -5), new THREE.Vector3(-7, 4.2, 9.1), new THREE.Vector3(0, 4.6, -5));
const freeRect = { l: 0, t: 0, r: innerWidth, b: innerHeight };
function measureFree() {
  const vis = (id) => { const el = document.getElementById(id); return el && !el.hidden ? el.getBoundingClientRect() : null; };
  const hud = vis("hud"), rail = vis("rail"), brew = vis("brew"), cheat = vis("cheat");
  freeRect.l = Math.max(hud ? hud.right : 0, cheat ? cheat.right : 0) + 8;
  freeRect.r = innerWidth - 8;
  freeRect.t = rail ? rail.bottom + 4 : 10;
  freeRect.b = (brew ? brew.top : innerHeight) - 6; // the cup card sits at the bottom
  // with only the HUD on the left, the space below it may frame the shop bigger
  if (hud && !cheat) {
    const alt = { l: 8, r: freeRect.r, t: Math.max(hud.bottom, rail ? rail.bottom : 0) + 4, b: freeRect.b };
    if (fitScale(alt) > fitScale(freeRect)) Object.assign(freeRect, alt);
  }
  if (freeRect.r - freeRect.l < 200) { freeRect.l = 0; freeRect.r = innerWidth; } // tiny screens: use it all
}
const _v = new THREE.Vector3();
function extent() {
  cam.updateMatrixWorld();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of SHOP_PTS) {
    _v.copy(p).applyMatrix4(cam.matrixWorldInverse);
    x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y);
  }
  return { x0, x1, y0, y1 };
}
function fitScale(r, e = extent()) { return Math.min((r.r - r.l) / (e.x1 - e.x0), (r.b - r.t) / (e.y1 - e.y0)) * 0.97; } // px per world unit
function frameShop() {
  const { x0, x1, y0, y1 } = extent();
  const s = fitScale(freeRect, { x0, x1, y0, y1 });
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const px = (freeRect.l + freeRect.r) / 2, py = (freeRect.t + freeRect.b) / 2;
  cam.left = cx - px / s; cam.right = cam.left + innerWidth / s;
  cam.top = cy + py / s; cam.bottom = cam.top - innerHeight / s;
  cam.zoom = 1;
  cam.updateProjectionMatrix();
}
let measureT = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const lighting = createLighting(scene);
const shop = buildShop(scene);
const world = new World(scene, window.__hjk?.speed || 1);
world.shop = shop;
lighting.setTime(360);
const counter = createCounter(scene);

// Two views: the towkay's own first-person view over the counter (while the shop is open), and the
// overview of the whole shop (V or the HUD button switches; briefing and ledger always use the overview).
let fp = false;
const view = () => (fp ? counter.cam : cam);
function setView() {
  const want = last?.phase === "open" && live.view === "counter";
  if (want === fp) return;
  fp = want;
  counter.setActive(fp);
  controls.enabled = !fp;
  shop.counterProps?.forEach((o) => (o.visible = !fp));
  document.body.classList.toggle("fpv", fp);
}
on("view", (v) => { live.view = v || (live.view === "counter" ? "shop" : "counter"); setView(); });

const extras = []; // per-frame hooks for event decor etc.
let last = null, t = 0;

on("snapshot", (snap) => {
  last = snap;
  world.update(snap);
  const ev = snap.event || {};
  lighting.setTime(snap.minute, ev.weather || null, !!ev.dim);
  shop.fanSpeed = ev.fans_off ? 0 : reduced ? 0.4 : 1;
  shop.setDay?.(snap.day);
  if (snap.upgrades) shop.setUpgrades(snap.upgrades);
  if (snap.stalls) shop.setStalls(snap.stalls.slots, snap.stalls.unlocked);
  for (const fn of extras) fn.update?.(snap);
  setView();
});
// Adaptive quality: on slow GPUs, step the render resolution down (and finally soften shadows)
// until frames take under ~40 ms, so the UI stays responsive.
const quality = { ratio: Math.min(devicePixelRatio, 2), slow: 0, frames: 0, lastT: performance.now(), level: 0 };
function adaptQuality() {
  const now = performance.now(), ft = now - quality.lastT;
  quality.lastT = now;
  if (document.hidden || ft > 1000) return; // ignore backgrounded tabs and long pauses
  quality.frames++;
  quality.slow = quality.slow * 0.95 + (ft > 40 ? 1 : 0) * 0.05;
  if (quality.frames > 90 && quality.slow > 0.6 && quality.level < 3) {
    quality.level++;
    quality.frames = 0; quality.slow = 0;
    if (quality.level === 3) { renderer.shadowMap.type = THREE.BasicShadowMap; renderer.shadowMap.needsUpdate = true; }
    else { quality.ratio = Math.max(0.6, quality.ratio * 0.75); renderer.setPixelRatio(quality.ratio); renderer.setSize(innerWidth, innerHeight); }
  }
}
on("frame", (dt) => {
  adaptQuality();
  t += dt;
  shop.update(t, dt, last?.minute);
  world.frame(dt);
  for (const fn of extras) fn.frame?.(dt, t);
  counter.frame(dt);
  if (world.towkay) world.towkay.mesh.visible = !fp; // you are the towkay
  if (fp) { renderer.render(scene, counter.cam); return; }
  controls.update();
  if ((measureT -= dt) <= 0) { measureT = 0.5; measureFree(); } // panels can change size (rail, cheat-sheet)
  frameShop();
  renderer.render(scene, cam);
});
on("brewing", () => { world.brewing = 1.6; });

const ray = new THREE.Raycaster();
export function pickTable(clientX, clientY) {
  const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  if (counter.hit(clientX, clientY)) return null; // a press on the counter, not a table
  ray.setFromCamera(ndc, view());
  const tops = world.tables.map((g) => g.userData.top);
  const hit = ray.intersectObjects(tops, false)[0];
  return hit ? hit.object.userData.tableId : null;
}
export function anchor(customerId) {
  const v = world.headOf(customerId);
  if (!v) return null;
  v.project(view());
  if (v.z > 1) return null; // behind the camera
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
}
export function tableAnchor(id) {
  const g = world.tables[id];
  if (!g) return null;
  const v = g.position.clone(); v.y += 1.2; v.project(view());
  if (v.z > 1) return null;
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
}
export function addExtra(obj) { extras.push(obj); }
addExtra(createEvents(scene, world));
export const sceneApi = { scene, cam, counter, get fp() { return fp; }, shop, world, lighting, pickTable, anchor, tableAnchor, addExtra, quality,
  debugCounts: () => ({ customers: world.customers.size, helpers: world.helpers.length, tables: world.tables.length }) };
if (window.__hjk) window.__hjk.scene = sceneApi;

addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  counter.resize();
  measureFree();
  frameShop();
});
