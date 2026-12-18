// Sun, sky and ambient light following the game clock and weather.
import * as THREE from "three";

export function createLighting(scene) {
  const hemi = new THREE.HemisphereLight("#fff4dc", "#b48a5a", 1.4);
  const sun = new THREE.DirectionalLight("#ffe2b0", 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -0.0008;
  scene.add(hemi, sun, sun.target);
  const dawn = new THREE.Color("#f6b77e"), noon = new THREE.Color("#f3d9a4"), eve = new THREE.Color("#e9925a"), rain = new THREE.Color("#8e9bab"), night = new THREE.Color("#c98a6a");
  let key = "";
  function setTime(minute = 450, weather = null, dim = false) {
    const k = `${Math.round(minute)}|${weather}|${dim}`;
    if (k === key) return;
    key = k;
    const t = Math.max(0, Math.min(1, (minute - 360) / 720));
    const ang = Math.PI * (0.1 + 0.8 * t);
    sun.position.set(Math.cos(ang) * -18 + 6, Math.sin(ang) * 20 + 3, 14);
    sun.target.position.set(0, 0, 0);
    const warm = 1 - Math.sin(Math.PI * t);
    sun.color.setHSL(0.09, 0.9, 0.75 + 0.2 * (1 - warm));
    sun.intensity = 1.6 + 1.2 * Math.sin(Math.PI * t);
    const bg = t < 0.5 ? dawn.clone().lerp(noon, t * 2) : noon.clone().lerp(eve, (t - 0.5) * 2);
    hemi.intensity = 1.4;
    if (weather === "rain") { bg.lerp(rain, 0.7); sun.intensity *= 0.45; hemi.intensity = 1.1; }
    if (dim) { sun.intensity *= 0.6; hemi.intensity *= 0.7; bg.lerp(night, 0.3); }
    scene.background = bg;
  }
  return { setTime, sun, hemi };
}
