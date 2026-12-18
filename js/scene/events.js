// Event decorations and visitors: CNY lanterns + lion dance, rain, inspector, reporter, 4D, Mid-Autumn.
import * as THREE from "three";
import { M, at, box, cyl, sph, cap, canvasTex } from "./toon.js";
import { person, SKIN } from "./people.js";
import { DOOR, TABLES, tableSide } from "./layout.js";

export function createEvents(scene, world, sceneApi) {
  const root = new THREE.Group();
  scene.add(root);

  // ---- lanterns (CNY red, Mid-Autumn colourful)
  function lantern(color, tassel = "#e9a10f") {
    const l = new THREE.Group();
    const b = sph(0.3, color); b.scale.set(1, 0.85, 1); l.add(b);
    l.add(at(cyl(0.12, 0.12, 0.08, tassel, { out: 0 }), 0, 0.27, 0), at(cyl(0.12, 0.12, 0.08, tassel, { out: 0 }), 0, -0.27, 0));
    for (let t = 0; t < 5; t++) l.add(at(cyl(0.01, 0.01, 0.3, tassel, { out: 0 }, 4), (t - 2) * 0.04, -0.45, 0));
    l.add(at(cyl(0.01, 0.01, 0.5, "#3a3a3a", { out: 0 }, 4), 0, 0.55, 0));
    return l;
  }
  const cny = new THREE.Group();
  for (let i = 0; i < 6; i++) { const l = lantern("#d7322b"); at(l, -5.6 + i * 2.2, 3.7, 8.2); l.userData.ph = i; cny.add(l); }
  const coupletTex = canvasTex(80, 400, (g, w) => { g.fillStyle = "#d7322b"; g.fillRect(0, 0, w, 400); g.fillStyle = "#f3c74a"; g.font = 'bold 56px "WenQuanYi Zen Hei","Noto Sans SC",sans-serif'; g.textAlign = "center"; ["恭", "喜", "發", "財", "!"].forEach((c, i) => g.fillText(c, w / 2, 64 + i * 76)); });
  for (const z of [0.4, 7.4]) { const cp = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 2), new THREE.MeshBasicMaterial({ map: coupletTex })); cp.rotation.y = Math.PI / 2; at(cp, -6.93, 2.3, z); cny.add(cp); }
  const orangeBowl = new THREE.Group(); for (let i = 0; i < 5; i++) orangeBowl.add(at(sph(0.09, "#f08a1a", { out: 0.08 }), Math.cos(i) * 0.12, 1.25 + (i > 3 ? 0.1 : 0), Math.sin(i) * 0.12));
  at(orangeBowl, -3.3, 0, -3.6); cny.add(orangeBowl);
  cny.visible = false; root.add(cny);

  const mid = new THREE.Group();
  ["#e9a10f", "#d7322b", "#2f8a66", "#e88aa8", "#2f6fb0", "#f3d34a"].forEach((c, i) => { const l = lantern(c, "#fff6df"); l.scale.setScalar(0.8); at(l, -5.6 + i * 2.2, 3.7, 8.2); l.userData.ph = i; mid.add(l); });
  const cakeBox = new THREE.Group();
  for (let i = 0; i < 3; i++) { const c = cyl(0.12, 0.12, 0.06, "#c98a3a", { out: 0.06 }); at(c, -0.25 + i * 0.25, 1.25, 0.2); cakeBox.add(c); }
  at(cakeBox, -3.6, 0, -3.6); mid.add(cakeBox);
  mid.visible = false; root.add(mid);

  // ---- celebration (Kopitiam of the Year): bunting, banner, confetti
  const party = new THREE.Group();
  const flagCols = ["#d7322b", "#e9a10f", "#2f8a66", "#2f6fb0", "#e88aa8"];
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 3), new THREE.MeshBasicMaterial({ color: flagCols[i % 5] }));
    f.rotation.x = Math.PI; at(f, -6.5 + i * 0.52, 3.55 - Math.sin((i / 25) * Math.PI) * 0.35, 8.3); party.add(f);
  }
  const bannerTex = canvasTex(1024, 160, (g, w) => { g.fillStyle = "#d7322b"; g.fillRect(0, 0, w, 160); g.fillStyle = "#f3c74a"; g.font = 'bold 84px "Lilita One",sans-serif'; g.textAlign = "center"; g.fillText("KOPITIAM OF THE YEAR!", w / 2, 110); });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.95), new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide }));
  banner.rotation.y = Math.PI / 2; at(banner, -6.92, 3.3, 2.6); party.add(banner);
  const confetti = [];
  const cg = new THREE.PlaneGeometry(0.1, 0.06);
  for (let i = 0; i < 160; i++) {
    const c = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: flagCols[i % 5], side: THREE.DoubleSide }));
    c.position.set(-6.5 + Math.random() * 13, Math.random() * 4, -4 + Math.random() * 12);
    c.userData = { v: 0.4 + Math.random() * 0.5, sp: Math.random() * 6 };
    party.add(c); confetti.push(c);
  }
  party.visible = false; root.add(party);

  // ---- rain: falls outside the shopfront only, plus an awning and wet road
  const rain = new THREE.Group();
  const drops = [];
  const dg = new THREE.BoxGeometry(0.02, 0.35, 0.02), dm = new THREE.MeshBasicMaterial({ color: "#9fbfe0", transparent: true, opacity: 0.7 });
  // The camera looks down ~27°, so a drop at height h appears ~1.36h further back in z. Cap each drop's
  // height so its screen position stays in front of the shop's front edge (z = 8.8).
  const FRONT_EDGE = 8.9, Z_PER_H = 1.36;
  for (let i = 0; i < 260; i++) {
    const d = new THREE.Mesh(dg, dm), z = 9.8 + Math.random() * 5;
    d.userData.top = Math.max(0.3, (z - FRONT_EDGE) / Z_PER_H - 0.2);
    d.position.set(-9 + Math.random() * 18, Math.random() * d.userData.top, z);
    d.userData.v = 7 + Math.random() * 4; rain.add(d); drops.push(d);
  }
  const puddles = new THREE.Group();
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.4 + Math.random() * 0.4, 16), new THREE.MeshBasicMaterial({ color: "#7d8a96", transparent: true, opacity: 0.6 })); p.rotation.x = -Math.PI / 2; at(p, -6 + i * 2.4, -0.28, 10 + (i % 3)); puddles.add(p); }
  rain.add(puddles);
  rain.visible = false; root.add(rain);

  // ---- lion dance (two dancers under a lion costume)
  const lion = new THREE.Group();
  const head = new THREE.Group();
  head.add(box(0.8, 0.65, 0.7, "#d7322b"));
  head.add(at(box(0.84, 0.18, 0.12, "#f3c74a"), 0, 0.3, 0.32));
  for (const sx of [-0.2, 0.2]) { head.add(at(sph(0.11, "#fff", { out: 0.06 }), sx, 0.12, 0.36)); head.add(at(sph(0.05, "#1a1010", { out: 0 }), sx, 0.12, 0.45)); }
  head.add(at(box(0.6, 0.12, 0.2, "#fff"), 0, -0.22, 0.32));
  head.add(at(cyl(0.05, 0.05, 0.25, "#f3c74a", { out: 0 }), 0, 0.42, 0.1));
  at(head, 0, 1.25, 0.6); lion.add(head);
  const bodyCloth = box(0.7, 0.5, 1.4, "#e9a10f"); at(bodyCloth, 0, 1.0, -0.3); lion.add(bodyCloth);
  for (let i = 0; i < 6; i++) lion.add(at(box(0.72, 0.06, 0.12, "#d7322b", { out: 0 }), 0, 1.0 + (i % 2) * 0.15, -0.9 + i * 0.22));
  const legs = [];
  for (const [x, z] of [[-0.18, 0.5], [0.18, 0.5], [-0.18, -0.8], [0.18, -0.8]]) { const l = cap(0.08, 0.5, "#f3e5c0"); at(l, x, 0.4, z); lion.add(l); legs.push(l); }
  lion.visible = false; root.add(lion);
  let lionT = -1;
  const lionPath = [{ x: DOOR.x, z: DOOR.z + 1 }, { x: 0.9, z: 5.3 }, { x: -1.4, z: 1.9 }, { x: 2.1, z: 1.9 }, { x: 2.1, z: 5.3 }, { x: DOOR.x, z: DOOR.z + 1 }];

  // ---- visitors: inspector (clipboard) and reporter (camera)
  const inspector = person({ shirt: "#fff", pants: "#2a2a2a", skin: SKIN[0], glasses: true, hat: "#3a4a6a" });
  inspector.userData.body.add(at(box(0.25, 0.32, 0.03, "#c98a3a", { out: 0.06 }), 0.2, 0.9, 0.28));
  const reporter = person({ shirt: "#e9d8a6", pants: "#5a4a3a", skin: SKIN[2], hat: "#8b5a34" });
  const camBody = box(0.26, 0.18, 0.16, "#2a2a2a", { out: 0.06 }); at(camBody, 0, 1.25, 0.35); reporter.userData.body.add(camBody);
  const flash = new THREE.PointLight("#ffffff", 0, 6); at(flash, 0, 1.4, 0.6); reporter.add(flash);
  for (const v of [inspector, reporter]) { v.visible = false; root.add(v); }
  const tour = TABLES.slice(0, 6).map((_, i) => tableSide(i));
  const visitorState = { inspector: { i: 0, pos: { x: DOOR.x, z: DOOR.z } }, reporter: { i: 2, pos: { x: DOOR.x, z: DOOR.z } } };

  // ---- 4D uncles hold newspapers
  const papered = new Set();
  const FOURD = new Set(["4D Uncle", "Ah Pek", "Lucky Uncle"]);

  let snap = null, flashT = 0;
  function update(s) {
    snap = s;
    const id = s.event?.id;
    cny.visible = id === "cny";
    mid.visible = id === "midautumn";
    rain.visible = id === "rain";
    party.visible = id === "celebration";
    for (const f of s.fx || []) {
      if (f.type === "lion_dance") { lionT = 0; lion.visible = true; at(lion, lionPath[0].x, 0, lionPath[0].z); }
      if (f.type === "reporter_flash") flashT = 0.15;
    }
    if (id === "fourd") for (const c of s.customers) {
      if (!FOURD.has(c.name) || papered.has(c.id)) continue;
      const a = world.customers.get(c.id);
      if (!a) continue;
      a.mesh.userData.body.add(at(box(0.55, 0.42, 0.02, "#efe9da", { out: 0.05 }), 0, 1.0, 0.42));
      papered.add(c.id);
    }
    inspector.visible = s.event?.visitor === "inspector";
    reporter.visible = s.event?.visitor === "reporter";
  }

  function walkVisitor(mesh, st, dt, t) {
    if (!mesh.visible) { st.pos = { x: DOOR.x, z: DOOR.z }; at(mesh, DOOR.x, 0, DOOR.z); return; }
    const target = tour[st.i % tour.length];
    const p = mesh.position, dx = target.x + 0.6 - p.x, dz = target.z - p.z, d = Math.hypot(dx, dz);
    const sp = 1.6 * Math.min(window.__hjk?.speed || 1, 10) * dt;
    if (d < 0.1) { st.wait = (st.wait || 0) + dt; mesh.userData.still(); if (st.wait > 1.5) { st.wait = 0; st.i += 2; } }
    else { p.x += (dx / d) * Math.min(sp, d); p.z += (dz / d) * Math.min(sp, d); mesh.rotation.y = Math.atan2(dx, dz); mesh.userData.walk(t); }
  }

  function frame(dt, t) {
    if (cny.visible) cny.children.forEach((l) => { if (l.userData.ph !== undefined) l.rotation.z = Math.sin(t * 1.5 + l.userData.ph) * 0.12; });
    if (mid.visible) mid.children.forEach((l) => { if (l.userData.ph !== undefined) l.rotation.z = Math.sin(t * 1.2 + l.userData.ph) * 0.1; });
    if (party.visible) for (const c of confetti) {
      c.position.y -= c.userData.v * dt; c.rotation.x += c.userData.sp * dt; c.rotation.y += dt * 2;
      if (c.position.y < 0.02) c.position.y = 4;
    }
    if (rain.visible) for (const d of drops) { d.position.y -= d.userData.v * dt; if (d.position.y < -0.2) d.position.y = d.userData.top; }
    if (lionT >= 0) {
      lionT += dt * Math.min(window.__hjk?.speed || 1, 4);
      const seg = lionT / 2.2, i = Math.floor(seg);
      if (i >= lionPath.length - 1) { lionT = -1; lion.visible = false; }
      else {
        const a = lionPath[i], b = lionPath[i + 1], f = seg - i;
        lion.position.set(a.x + (b.x - a.x) * f, Math.abs(Math.sin(t * 6)) * 0.15, a.z + (b.z - a.z) * f);
        lion.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        head.rotation.x = Math.sin(t * 5) * 0.25; head.rotation.y = Math.sin(t * 3) * 0.4;
        legs.forEach((l, k) => (l.rotation.x = Math.sin(t * 10 + k * Math.PI / 2) * 0.5));
      }
    }
    walkVisitor(inspector, visitorState.inspector, dt, t);
    walkVisitor(reporter, visitorState.reporter, dt, t);
    if (flashT > 0) { flashT -= dt; flash.intensity = 30; } else flash.intensity = 0;
  }
  return { update, frame };
}
