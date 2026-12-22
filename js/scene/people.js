// Cartoon people (natural proportions), chairs, cups and tables.
import * as THREE from "three";
import { mesh, at, box, cyl, sph, cap } from "./toon.js";

export const SKIN = ["#f2c9a0", "#d9a77a", "#b57f55", "#f6d7b8"];

// A person with natural proportions (about 7 heads tall) and jointed limbs: hips, knees, shoulders
// and elbows bend, so people walk, sit on chairs, sip, and carry trays. userData: body, arms (shoulder
// pivots), arm(i, shoulder, elbow), setPose("stand"|"sit"), walk(t), still(), setMood(mood).
const HIP_Y = 0.9, SEAT_Y = 0.47;
export function person({ shirt = "#fff", pants = "#3a4a6a", skin = SKIN[0], hair = "#1a1410", bald = false,
  shorts = false, dress = false, s = 1, glasses = false, hat = null } = {}) {
  const g = new THREE.Group();
  const rig = new THREE.Group(); g.add(rig); // lowered as a whole when sitting
  const body = new THREE.Group(); rig.add(body); // upper body: sways and leans
  const shoe = "#2a2420", O = { out: 0.035 };
  // legs: hip pivot -> thigh -> knee pivot -> shin -> shoe
  const hips = [], knees = [];
  for (const sx of [-0.095, 0.095]) {
    const hip = new THREE.Group(); at(hip, sx, HIP_Y, 0);
    const thighCol = dress ? skin : pants;
    hip.add(at(cap(0.072, 0.3, thighCol, O), 0, -0.21, 0));
    const knee = new THREE.Group(); at(knee, 0, -0.43, 0); hip.add(knee);
    knee.add(at(cap(0.058, 0.3, shorts || dress ? skin : pants, O), 0, -0.2, 0));
    knee.add(at(box(0.1, 0.07, 0.25, shoe, O), 0, -0.42, 0.05));
    if (shorts) hip.add(at(cyl(0.085, 0.09, 0.22, pants, O), 0, -0.12, 0));
    rig.add(hip); hips.push(hip); knees.push(knee);
  }
  // pelvis, torso, neck, head
  body.add(at(box(0.31, 0.16, 0.19, dress ? shirt : pants, O), 0, HIP_Y + 0.04, 0));
  const torso = cyl(0.19, 0.155, 0.5, shirt, O); torso.scale.z = 0.62; at(torso, 0, 1.22, 0); body.add(torso);
  for (const sx of [-1, 1]) { const sh = sph(0.075, shirt, O); sh.scale.set(1, 0.8, 0.9); body.add(at(sh, sx * 0.19, 1.44, 0)); }
  body.add(at(box(0.12, 0.05, 0.05, shirt, { out: 0 }), 0, 1.47, 0.07)); // collar
  if (dress) { const sk = cyl(0.17, 0.27, 0.5, shirt, O); sk.scale.z = 0.8; at(sk, 0, HIP_Y - 0.2, 0); body.add(sk); }
  body.add(at(cyl(0.048, 0.055, 0.1, skin, { out: 0 }), 0, 1.51, 0));
  const head = new THREE.Group(); at(head, 0, 1.63, 0); body.add(head);
  const skull = sph(0.112, skin, O); skull.scale.set(0.9, 1.08, 0.98); head.add(skull);
  for (const sx of [-1, 1]) {
    head.add(at(sph(0.022, skin, { out: 0 }), sx * 0.1, 0, -0.005)); // ears
    head.add(at(sph(0.013, "#1a1010", { out: 0 }), sx * 0.038, 0.012, 0.098)); // eyes
  }
  const brows = [-1, 1].map((sx) => { const b = box(0.04, 0.009, 0.01, hair === "#cfcfcf" || bald ? "#9a9a9a" : hair, { out: 0 }); at(b, sx * 0.038, 0.042, 0.1); head.add(b); return b; });
  const nose = mesh(new THREE.ConeGeometry(0.016, 0.04, 8), skin, { out: 0 }); nose.rotation.x = Math.PI / 2; at(nose, 0, -0.01, 0.11); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12, Math.PI), new THREE.MeshBasicMaterial({ color: "#6a2a20" }));
  mouth.rotation.z = Math.PI; at(mouth, 0, -0.05, 0.095); head.add(mouth);
  if (!bald) {
    const h = mesh(new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, 1.25), hair, O);
    h.scale.set(0.95, 1.05, 1.02); h.rotation.x = -0.3; at(h, 0, 0.025, -0.012); head.add(h);
    if (dress) head.add(at(sph(0.055, hair, O), 0, 0.03, -0.12)); // bun
  } else for (const sx of [-1, 1]) head.add(at(sph(0.04, "#cfcfcf", { out: 0 }), sx * 0.09, -0.005, -0.04));
  if (glasses) for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 14), new THREE.MeshBasicMaterial({ color: "#2a1a10" })); at(r, sx * 0.038, 0.012, 0.105); head.add(r); }
  if (hat) { head.add(at(cyl(0.2, 0.2, 0.015, hat), 0, 0.1, 0)); head.add(at(cyl(0.1, 0.115, 0.08, hat), 0, 0.14, 0)); }
  // arms: shoulder pivot -> upper arm -> elbow pivot -> forearm -> hand
  const arms = [], elbows = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); at(sh, sx * 0.215, 1.42, 0);
    const up = cap(0.048, 0.22, shirt, O); up.rotation.z = sx * 0.06; at(up, sx * 0.01, -0.14, 0); sh.add(up);
    const el = new THREE.Group(); at(el, sx * 0.015, -0.29, 0); sh.add(el);
    el.add(at(cap(0.04, 0.2, skin, O), 0, -0.13, 0));
    el.add(at(sph(0.045, skin, O), 0, -0.27, 0.005));
    body.add(sh); arms.push(sh); elbows.push(el);
  }
  g.scale.setScalar(s);
  const ud = g.userData;
  Object.assign(ud, { body, arms, elbows, hips, knees, mouth, head, pose: "stand" });
  // shoulder angle (negative = forward/up); elbow bends naturally unless given
  ud.arm = (i, shoulder, elbow = shoulder < -0.35 ? -0.7 : 0) => { arms[i].rotation.x = shoulder; elbows[i].rotation.x = elbow; };
  ud.setPose = (pose) => {
    ud.pose = pose;
    const sit = pose === "sit";
    rig.position.y = sit ? SEAT_Y - HIP_Y : 0;
    hips.forEach((h) => (h.rotation.x = sit ? -Math.PI / 2 : 0));
    knees.forEach((k) => (k.rotation.x = sit ? Math.PI / 2 : 0));
    body.position.y = 0;
    for (let i = 0; i < 2; i++) ud.arm(i, sit ? -0.55 : 0, sit ? -0.9 : 0); // forearms resting on the table
  };
  ud.walk = (t) => {
    const w = Math.sin(t * 8.5);
    hips[0].rotation.x = w * 0.45; hips[1].rotation.x = -w * 0.45;
    knees[0].rotation.x = Math.max(0, w) * 0.7; knees[1].rotation.x = Math.max(0, -w) * 0.7; // the trailing leg bends
    ud.arm(0, -w * 0.35, -0.25); ud.arm(1, w * 0.35, -0.25);
    rig.position.y = Math.abs(w) * 0.025;
  };
  ud.still = () => {
    if (ud.pose === "sit") return;
    hips.forEach((h) => (h.rotation.x = 0)); knees.forEach((k) => (k.rotation.x = 0));
    rig.position.y = 0; ud.arm(0, 0, 0); ud.arm(1, 0, 0);
  };
  ud.setMood = (mood) => {
    const angry = mood === "angry";
    mouth.rotation.z = angry ? 0 : Math.PI; mouth.position.y = angry ? -0.062 : -0.05;
    brows[0].rotation.z = angry ? -0.35 : 0; brows[1].rotation.z = angry ? 0.35 : 0;
  };
  ud.setPose("stand");
  return g;
}

export function chair() {
  const g = new THREE.Group();
  g.add(at(box(0.42, 0.06, 0.42, "#8b5a34"), 0, 0.45, 0));
  for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) g.add(at(box(0.05, 0.45, 0.05, "#6b4024", { out: 0 }), x, 0.22, z));
  for (const x of [-0.17, 0.17]) g.add(at(box(0.05, 0.5, 0.05, "#6b4024", { out: 0 }), x, 0.72, -0.18));
  g.add(at(box(0.42, 0.12, 0.05, "#8b5a34", { out: 0.05 }), 0, 0.92, -0.18));
  return g;
}

export function cup(c = "#7a4a2a") {
  const g = new THREE.Group();
  g.add(at(cyl(0.12, 0.12, 0.02, "#fff", { out: 0.08 }), 0, 0.01, 0));
  g.add(at(cyl(0.07, 0.055, 0.12, "#fff", { out: 0.08 }), 0, 0.08, 0));
  g.add(at(cyl(0.062, 0.062, 0.01, c, { out: 0 }), 0, 0.14, 0));
  return g;
}

export function table() {
  const g = new THREE.Group();
  const top = cyl(0.6, 0.6, 0.08, "#f1efea"); at(top, 0, 0.78, 0); g.add(top);
  g.add(at(cyl(0.62, 0.62, 0.04, "#6b4024", { out: 0 }), 0, 0.72, 0));
  g.add(at(cyl(0.06, 0.08, 0.7, "#3a2a1a", { out: 0 }), 0, 0.38, 0));
  g.add(at(cyl(0.3, 0.34, 0.05, "#3a2a1a", { out: 0 }), 0, 0.03, 0));
  g.userData.top = top;
  return g;
}

// Look by customer kind (deterministic per id). Regulars override with a fixed look.
const LOOKS = {
  office: [{ shirt: "#cfe3f5", pants: "#2a2a3a" }, { shirt: "#f5f0e0", pants: "#3a3a4a", glasses: true }, { shirt: "#e8d0f0", pants: "#2a2a3a" }],
  uncle: [{ shirt: "#fff", pants: "#3a3a3a", bald: true, shorts: true }, { shirt: "#f4e7c5", pants: "#4a3a2a", hair: "#cfcfcf" }, { shirt: "#e9e3d0", pants: "#2a3a2a", hair: "#9a9a9a", glasses: true }],
  auntie: [{ shirt: "#e88aa8", pants: "#5a2a4a", dress: true }, { shirt: "#f3c74a", pants: "#5a4a2a", dress: true, hair: "#4a3a3a" }, { shirt: "#8fc7e8", pants: "#2a4a5a", dress: true }],
  student: [{ shirt: "#fff", pants: "#2b4a8a", shorts: true, s: 0.85 }, { shirt: "#fff", pants: "#2b4a8a", s: 0.85 }, { shirt: "#fff", pants: "#6a2a2a", s: 0.85, dress: true }],
  trishaw: [{ shirt: "#e9e3d0", pants: "#2a3a2a", shorts: true, bald: true }, { shirt: "#d0c090", pants: "#3a3a2a", shorts: true, hat: "#e8d090" }],
};
export const REGULAR_LOOKS = {
  uncle_lim: { shirt: "#fff", pants: "#3a3a3a", bald: true, shorts: true, skin: SKIN[1], glasses: true },
  auntie_mei: { shirt: "#e05a7a", pants: "#4a2a3a", dress: true, hair: "#2a1a1a", skin: SKIN[3] },
  ah_boy: { shirt: "#fff", pants: "#2b4a8a", shorts: true, s: 0.82, skin: SKIN[1] },
  mr_tan: { shirt: "#bcd8f0", pants: "#1a1a2a", glasses: true, skin: SKIN[0] },
  madam_rose: { shirt: "#a050a0", pants: "#3a1a3a", dress: true, hair: "#7a5a3a", skin: SKIN[3], hat: "#f0e0b0" },
  ah_seng: { shirt: "#d0c090", pants: "#3a3a2a", shorts: true, hat: "#e8d090", skin: SKIN[2] },
  uncle_kumar: { shirt: "#f0f0e8", pants: "#5a4a3a", hair: "#e0e0e0", skin: SKIN[2], glasses: true },
  siti: { shirt: "#60b0a0", pants: "#2a4a4a", dress: true, hair: "#1a1010", skin: SKIN[1] },
};

export function personFor(c) {
  if (c.regular && REGULAR_LOOKS[c.regular]) return person(REGULAR_LOOKS[c.regular]);
  const opts = LOOKS[c.kind] || LOOKS.office;
  const look = opts[c.id % opts.length];
  return person({ skin: SKIN[(c.id * 7) % SKIN.length], ...look });
}
