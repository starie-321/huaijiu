// Three.js scene: renderer, camera, shop, world; driven by snapshots on the bus.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { on } from "../bus.js";
import { buildShop } from "./shop.js";
import { World } from "./world.js";
import { createLighting } from "./lighting.js";
import { createEvents } from "./events.js";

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
Object.assign(controls, { enableDamping: !matchMedia("(prefers-reduced-motion: reduce)").matches, enablePan: false, minZoom: 0.7, maxZoom: 2.2, maxPolarAngle: 1.25, minPolarAngle: 0.5, minAzimuthAngle: 0.1, maxAzimuthAngle: 1.45 });
cam.zoom = 1.2;
cam.updateProjectionMatrix();
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const lighting = createLighting(scene);
const shop = buildShop(scene);
const world = new World(scene, window.__hjk?.speed || 1);
lighting.setTime(360);

const extras = []; // per-frame hooks for event decor etc.
let last = null, t = 0;

on("snapshot", (snap) => {
  last = snap;
  world.update(snap);
  const ev = snap.event || {};
  lighting.setTime(snap.minute, ev.weather || null, !!ev.dim);
  shop.fanSpeed = ev.fans_off ? 0 : reduced ? 0.4 : 1;
  if (snap.upgrades) shop.setUpgrades(snap.upgrades);
  if (snap.stalls) shop.setStalls(snap.stalls.slots, snap.stalls.unlocked);
  for (const fn of extras) fn.update?.(snap);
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
  controls.update();
  renderer.render(scene, cam);
});
on("brewing", () => { world.brewing = 1.6; });

const ray = new THREE.Raycaster();
export function pickTable(clientX, clientY) {
  const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, cam);
  const tops = world.tables.map((g) => g.userData.top);
  const hit = ray.intersectObjects(tops, false)[0];
  return hit ? hit.object.userData.tableId : null;
}
export function anchor(customerId) {
  const v = world.headOf(customerId);
  if (!v) return null;
  v.project(cam);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
}
export function tableAnchor(id) {
  const g = world.tables[id];
  if (!g) return null;
  const v = g.position.clone(); v.y += 1.2; v.project(cam);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
}
export function addExtra(obj) { extras.push(obj); }
addExtra(createEvents(scene, world));
export const sceneApi = { scene, cam, shop, world, lighting, pickTable, anchor, tableAnchor, addExtra, quality,
  debugCounts: () => ({ customers: world.customers.size, helpers: world.helpers.length, tables: world.tables.length }) };
if (window.__hjk) window.__hjk.scene = sceneApi;

addEventListener("resize", () => {
  const a = innerWidth / innerHeight;
  cam.left = -V * a; cam.right = V * a; cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
