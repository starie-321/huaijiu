// The static kopitiam: floor, walls, sign, drinks counter, hawker stalls, fans, cage, cat.
import * as THREE from "three";
import { M, mesh, at, box, cyl, sph, cap, canvasTex, texMat } from "./toon.js";
import { person } from "./people.js";

export function buildShop(scene) {
  const anim = { fans: [], steams: [], fanSpeed: 1 };

  // floor (terrazzo) + five-foot way kerb
  const floorTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#e9dcc4"; g.fillRect(0, 0, w, h);
    const cols = ["#b9a184", "#8e7a64", "#d26b4f", "#6f8f7b", "#fff"];
    for (let i = 0; i < 5000; i++) { g.fillStyle = cols[i % 5]; g.globalAlpha = 0.55; const s = 1 + Math.random() * 3; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
    g.globalAlpha = 1; g.strokeStyle = "#c9b89a"; g.lineWidth = 3;
    for (let i = 0; i <= w; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 3.4);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 13.6), texMat(floorTex));
  floor.receiveShadow = true; at(floor, 0, -0.15, 1.8); scene.add(floor);
  scene.add(at(box(14.2, 0.2, 0.6, "#9c9284", { out: 0 }), 0, -0.2, 8.8));
  const road = new THREE.Mesh(new THREE.BoxGeometry(160, 0.1, 140), M("#b7a98f")); // street and surroundings, fills the view at any aspect
  road.receiveShadow = false; at(road, 0, -0.35, 8); scene.add(road);

  // walls: mint upper, green-and-white tiles lower
  const tileTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = "#f4efe3"; g.fillRect(0, 0, w, h); const s = 32;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = ((x + y) / s) % 2 ? "#2f8a66" : "#f4efe3"; g.fillRect(x + 1, y + 1, s - 2, s - 2); }
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  function wall(len, rotY, x, z) {
    const g = new THREE.Group();
    g.add(at(box(len, 2.6, 0.25, "#8fd3bd", { out: 0 }), 0, 2.9, 0));
    const t = tileTex.clone(); t.needsUpdate = true; t.repeat.set(len / 1.2, 1);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, 0.27), texMat(t)); lower.receiveShadow = true;
    g.add(at(lower, 0, 0.8, 0));
    g.add(at(box(len, 0.12, 0.34, "#7a4a2a", { out: 0 }), 0, 1.62, 0));
    g.rotation.y = rotY; at(g, x, 0, z); scene.add(g);
  }
  wall(14, 0, 0, -5); wall(13.6, Math.PI / 2, -7, 1.8);
  for (const [x, z] of [[-7, 8.6], [7, -5], [2, -5]]) scene.add(at(box(0.6, 4.2, 0.6, "#f4efe3", { out: 0.03 }), x, 2.1, z));

  // signboard
  const signTex = canvasTex(1024, 200, (g, w, h) => {
    g.fillStyle = "#fff6df"; g.fillRect(0, 0, w, h); g.strokeStyle = "#d7322b"; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#d7322b"; g.textAlign = "center"; g.font = 'bold 92px "WenQuanYi Zen Hei","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif'; g.fillText("懷舊咖啡店", w / 2, 105);
    g.fillStyle = "#1f6b4f"; g.font = 'bold 46px "Lilita One",sans-serif'; g.fillText("HUAI JIU KOPITIAM · EST. 1968", w / 2, 170);
  });
  const wood = M("#7a4a2a");
  const sign = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 0.12), [wood, wood, wood, wood, texMat(signTex), wood]);
  at(sign, -1.6, 3.55, -4.8); scene.add(sign);
  // signboard upgrade: gold frame with light bulbs
  const signFrame = new THREE.Group();
  signFrame.add(at(box(6.3, 0.1, 0.16, "#e9b21f", { out: 0.02 }), 0, 0.66, 0), at(box(6.3, 0.1, 0.16, "#e9b21f", { out: 0.02 }), 0, -0.66, 0));
  for (const sx of [-3.12, 3.12]) signFrame.add(at(box(0.1, 1.42, 0.16, "#e9b21f", { out: 0.02 }), sx, 0, 0));
  const bulbs = [];
  for (let k = 0; k < 14; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff3a8" })); at(b, -2.9 + k * 0.446, 0.66, 0.1); signFrame.add(b); bulbs.push(b); }
  at(signFrame, -1.6, 3.55, -4.78); signFrame.visible = false; scene.add(signFrame);
  anim.signFrame = signFrame; anim.bulbs = bulbs;
  // floor tiles upgrade: classic black-and-white Peranakan-style checker
  const floorTiles = canvasTex(512, 512, (g, w) => {
    const n = 8, c = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = (i + j) % 2 ? "#f4ecd8" : "#2f6b5a"; g.fillRect(i * c, j * c, c, c);
      g.fillStyle = (i + j) % 2 ? "#d7322b" : "#e9b21f"; g.beginPath(); g.arc(i * c + c / 2, j * c + c / 2, c * 0.14, 0, 7); g.fill();
    }
  });
  floorTiles.wrapS = floorTiles.wrapT = THREE.RepeatWrapping; floorTiles.repeat.set(3, 3.4);
  anim.floor = floor; anim.floorTex = floorTex; anim.tileTex = floorTiles;

  // wall clock (hand driven by the game clock) and calendar
  const clock = cyl(0.35, 0.35, 0.08, "#fff6df"); clock.rotation.x = Math.PI / 2; at(clock, 3.6, 3.4, -4.82); scene.add(clock);
  const hand = box(0.04, 0.26, 0.02, "#2a1a10", { out: 0 }); hand.geometry.translate(0, 0.11, 0); at(hand, 0, 0.05, 0);
  const handPivot = new THREE.Group(); handPivot.rotation.x = -Math.PI / 2; handPivot.add(hand); clock.add(handPivot);
  anim.clockHand = handPivot;
  const calTex = canvasTex(128, 180, (g, w) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, 180); g.fillStyle = "#d7322b"; g.fillRect(0, 0, w, 50); g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.fillText("1968", w / 2, 36); g.fillStyle = "#d7322b"; g.font = "bold 70px sans-serif"; g.fillText("日历", w / 2, 135); });
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshBasicMaterial({ map: calTex }));
  cal.rotation.y = Math.PI / 2; at(cal, -6.85, 2.9, -1); scene.add(cal);

  // drinks counter (back-left)
  const counter = new THREE.Group();
  counter.add(at(box(4.2, 1.1, 1, "#8b5a34"), 0, 0.55, 0));
  counter.add(at(box(4.4, 0.1, 1.15, "#e8e4dc"), 0, 1.15, 0));
  counter.add(at(box(4.2, 0.5, 0.06, "#2f8a66", { out: 0 }), 0, 0.55, 0.52));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.7), texMat(null, { color: "#bfe8f0", transparent: true, opacity: 0.45 }));
  counter.add(at(glass, 1.3, 1.5, 0));
  for (let i = 0; i < 4; i++) counter.add(at(box(0.22, 0.12, 0.22, ["#e9a10f", "#f0d9a0", "#c98b4b", "#e9a10f"][i], { out: 0.06 }), 0.9 + i * 0.27, 1.27, 0));
  anim.kettles = [];
  for (const x of [-1.6, -1.0]) {
    const k = cyl(0.2, 0.26, 0.5, "#c7c7c2"); at(k, x, 1.45, -0.1);
    const sp = cyl(0.03, 0.05, 0.4, "#c7c7c2", { out: 0.1 }); sp.rotation.z = -1; at(sp, 0.28, 0.05, 0); k.add(sp);
    k.add(at(cyl(0.08, 0.08, 0.06, "#2a1a10"), 0, 0.28, 0)); counter.add(k); anim.kettles.push(k);
  }
  anim.kettles[1].visible = false; // second kettle is an upgrade
  counter.add(at(cyl(0.12, 0.02, 0.3, "#d9c39a", { out: 0.06 }), -0.4, 1.6, 0));
  for (let i = 0; i < 5; i++) counter.add(at(cyl(0.09, 0.09, 0.18, i % 2 ? "#e04a3a" : "#2f6fb0", { out: 0.06 }), -0.3 + i * 0.22, 1.29, 0.38));
  for (let i = 0; i < 4; i++) for (let j = 0; j <= i % 2; j++) counter.add(at(cyl(0.08, 0.06, 0.12, "#fff", { out: 0.06 }), 0.25 + i * 0.2, 1.27 + j * 0.13, -0.3));
  at(counter, -4.5, 0, -3.6); scene.add(counter);
  scene.add(at(box(4, 0.08, 0.4, "#7a4a2a"), -4.5, 2.3, -4.7));
  for (let i = 0; i < 8; i++) scene.add(at(cyl(0.14, 0.14, 0.32, ["#e9a10f", "#f4efe3", "#b5562f", "#8fd3bd"][i % 4], { out: 0.06 }), -6.1 + i * 0.45, 2.5, -4.7));

  // hawker stalls (back right; slot 4 on the right side once unlocked)
  const STALL_LOOK = { chicken_rice: ["CHICKEN RICE", "#d7322b"], char_kway_teow: ["CHAR KWAY TEOW", "#1f6b4f"],
    popiah: ["POPIAH", "#2f6fb0"], satay: ["SATAY", "#b5651d"] };
  const SLOT_POS = [[-0.4, -4.2, 0], [2.2, -4.2, 0], [4.8, -4.2, 0], [-6.2, 4.6, Math.PI / 2]];
  const SKIN = ["#f2c9a0", "#d9a77a", "#b57f55", "#f6d7b8"];
  anim.stalls = [];
  function makeStall(kind, i) {
    const [name, col] = STALL_LOOK[kind] || ["TO LET", "#9a8f80"];
    const open = !!STALL_LOOK[kind];
    const g = new THREE.Group();
    g.add(at(box(2.3, 1, 0.9, open ? "#f4efe3" : "#cfc8bb"), 0, 0.5, 0));
    g.add(at(box(2.4, 0.08, 1, "#c7c7c2"), 0, 1.04, 0));
    g.add(at(box(2.3, 0.35, 0.06, col, { out: 0 }), 0, 0.55, 0.46));
    for (const sx of [-1.1, 1.1]) g.add(at(box(0.08, 1.6, 0.08, "#7a4a2a", { out: 0 }), sx, 1.85, 0.4));
    const st = canvasTex(512, 110, (c, w) => { c.fillStyle = col; c.fillRect(0, 0, w, 110); c.fillStyle = "#fff6df"; c.font = 'bold 56px "Lilita One",sans-serif'; c.textAlign = "center"; c.fillText(name, w / 2, 74); });
    const cm = M(col);
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.08), [cm, cm, cm, cm, texMat(st), cm]), 0, 2.7, 0.4));
    const steams = [];
    let hawker = null, look = null;
    if (!open) {
      for (let k = 0; k < 5; k++) g.add(at(box(2.2, 0.16, 0.04, "#a9a296", { out: 0 }), 0, 1.25 + k * 0.2, 0.42)); // shutters
    } else {
      g.add(at(cyl(0.3, 0.22, 0.25, kind === "char_kway_teow" ? "#2a2a2a" : "#c7c7c2"), -0.5, 1.2, 0));
      if (kind === "chicken_rice") {
        for (let k = 0; k < 3; k++) { const ch = sph(0.13, "#f3d39a", { out: 0.06 }); ch.scale.set(1.4, 0.8, 1); g.add(at(ch, 0.3 + k * 0.18, 1.55, -0.3)); }
        g.add(at(box(0.7, 0.04, 0.04, "#7a4a2a", { out: 0 }), 0.5, 1.7, -0.3));
      }
      if (kind === "satay") {
        g.add(at(box(1.0, 0.12, 0.35, "#3a2a20"), 0.4, 1.12, 0.1));
        for (let k = 0; k < 6; k++) { const sk = box(0.04, 0.03, 0.4, "#8b4a1a", { out: 0 }); at(sk, 0.0 + k * 0.15, 1.22, 0.1); g.add(sk); }
      }
      look = { shirt: kind === "char_kway_teow" ? "#fff" : "#f4e7c5", pants: "#3a3a3a", skin: SKIN[i], shorts: kind === "char_kway_teow" };
      hawker = person(look);
      at(hawker, 0.2, 0, -0.75); g.add(hawker);
      for (let k = 0; k < 4; k++) {
        const sm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.6, depthWrite: false }));
        sm.userData = { x: -0.5, y0: 1.4, ph: k / 4 }; g.add(sm); steams.push(sm);
      }
    }
    const [x, z, ry] = SLOT_POS[i];
    g.rotation.y = ry; at(g, x, 0, z);
    return { group: g, hawker, steams, kind, look, cook: 0 };
  }
  anim.setStalls = (slots, unlocked) => {
    slots.forEach((kind, i) => {
      const want = i < unlocked ? kind || "empty" : null;
      const cur = anim.stalls[i];
      if ((cur?.kind ?? null) === want) return;
      if (cur) { scene.remove(cur.group); anim.steams = anim.steams.filter((sm) => !cur.steams.includes(sm)); }
      anim.stalls[i] = want ? makeStall(want, i) : null;
      if (want) { scene.add(anim.stalls[i].group); anim.steams.push(...anim.stalls[i].steams); }
    });
  };
  anim.setStalls(["chicken_rice", "char_kway_teow", "popiah", null], 3);

  // ceiling fans
  for (const [x, z] of [[-3.2, 0.2], [0.4, 2], [3.8, 0.2], [-3.2, 3.6], [3.8, 3.6]]) {
    const g = new THREE.Group(); g.add(at(cyl(0.03, 0.03, 0.6, "#3a3a3a", { out: 0 }), 0, 0.3, 0));
    const rot = new THREE.Group(); rot.add(cyl(0.12, 0.1, 0.12, "#f4efe3"));
    for (let i = 0; i < 3; i++) { const b = box(1.1, 0.02, 0.18, "#7a4a2a", { out: 0.04 }); b.geometry.translate(0.62, 0, 0); b.rotation.y = (i * Math.PI * 2) / 3; rot.add(b); }
    g.add(rot); at(g, x, 3.9, z); scene.add(g); anim.fans.push(rot);
  }

  // bird cage (upgrade, hidden at start) and the shop cat
  const cage = new THREE.Group();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; cage.add(at(cyl(0.01, 0.01, 0.6, "#c99a4a", { out: 0 }, 4), Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25)); }
  cage.add(at(cyl(0.27, 0.27, 0.04, "#7a4a2a", { out: 0 }), 0, -0.3, 0));
  cage.add(at(mesh(new THREE.ConeGeometry(0.27, 0.25, 10), "#c99a4a", { out: 0 }), 0, 0.42, 0));
  const bird = sph(0.08, "#f3d34a", { out: 0.08 }); at(bird, 0, -0.15, 0); cage.add(bird);
  cage.add(at(cyl(0.01, 0.01, 0.9, "#3a3a3a", { out: 0 }, 4), 0, 0.95, 0));
  at(cage, 6.2, 2.9, 6.6); scene.add(cage); cage.visible = false;
  anim.cage = cage; anim.bird = bird;

  const cat = new THREE.Group();
  const cb = sph(0.2, "#e89a4a"); cb.scale.set(1.5, 0.9, 0.9); cat.add(at(cb, 0, 0.2, 0));
  cat.add(at(sph(0.15, "#e89a4a"), 0.3, 0.32, 0));
  for (const z of [-0.07, 0.07]) { cat.add(at(mesh(new THREE.ConeGeometry(0.05, 0.1, 6), "#e89a4a", { out: 0.06 }), 0.32, 0.47, z)); cat.add(at(sph(0.022, "#1a1010", { out: 0 }), 0.43, 0.34, z * 0.8)); }
  const tail = cap(0.035, 0.35, "#e89a4a"); tail.rotation.z = 0.9; at(tail, -0.38, 0.35, 0); cat.add(tail);
  at(cat, 6.2, 0, 4.8); cat.rotation.y = 2.4; scene.add(cat);
  anim.tail = tail; anim.cat = cat;

  // radio on the shelf (upgrade)
  const radio = new THREE.Group();
  radio.add(box(0.55, 0.32, 0.22, "#8b5a34", { out: 0.05 }));
  radio.add(at(cyl(0.09, 0.09, 0.02, "#e8d8b0", { out: 0 }), -0.12, 0, 0.12));
  radio.children[1].rotation.x = Math.PI / 2;
  radio.add(at(box(0.18, 0.12, 0.02, "#f3d39a", { out: 0 }), 0.13, 0, 0.12));
  at(radio, -2.9, 2.52, -4.7); radio.visible = false; scene.add(radio); anim.radio = radio;

  anim.setUpgrades = (owned) => {
    const has = new Set(owned || []);
    anim.kettles[1].visible = has.has("second_kettle");
    anim.cage.visible = has.has("bird_cages");
    anim.radio.visible = has.has("radio");
    anim.signFrame.visible = has.has("signboard");
    const tex = has.has("tiles") ? anim.tileTex : anim.floorTex;
    if (anim.floor.material.map !== tex) { anim.floor.material.map = tex; anim.floor.material.needsUpdate = true; }
  };
  // Stall hooks for the world: who cooks, where the counter front is, hide the hawker while delivering.
  const stallOf = (kind) => anim.stalls.find((s) => s && s.kind === kind && s.hawker);
  anim.cook = (kind, secs = 12) => { const s = stallOf(kind); if (s) s.cook = Math.max(s.cook, secs); };
  anim.stallFront = (kind) => {
    const s = stallOf(kind);
    if (!s) return null;
    const v = new THREE.Vector3(0.2, 0, 1.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.group.rotation.y).add(s.group.position);
    return { x: v.x, z: v.z, look: s.look };
  };
  anim.hawkerAway = (kind, away) => { const s = stallOf(kind); if (s) s.hawker.visible = !away; };
  anim.update = (t, dt, minute) => {
    anim.fans.forEach((f, i) => (f.rotation.y += dt * (5 + i * 0.3) * anim.fanSpeed));
    anim.steams.forEach((s) => { const u = (t * 0.4 + s.userData.ph) % 1; s.position.set(s.userData.x + Math.sin(u * 6) * 0.08, s.userData.y0 + u * 1.2, 0); s.scale.setScalar(0.5 + u * 1.2); s.material.opacity = 0.6 * (1 - u); });
    if (anim.signFrame.visible) anim.bulbs.forEach((b, k) => b.material.color.set((Math.floor(t * 3) + k) % 2 ? "#fff3a8" : "#e9a10f"));
    anim.tail.rotation.z = 0.9 + Math.sin(t * 3) * 0.3;
    anim.bird.position.y = -0.15 + Math.abs(Math.sin(t * 4)) * 0.05;
    anim.stalls.forEach((s, i) => {
      if (!s?.hawker) return;
      const ud = s.hawker.userData;
      ud.body.rotation.z = Math.sin(t * 3 + i) * 0.06;
      if (s.cook > 0) { // cooking an order: tossing the wok / chopping, with extra steam
        s.cook -= dt;
        ud.arms[0].rotation.x = -1.1 + Math.sin(t * 11 + i) * 0.45;
        ud.arms[1].rotation.x = -0.9 + Math.cos(t * 11 + i) * 0.35;
        s.steams.forEach((sm) => sm.scale.multiplyScalar(1.5));
        if (s.cook <= 0) ud.arms.forEach((a) => (a.rotation.x = 0));
      }
    });
    if (minute != null) anim.clockHand.rotation.y = -((minute / 60) % 12) / 12 * Math.PI * 2;
  };
  return anim;
}
