// Toon materials, outlines and primitive helpers (cel-shaded cartoon look).
import * as THREE from "three";

export const gradientMap = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const mats = {};
export const M = (c) => mats[c] || (mats[c] = new THREE.MeshToonMaterial({ color: c, gradientMap }));
export const OUTLINE = new THREE.MeshBasicMaterial({ color: "#2a1a10", side: THREE.BackSide });

export function mesh(geo, color, { out = 0.04, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, typeof color === "string" ? M(color) : color);
  m.castShadow = shadow;
  m.receiveShadow = true;
  if (out) {
    const o = new THREE.Mesh(geo, OUTLINE);
    o.scale.setScalar(1 + out);
    o.raycast = () => {};
    m.add(o);
  }
  return m;
}
export const at = (o, x, y, z) => (o.position.set(x, y, z), o);
export const box = (w, h, d, c, opt) => mesh(new THREE.BoxGeometry(w, h, d), c, opt);
export const cyl = (rt, rb, h, c, opt, s = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, s), c, opt);
export const sph = (r, c, opt) => mesh(new THREE.SphereGeometry(r, 20, 14), c, opt);
export const cap = (r, l, c, opt) => mesh(new THREE.CapsuleGeometry(r, l, 6, 12), c, opt);

export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const texMat = (map, extra = {}) => new THREE.MeshToonMaterial({ map, gradientMap, ...extra });
