// First-person drinks counter: the towkay's own view over the counter, out into the shop.
// Real-size pots, cans, a cup, a toast grill and an egg pot sit on the counter top. Press and hold a
// pot or can to lift it over the cup and pour; tap the sugar jar, the ice box, the grill and so on.
// The state lives in prepstate.js; js/ui/prep.js turns presses into pours and serves.
import * as THREE from "three";
import { emit } from "../bus.js";
import { mesh, at, box, cyl, sph, canvasTex, texMat, M } from "./toon.js";
import { cup as CUP, food as FOOD, live, level, LINE, BAND, SPILL, GRILL, EGG } from "../prepstate.js";

// The towkay stands behind the counter (shop.js puts it at x -6.6..-2.4, z -4.1..-3.1, top y≈1.2).
const EYE = new THREE.Vector3(-4.45, 1.66, -4.5);
const YAW = -(Math.PI - 0.42); // facing into the shop (+z), turned a little towards its middle
const PITCH = -0.36;  // looking down at the counter, the shop filling the top of the view
const TOP = -0.46;    // counter top, relative to the eye

const COL = { kopi: "#3b2212", teh: "#a5542a", milo: "#5a3220", condensed: "#f3e6c4", evaporated: "#f7f1e2" };

export function createCounter(scene) {
  const root = new THREE.Group(); root.position.copy(EYE); root.rotation.y = YAW; scene.add(root);
  const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 120);
  cam.rotation.x = PITCH; root.add(cam);
  const rig = new THREE.Group(); root.add(rig);
  rig.visible = false;
  const picks = [];   // meshes that can be pressed -> item id
  const items = {};   // id -> { obj, home, label, key }
  const SPREAD = 1.35; // layout is drawn at arm's length, then pushed out so items read at a natural size
  const add = (id, obj, x, z, label, key) => {
    at(obj, (x + 0.07) * SPREAD, TOP, z * SPREAD); rig.add(obj);
    obj.traverse((m) => { if (m.isMesh) { m.userData.pick = id; picks.push(m); } });
    items[id] = { obj, home: obj.position.clone(), homeRot: obj.rotation.clone(), label, key };
    return obj;
  };

  // counter top: worn marble slab with a wooden edge
  const marble = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#ece8df"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(150,140,125,0.35)"; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.4) * 90; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 1.4), texMat(marble)); slab.receiveShadow = true;
  rig.add(at(slab, 0.05, TOP - 0.025, -0.82));
  rig.add(at(box(2.6, 0.06, 0.04, "#7a4a2a", { out: 0 }), 0.05, TOP - 0.03, -0.11));
  rig.add(at(box(2.6, 0.5, 0.04, "#2f8a66", { out: 0 }), 0.05, TOP - 0.3, -0.12));

  // --- pots: kopi (aluminium with cloth sock), teh (enamel red), each with a long spout on +x
  function pot(body, lid) {
    const g = new THREE.Group();
    g.add(at(cyl(0.055, 0.065, 0.17, body, { out: 0.04 }), 0, 0.085, 0));
    g.add(at(cyl(0.05, 0.056, 0.02, lid, { out: 0.04 }), 0, 0.18, 0));
    const sp = cyl(0.008, 0.016, 0.16, body, { out: 0.06 }); sp.rotation.z = -0.95; at(sp, 0.1, 0.1, 0); g.add(sp);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 14, Math.PI), M("#2a1a10")); h.rotation.z = Math.PI / 2; at(h, -0.07, 0.1, 0); g.add(h);
    return g;
  }
  function tin(body, band, text, h = 0.11, r = 0.04) {
    const g = new THREE.Group();
    const lbl = canvasTex(256, 96, (c, w) => { c.fillStyle = band; c.fillRect(0, 0, w, 96); c.fillStyle = "#fff"; c.font = "bold 40px sans-serif"; c.textAlign = "center"; c.fillText(text, w / 2, 62); });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), [texMat(lbl), M(body), M(body)]); m.castShadow = true;
    g.add(at(m, 0, h / 2, 0));
    g.add(at(cyl(r * 0.98, r * 0.98, 0.006, "#c9c9c4", { out: 0 }), 0, h + 0.003, 0));
    return g;
  }
  const kopi = pot("#c9c9c2", "#9a9a94"); kopi.add(at(cyl(0.035, 0.012, 0.09, "#e9dcc0", { out: 0.05 }), 0, 0.23, 0)); // sock filter
  add("kopi", kopi, -0.44, -0.84, "Kopi", "1");
  add("teh", pot("#b8342a", "#e8e0d0"), -0.29, -0.88, "Teh", "2");
  add("milo", tin("#1f7a3a", "#1f7a3a", "MILO", 0.13, 0.045), -0.15, -0.9, "Milo", "3");
  add("condensed", tin("#2f6fb0", "#2f6fb0", "SUSU", 0.08), -0.03, -0.92, "Condensed", "4");
  add("evaporated", tin("#c8231c", "#c8231c", "CARNATION", 0.1), 0.09, -0.92, "Evaporated", "5");
  // sugar jar with spoon
  const sugar = new THREE.Group();
  sugar.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 20), texMat(null, { color: "#dff1f4", transparent: true, opacity: 0.55 })), 0, 0.05, 0));
  sugar.add(at(cyl(0.046, 0.046, 0.07, "#fffdf6", { out: 0 }), 0, 0.037, 0));
  const spoon = new THREE.Group(); spoon.add(at(box(0.008, 0.13, 0.004, "#bdbdb8", { out: 0 }), 0, 0.06, 0)); spoon.add(at(sph(0.014, "#bdbdb8", { out: 0 }), 0, 0, 0));
  at(spoon, 0.02, 0.08, 0); spoon.rotation.z = -0.3; sugar.add(spoon);
  add("sugar", sugar, 0.22, -0.88, "Sugar", "S");
  // ice box with cubes
  const ice = new THREE.Group();
  ice.add(at(box(0.16, 0.09, 0.12, "#e8f3f5", { out: 0.04 }), 0, 0.045, 0));
  for (let k = 0; k < 6; k++) ice.add(at(box(0.03, 0.03, 0.03, "#d6f2fa", { out: 0.05 }), -0.05 + (k % 3) * 0.05, 0.1, -0.02 + Math.floor(k / 3) * 0.04));
  add("ice", ice, 0.36, -0.86, "Ice", "I");

  // --- the cup (on a saucer): liquid column, cream swirl, sugar, ice, fill line
  const cupG = new THREE.Group();
  cupG.add(at(cyl(0.075, 0.07, 0.01, "#fbfaf4", { out: 0.05 }), 0, 0.005, 0));
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.1, 28, 1, true), new THREE.MeshToonMaterial({ color: "#fbfaf4", side: THREE.DoubleSide }));
  wall.castShadow = true; at(wall, 0, 0.06, 0); cupG.add(wall);
  cupG.add(at(cyl(0.038, 0.038, 0.006, "#fbfaf4", { out: 0 }), 0, 0.013, 0));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0485, 0.046, 0.012, 28, 1, true), M("#2f8a66")); at(band, 0, 0.098, 0); cupG.add(band);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14), M("#fbfaf4")); at(handle, 0.055, 0.065, 0); cupG.add(handle);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 1, 28), new THREE.MeshToonMaterial({ color: COL.kopi }));
  liquid.geometry.translate(0, 0.5, 0); at(liquid, 0, 0.016, 0); liquid.visible = false; cupG.add(liquid);
  const fillY = (lv) => 0.016 + lv * 0.094 / SPILL;
  const lineRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0016, 4, 32), new THREE.MeshBasicMaterial({ color: "#e05a2a" }));
  lineRing.rotation.x = Math.PI / 2; at(lineRing, 0, fillY(LINE), 0); cupG.add(lineRing);
  const grains = new THREE.Group(); cupG.add(grains);
  const cubes = []; for (let k = 0; k < 3; k++) { const c = box(0.022, 0.022, 0.022, "#dff6fd", { out: 0.06 }); c.visible = false; cupG.add(c); cubes.push(c); }
  const spill = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), new THREE.MeshToonMaterial({ color: COL.kopi, transparent: true, opacity: 0.85 }));
  spill.rotation.x = -Math.PI / 2; at(spill, 0, 0.011, 0); spill.visible = false; cupG.add(spill);
  add("cup", cupG, -0.02, -0.52, "Cup", "");
  // serving bell and the sink (pour away)
  const bell = new THREE.Group();
  bell.add(at(cyl(0.05, 0.055, 0.012, "#3a2a1a", { out: 0.04 }), 0, 0.006, 0));
  const dome = mesh(new THREE.SphereGeometry(0.04, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#e2b23a", { out: 0.04 }); at(dome, 0, 0.012, 0); bell.add(dome);
  bell.add(at(sph(0.009, "#e2b23a", { out: 0 }), 0, 0.055, 0));
  add("bell", bell, 0.15, -0.48, "Serve", "Enter");
  const sink = new THREE.Group();
  sink.add(at(box(0.2, 0.03, 0.15, "#9aa3a6", { out: 0.03 }), 0, 0.015, 0));
  sink.add(at(box(0.17, 0.006, 0.12, "#5c6467", { out: 0 }), 0, 0.031, 0));
  add("sink", sink, 0.5, -0.74, "Pour away", "⌫");

  // --- food: charcoal toast grill + kaya jar, egg pot + soy sauce, mooncake box
  const grill = new THREE.Group();
  grill.add(at(box(0.22, 0.06, 0.15, "#3a3a3a", { out: 0.03 }), 0, 0.03, 0));
  const coals = []; for (let k = 0; k < 6; k++) { const c = sph(0.014, "#ff6a1a", { out: 0 }); at(c, -0.07 + (k % 3) * 0.07, 0.06, -0.03 + Math.floor(k / 3) * 0.06); grill.add(c); coals.push(c); }
  for (let k = 0; k < 6; k++) grill.add(at(box(0.004, 0.004, 0.15, "#777", { out: 0 }), -0.09 + k * 0.036, 0.068, 0));
  const slices = []; for (const dx of [-0.045, 0.045]) { const s = box(0.075, 0.012, 0.085, "#f2e2b8", { out: 0.04 }); at(s, dx, 0.078, 0); s.visible = false; grill.add(s); slices.push(s); }
  grill.add(at(box(0.07, 0.04, 0.08, "#f4e6c2", { out: 0.04 }), -0.16, 0.02, 0.02)); // loaf
  const kaya = new THREE.Group(); kaya.add(at(cyl(0.025, 0.025, 0.05, "#5a8a3a", { out: 0.04 }), 0, 0.025, 0)); kaya.add(at(cyl(0.026, 0.026, 0.01, "#e8c040", { out: 0 }), 0, 0.054, 0)); at(kaya, 0.15, 0, -0.03); grill.add(kaya);
  const toastPlate = new THREE.Group(); toastPlate.add(at(cyl(0.065, 0.05, 0.008, "#fff", { out: 0.05 }), 0, 0.004, 0));
  const plated = []; for (let k = 0; k < 2; k++) { const s = box(0.06, 0.02, 0.05, "#c98a3a", { out: 0.04 }); at(s, 0, 0.018 + k * 0.021, 0); toastPlate.add(s); plated.push(s); }
  const kayaLayer = box(0.058, 0.004, 0.048, "#9ab84a", { out: 0 }); at(kayaLayer, 0, 0.029, 0); toastPlate.add(kayaLayer);
  at(toastPlate, 0.13, 0, 0.09); toastPlate.visible = false; grill.add(toastPlate);
  add("toast", grill, 0.36, -0.52, "Kaya toast", "T");

  const eggs = new THREE.Group();
  eggs.add(at(cyl(0.065, 0.06, 0.09, "#b9bdbf", { out: 0.04 }), 0, 0.045, 0));
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.058, 20), new THREE.MeshBasicMaterial({ color: "#cfe6ee" })); water.rotation.x = -Math.PI / 2; at(water, 0, 0.08, 0); eggs.add(water);
  const inPot = []; for (const dx of [-0.02, 0.022]) { const e = sph(0.018, "#f6ead6", { out: 0.05 }); e.scale.y = 1.25; at(e, dx, 0.08, 0); e.visible = false; eggs.add(e); inPot.push(e); }
  const tray = new THREE.Group(); for (let k = 0; k < 4; k++) { const e = sph(0.016, "#f6ead6", { out: 0.05 }); e.scale.y = 1.25; at(e, -0.015 + (k % 2) * 0.03, 0.018, -0.015 + Math.floor(k / 2) * 0.03); tray.add(e); }
  tray.add(at(box(0.07, 0.01, 0.07, "#c9b08a", { out: 0 }), 0, 0.005, 0)); at(tray, -0.1, 0, 0.03); eggs.add(tray);
  const saucer = new THREE.Group(); saucer.add(at(cyl(0.045, 0.035, 0.022, "#fff", { out: 0.05 }), 0, 0.011, 0));
  const yolk = sph(0.014, "#f5b21a", { out: 0 }); yolk.scale.y = 0.5; at(yolk, 0, 0.022, 0); saucer.add(yolk);
  const white = new THREE.Mesh(new THREE.CircleGeometry(0.034, 18), new THREE.MeshBasicMaterial({ color: "#f8f4e8" })); white.rotation.x = -Math.PI / 2; at(white, 0, 0.021, 0); saucer.add(white);
  const soyDrops = new THREE.Mesh(new THREE.CircleGeometry(0.016, 12), new THREE.MeshBasicMaterial({ color: "#3a2010" })); soyDrops.rotation.x = -Math.PI / 2; at(soyDrops, 0.012, 0.023, 0.008); saucer.add(soyDrops);
  at(saucer, 0.09, 0, 0.06); saucer.visible = false; eggs.add(saucer);
  eggs.add(at(cyl(0.012, 0.018, 0.09, "#2a1a10", { out: 0.05 }), 0.08, 0.045, -0.04)); // soy bottle
  const steam = []; for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.5, depthWrite: false })); s.userData.ph = k / 3; eggs.add(s); steam.push(s); }
  add("eggs", eggs, -0.34, -0.52, "Eggs", "E");

  const moon = new THREE.Group();
  moon.add(at(box(0.1, 0.04, 0.1, "#b8231c", { out: 0.04 }), 0, 0.02, 0));
  const moonPlate = new THREE.Group(); moonPlate.add(at(cyl(0.05, 0.04, 0.008, "#fff", { out: 0.05 }), 0, 0.004, 0));
  const mc = cyl(0.03, 0.03, 0.025, "#c98a3a", { out: 0.05 }); at(mc, 0, 0.02, 0); moonPlate.add(mc);
  at(moonPlate, 0, 0.04, 0.0); moonPlate.visible = false; moon.add(moonPlate);
  add("mooncake", moon, -0.5, -0.66, "Mooncake", "K");
  items.mooncake.obj.visible = false;

  // pour stream (a thin column from the spout down into the cup)
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 1, 8), new THREE.MeshBasicMaterial({ color: COL.kopi }));
  stream.geometry.translate(0, -0.5, 0); stream.visible = false; rig.add(stream);
  // sugar spoon flight
  const flySpoon = spoon.clone(); flySpoon.visible = false; rig.add(flySpoon);
  const flyIce = box(0.024, 0.024, 0.024, "#dff6fd", { out: 0.06 }); flyIce.visible = false; rig.add(flyIce);

  // --- floating labels (DOM) with the key to press
  const labels = document.createElement("div"); labels.id = "fp-labels"; labels.hidden = true;
  document.getElementById("ui").prepend(labels);
  const labelEl = {};
  for (const [id, it] of Object.entries(items)) {
    if (!it.label || id === "cup") continue;
    const el = document.createElement("div"); el.className = "fp-label"; el.dataset.id = id;
    el.innerHTML = `<span class="n">${it.label}</span>${it.key ? `<kbd>${it.key}</kbd>` : ""}<span class="s"></span>`;
    labels.append(el); labelEl[id] = el;
  }

  // --- pointer: press an item (hold to pour), release anywhere
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  function hit(x, y) {
    if (!rig.visible) return null;
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(picks, false).find((i) => i.object.visible && visibleUp(i.object));
    return h ? h.object.userData.pick : null;
  }
  const visibleUp = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const canvas = document.querySelector("#scene canvas");
  canvas.addEventListener("pointerdown", (e) => {
    const id = hit(e.clientX, e.clientY);
    if (!id) return;
    e.preventDefault(); canvas.setPointerCapture?.(e.pointerId);
    emit("prep", { type: "press", id });
  });
  const release = () => emit("prep", { type: "release" });
  canvas.addEventListener("pointerup", release); canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointermove", (e) => { if (rig.visible) canvas.style.cursor = hit(e.clientX, e.clientY) ? "pointer" : ""; });

  // Spout tip / can lip in each item's own coordinates, and how far it tips when pouring.
  const TIP = { kopi: { x: 0.165, y: 0.146, tilt: -0.95 }, teh: { x: 0.165, y: 0.146, tilt: -0.95 } };
  for (const id of ["milo", "condensed", "evaporated"]) {
    const box3 = new THREE.Box3().setFromObject(items[id].obj), h = box3.max.y - box3.min.y, r = (box3.max.x - box3.min.x) / 2;
    TIP[id] = { x: r, y: h, tilt: -1.75 };
  }
  const POUR_IDS = Object.keys(TIP);
  const _e = new THREE.Euler(), _t = new THREE.Vector3();
  // where the item must be so its tip is 6 cm above the cup's rim, over the middle of the cup
  function pourAt(id, out) {
    const T = TIP[id];
    _t.set(T.x, T.y, 0).applyEuler(_e.set(0, 0, T.tilt));
    const c = items.cup.home;
    return out.set(c.x - _t.x, TOP + 0.17 - _t.y, c.z);
  }

  // label height above each item (staggered where items stand close together)
  const LIFT = { kopi: 0.27, teh: 0.27, milo: 0.2, condensed: 0.11, evaporated: 0.2, sugar: 0.17, ice: 0.13 };

  // --- per-frame: move the poured pot, fill the cup, food colours, labels
  const pourPos = new THREE.Vector3(), tmp = new THREE.Vector3(), mix = new THREE.Color(), c2 = new THREE.Color();
  let t = 0;
  function frame(dt) {
    const info = live; // prep.js keeps status text, hints and flights here
    t += dt;
    const surface = TOP + fillY(Math.min(level(), SPILL)); // top of the liquid in the cup
    for (const id of POUR_IDS) {
      const it = items[id], pouring = live.pouring === id;
      // lift it up beside the cup and tip it so the spout (or the can's lip) sits right over the cup
      const goal = pouring ? pourAt(id, pourPos) : it.home;
      it.obj.position.lerp(goal, Math.min(1, dt * 14));
      const tilt = pouring ? TIP[id].tilt : 0;
      it.obj.rotation.z += (tilt - it.obj.rotation.z) * Math.min(1, dt * 12);
    }
    // stream from the spout into the cup while the pot is in place
    const pid = live.pouring, flowing = pid && items[pid].obj.position.distanceTo(pourAt(pid, pourPos)) < 0.02;
    stream.visible = !!flowing;
    if (flowing) {
      const it = items[pid];
      tmp.set(TIP[pid].x, TIP[pid].y, 0).applyEuler(it.obj.rotation).add(it.obj.position);
      stream.position.copy(tmp);
      stream.scale.set(1, Math.max(0.01, tmp.y - surface), 1);
      stream.material.color.set(COL[pid]);
    }
    // cup contents
    const lv = level();
    liquid.visible = lv > 0.005;
    if (liquid.visible) {
      liquid.scale.y = Math.max(0.001, fillY(Math.min(lv, SPILL)) - 0.016);
      mix.setRGB(0, 0, 0); let tot = 0;
      for (const k of Object.keys(COL)) if (CUP[k] > 0) { c2.set(COL[k]); mix.r += c2.r * CUP[k]; mix.g += c2.g * CUP[k]; mix.b += c2.b * CUP[k]; tot += CUP[k]; }
      if (tot) { mix.multiplyScalar(1 / tot); liquid.material.color.copy(mix); }
    }
    const over = lv > SPILL; spill.visible = over; if (over) spill.material.color.copy(liquid.material.color);
    lineRing.material.color.set(lv >= BAND[0] && lv <= BAND[1] ? "#2f9a5a" : "#e05a2a");
    while (grains.children.length < CUP.sugar * 6) { const g = box(0.005, 0.005, 0.005, "#fffdf2", { out: 0 }); at(g, (Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.06); grains.add(g); }
    while (grains.children.length > CUP.sugar * 6) grains.remove(grains.children.at(-1));
    grains.children.forEach((g) => (g.position.y = fillY(Math.min(lv, SPILL)) + 0.002));
    cubes.forEach((c, k) => { c.visible = CUP.ice; c.position.set(-0.015 + k * 0.015, fillY(Math.min(lv, SPILL)) + 0.005 + Math.sin(t * 2 + k) * 0.002, (k % 2) * 0.012 - 0.006); c.rotation.y = k; });
    // sugar spoon / ice cube flights (started by prep.js through info.fly)
    const fl = info.fly;
    flySpoon.visible = flyIce.visible = false;
    if (fl && fl.until > performance.now()) {
      const u = 1 - (fl.until - performance.now()) / fl.ms, from = items[fl.from].home, to = items.cup.home;
      const o = fl.from === "sugar" ? flySpoon : flyIce; o.visible = true;
      o.position.set(from.x + (to.x - from.x) * u, TOP + 0.14 + Math.sin(u * Math.PI) * 0.06, from.z + (to.z - from.z) * u);
      o.rotation.z = fl.from === "sugar" ? -0.3 - u * 1.4 : u * 4;
    }
    // toast: slice colour by grill time
    const tst = FOOD.kaya_toast, now = performance.now();
    slices.forEach((s) => (s.visible = tst.stage === "grill"));
    if (tst.stage === "grill") {
      const sec = (now - tst.t0) / 1000;
      c2.set(sec < GRILL.gold[0] ? "#f2e2b8" : sec <= GRILL.gold[1] ? "#d9a050" : sec < GRILL.burnt ? "#8a5422" : "#2a1a10");
      slices.forEach((s) => s.material = M("#" + c2.getHexString()));
    }
    toastPlate.visible = tst.stage === "plated" || tst.stage === "ready";
    if (toastPlate.visible) { const d = tst.done; const c = d < GRILL.gold[0] ? "#e8c890" : d <= GRILL.gold[1] ? "#c98a3a" : d < GRILL.burnt ? "#7a4a1a" : "#2a1a10"; plated.forEach((s) => (s.material = M(c))); kayaLayer.visible = tst.stage === "ready"; }
    coals.forEach((c, k) => c.material = M(Math.sin(t * 7 + k * 2) > 0 ? "#ffb21a" : "#ff5a12"));
    // eggs
    const egg = FOOD.soft_eggs;
    inPot.forEach((e, k) => { e.visible = egg.stage === "cook"; e.position.y = 0.075 + Math.sin(t * 9 + k) * 0.004; });
    saucer.visible = egg.stage === "bowl" || egg.stage === "ready"; soyDrops.visible = egg.stage === "ready";
    steam.forEach((s) => { const u = (t * 0.5 + s.userData.ph) % 1; s.position.set(Math.sin(u * 7) * 0.02, 0.09 + u * 0.15, 0); s.scale.setScalar(0.6 + u * 1.5); s.material.opacity = (egg.stage === "cook" ? 0.6 : 0.25) * (1 - u); });
    // mooncake
    items.mooncake.obj.visible = !!info.mooncake;
    moonPlate.visible = FOOD.mooncake.stage === "ready";
    // labels: follow their items on screen; prep.js supplies status text and hint highlights
    for (const [id, el] of Object.entries(labelEl)) {
      const it = items[id];
      const show = rig.visible && it.obj.visible;
      el.hidden = !show; if (!show) continue;
      tmp.set(0, LIFT[id] ?? 0.17, 0).add(it.home); rig.localToWorld(tmp); tmp.project(cam);
      el.style.transform = `translate(${((tmp.x + 1) / 2) * innerWidth}px, ${((1 - tmp.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
      const st = info.status?.[id] || "";
      const s = el.querySelector(".s"); if (s.textContent !== st) s.textContent = st;
      el.classList.toggle("hint", !!info.hint?.has(id));
      el.classList.toggle("off", !!info.off?.has(id));
    }
  }
  function setActive(on) { rig.visible = on; labels.hidden = !on; if (!on) { stream.visible = false; canvas.style.cursor = ""; } }
  function resize() {
    cam.aspect = innerWidth / innerHeight;
    // keep about 92° across, so every item fits on narrow windows too
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(46)) / cam.aspect));
    cam.fov = Math.min(80, Math.max(52, cam.fov));
    cam.updateProjectionMatrix();
  }
  resize();
  // screen position of an item's body (tests press here)
  function screenOf(id) {
    const it = items[id]; if (!it) return null;
    const b = new THREE.Box3().setFromObject(it.obj), c = b.getCenter(new THREE.Vector3());
    c.project(cam);
    return { x: ((c.x + 1) / 2) * innerWidth, y: ((1 - c.y) / 2) * innerHeight };
  }
  return { cam, rig, frame, setActive, resize, hit, items, screenOf, get active() { return rig.visible; } };
}
