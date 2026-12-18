// Chunky cartoon people, chairs, cups and tables.
import * as THREE from "three";
import { mesh, at, box, cyl, sph, cap } from "./toon.js";

export const SKIN = ["#f2c9a0", "#d9a77a", "#b57f55", "#f6d7b8"];

// A person with standing and seated leg poses. userData: body, standLegs, sitLegs, setPose(), walk(t).
export function person({ shirt = "#fff", pants = "#3a4a6a", skin = SKIN[0], hair = "#1a1410", bald = false,
  shorts = false, dress = false, s = 1, glasses = false, hat = null } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const legCol = shorts ? skin : pants;
  const standLegs = new THREE.Group(), sitLegs = new THREE.Group();
  const swing = [];
  for (const sx of [-0.1, 0.1]) {
    const pivot = new THREE.Group(); at(pivot, sx, 0.55, 0);
    pivot.add(at(cap(0.08, 0.3, legCol), 0, -0.2, 0));
    if (shorts) pivot.add(at(box(0.2, 0.18, 0.22, pants, { out: 0.05 }), 0, 0, 0));
    standLegs.add(pivot); swing.push(pivot);
    const thigh = cap(0.08, 0.3, shorts ? pants : legCol); thigh.rotation.x = Math.PI / 2; at(thigh, sx, 0.5, 0.22); sitLegs.add(thigh);
    sitLegs.add(at(cap(0.075, 0.25, legCol), sx, 0.23, 0.42));
  }
  g.add(standLegs, sitLegs);
  const torso = dress ? cyl(0.2, 0.33, 0.62, shirt) : cap(0.22, 0.28, shirt);
  at(torso, 0, 0.86, 0); body.add(torso);
  const arms = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); at(pivot, sx * 0.25, 1.02, 0);
    const arm = cap(0.065, 0.3, shirt); arm.rotation.z = sx * 0.25; at(arm, sx * 0.03, -0.17, 0); pivot.add(arm);
    pivot.add(at(sph(0.07, skin), sx * 0.08, -0.4, 0));
    body.add(pivot); arms.push(pivot);
  }
  body.add(at(sph(0.3, skin), 0, 1.38, 0));
  if (!bald) {
    const h = mesh(new THREE.SphereGeometry(0.315, 20, 12, 0, Math.PI * 2, 0, 1.35), hair);
    h.rotation.x = -0.35; at(h, 0, 1.41, -0.02); body.add(h);
  } else for (const sx of [-1, 1]) body.add(at(sph(0.08, "#d8d8d8", { out: 0 }), sx * 0.27, 1.38, -0.05));
  for (const sx of [-1, 1]) {
    body.add(at(sph(0.04, "#1a1010", { out: 0 }), sx * 0.1, 1.4, 0.27));
    body.add(at(sph(0.05, "#f08a7a", { out: 0 }), sx * 0.17, 1.3, 0.24));
  }
  if (glasses) for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14), new THREE.MeshBasicMaterial({ color: "#2a1a10" })); at(r, sx * 0.1, 1.41, 0.29); body.add(r); }
  if (hat) { body.add(at(cyl(0.34, 0.34, 0.03, hat), 0, 1.6, 0)); body.add(at(cyl(0.2, 0.22, 0.16, hat), 0, 1.68, 0)); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), new THREE.MeshBasicMaterial({ color: "#3a1a10" }));
  mouth.rotation.z = Math.PI; at(mouth, 0, 1.29, 0.29); body.add(mouth);
  g.scale.setScalar(s);
  const ud = g.userData;
  Object.assign(ud, { body, standLegs, sitLegs, arms, mouth, pose: "stand" });
  ud.setPose = (pose) => {
    ud.pose = pose;
    standLegs.visible = pose !== "sit";
    sitLegs.visible = pose === "sit";
    body.position.y = pose === "sit" ? 0.02 : 0;
    arms.forEach((a) => (a.rotation.x = pose === "sit" ? -0.7 : 0));
  };
  ud.walk = (t) => {
    swing[0].rotation.x = Math.sin(t * 9) * 0.5; swing[1].rotation.x = -Math.sin(t * 9) * 0.5;
    arms[0].rotation.x = -Math.sin(t * 9) * 0.4; arms[1].rotation.x = Math.sin(t * 9) * 0.4;
    body.position.y = Math.abs(Math.sin(t * 9)) * 0.04;
  };
  ud.still = () => { swing.forEach((p) => (p.rotation.x = 0)); if (ud.pose !== "sit") arms.forEach((a) => (a.rotation.x = 0)); };
  ud.setMood = (mood) => { mouth.rotation.z = mood === "angry" ? 0 : Math.PI; mouth.position.y = mood === "angry" ? 1.25 : 1.29; };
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
