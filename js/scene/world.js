// Snapshot-driven actors: customers, helpers, the towkay, tables and cups.
import * as THREE from "three";
import { at, box, cyl } from "./toon.js";
import { person, personFor, chair, cup, table, SKIN } from "./people.js";
import { TABLES, DOOR, FRONT_Z, COUNTER_TOWKAY, HELPER_HOME, seatPos, queueSpot, nearestAisle, tableSide } from "./layout.js";

const BACK_Z = -1.9;
const WALK = 2.6; // units per real second at speed 1

function route(from, to) {
  if (Math.hypot(from.x - to.x, from.z - to.z) < 1.2) return [to];
  const a1 = nearestAisle(from.x), a2 = nearestAisle(to.x);
  const corridor = (from.z + to.z) / 2 < 1.9 ? BACK_Z : FRONT_Z;
  const pts = [];
  if (from.z > FRONT_Z + 0.3 && corridor === FRONT_Z) pts.push({ x: a2, z: FRONT_Z }); // entering from the street
  else pts.push({ x: a1, z: from.z }, { x: a1, z: corridor }, { x: a2, z: corridor });
  pts.push({ x: a2, z: to.z }, to);
  return pts;
}

class Actor {
  constructor(mesh, pos) {
    this.mesh = mesh;
    this.path = [];
    this.t = Math.random() * 10;
    at(mesh, pos.x, 0, pos.z);
  }
  goTo(target, direct = false) {
    const p = this.mesh.position;
    const last = this.path[this.path.length - 1] || { x: p.x, z: p.z };
    if (Math.hypot(last.x - target.x, last.z - target.z) < 0.05) return;
    this.path = direct ? [target] : route({ x: p.x, z: p.z }, target);
    this.finalRot = target.rotY;
  }
  get moving() { return this.path.length > 0; }
  step(dt, speed) {
    const ud = this.mesh.userData;
    this.t += dt;
    if (!this.path.length) {
      ud.still?.();
      if (this.finalRot != null) this.mesh.rotation.y = this.finalRot;
      return false;
    }
    let budget = WALK * speed * dt;
    const p = this.mesh.position;
    while (budget > 0 && this.path.length) {
      const w = this.path[0];
      const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
      if (d <= budget) { p.x = w.x; p.z = w.z; budget -= d; this.path.shift(); }
      else { p.x += (dx / d) * budget; p.z += (dz / d) * budget; this.mesh.rotation.y = Math.atan2(dx, dz); budget = 0; }
    }
    ud.walk?.(this.t);
    return true;
  }
}

export class World {
  constructor(scene, speed = 1) {
    this.scene = scene;
    this.speed = Math.min(speed, 10);
    this.tables = [];
    this.customers = new Map();
    this.leavers = new Set();
    this.helpers = [];
    this.cupsFor = new Map();
    this.towkay = new Actor(person({ shirt: "#fff", pants: "#2a3a5a", shorts: true, hair: "#3a3a3a", skin: SKIN[1], s: 1.05 }), COUNTER_TOWKAY);
    this.towkay.finalRot = 0;
    scene.add(this.towkay.mesh);
    this.ensureTables(6);
  }

  ensureTables(n) {
    while (this.tables.length < Math.min(n, TABLES.length)) {
      const id = this.tables.length;
      const [x, z] = TABLES[id];
      const g = table(); at(g, x, 0, z);
      g.userData.top.userData.tableId = id;
      for (let s = 0; s < 4; s++) { const p = seatPos(id, s), c = chair(); at(c, p.x, 0, p.z); c.rotation.y = p.rotY; this.scene.add(c); }
      const dirty = new THREE.Group();
      dirty.add(at(cup(), -0.2, 0.82, -0.15), at(cup("#c98b4b"), 0.22, 0.82, 0.12));
      const plate = cyl(0.18, 0.18, 0.02, "#fff", { out: 0.06 }); dirty.add(at(plate, 0.05, 0.83, -0.3));
      dirty.add(at(box(0.16, 0.03, 0.12, "#c98a3a", { out: 0.06 }), 0.05, 0.86, -0.3));
      dirty.visible = false; g.add(dirty); g.userData.dirty = dirty;
      const reserved = at(box(0.36, 0.22, 0.03, "#d7322b", { out: 0.06 }), 0, 0.95, 0); reserved.visible = false;
      g.add(reserved); g.userData.reserved = reserved;
      this.scene.add(g);
      this.tables.push(g);
    }
  }

  addCup(id, c) {
    if (this.cupsFor.has(id) || c.table == null) return;
    const [tx, tz] = TABLES[c.table];
    const s = seatPos(c.table, c.seat);
    const k = cup(); at(k, s.x + (tx - s.x) * 0.5, 0.82, s.z + (tz - s.z) * 0.5);
    this.scene.add(k); this.cupsFor.set(id, k);
  }
  dropCup(id) {
    const k = this.cupsFor.get(id);
    if (k) { this.scene.remove(k); this.cupsFor.delete(id); }
  }

  leave(id, a) {
    a.mesh.userData.setPose("stand");
    this.dropCup(id);
    a.goTo({ x: DOOR.x, z: DOOR.z });
    a.leaving = true;
    this.leavers.add(id);
  }

  update(snap) {
    this.ensureTables(snap.tables.length);
    snap.tables.forEach((t) => {
      const g = this.tables[t.id];
      if (!g) return;
      g.userData.dirty.visible = t.dirty;
      g.userData.reserved.visible = !!t.reserved;
    });
    const seen = new Set();
    for (const c of snap.customers) {
      seen.add(c.id);
      let a = this.customers.get(c.id);
      if (!a) {
        a = new Actor(personFor(c), { x: DOOR.x + (Math.random() - 0.5), z: DOOR.z + 0.6 });
        this.scene.add(a.mesh);
        this.customers.set(c.id, a);
      }
      a.state = c.state;
      a.mesh.userData.setMood?.(c.mood || (c.patience < 0.3 ? "angry" : "happy"));
      if (c.state === "queued") {
        const members = snap.customers.filter((x) => x.party === c.party);
        a.goTo(queueSpot(c.queue_pos ?? 0, members.indexOf(c)));
      } else if (c.state === "leaving") {
        if (!a.leaving) this.leave(c.id, a);
      } else if (c.table != null) {
        const seat = seatPos(c.table, c.seat);
        if (a.mesh.userData.pose !== "sit") a.goTo(seat);
        if (c.state === "served") this.addCup(c.id, c);
      }
    }
    for (const [id, a] of this.customers) if (!seen.has(id) && !a.leaving) this.leave(id, a);

    // helpers
    while (this.helpers.length < snap.helpers.length) {
      const i = this.helpers.length;
      const h = new Actor(person({ shirt: "#2f8a66", pants: "#1a1a1a", skin: SKIN[3 - (i % 2)] }), { x: HELPER_HOME.x + i * 0.8, z: HELPER_HOME.z });
      const tray = cyl(0.25, 0.25, 0.03, "#b5562f", { out: 0.05 }); at(tray, 0.33, 0.78, 0.15);
      h.mesh.userData.body.add(tray);
      this.scene.add(h.mesh); this.helpers.push(h);
    }
    while (this.helpers.length > snap.helpers.length) this.scene.remove(this.helpers.pop().mesh);
    snap.helpers.forEach((h, i) => {
      const a = this.helpers[i];
      a.goTo(h.table != null ? tableSide(h.table) : { x: HELPER_HOME.x + i * 0.8, z: HELPER_HOME.z, rotY: 0.5 });
      a.clearing = h.state === "clearing";
    });

    // towkay leaves the counter to clear a table
    this.towkay.goTo(snap.towkay_table != null ? tableSide(snap.towkay_table) : COUNTER_TOWKAY);
  }

  frame(dt) {
    const sp = this.speed;
    for (const [id, a] of this.customers) {
      const moved = a.step(dt, sp);
      if (!moved && !a.leaving && (a.state === "seated" || a.state === "served") && a.mesh.userData.pose !== "sit") a.mesh.userData.setPose("sit");
      if (a.mesh.userData.pose === "sit") a.mesh.userData.body.rotation.z = Math.sin(a.t * 1.3 + id) * 0.04;
      if (a.leaving && !moved) {
        this.scene.remove(a.mesh); this.customers.delete(id); this.leavers.delete(id);
      }
    }
    for (const h of this.helpers) {
      if (!h.step(dt, sp) && h.clearing) h.mesh.userData.arms[1].rotation.x = -1 + Math.sin(h.t * 8) * 0.4;
    }
    this.towkay.step(dt, sp);
    if (this.brewing > 0) {
      this.brewing -= dt;
      this.towkay.mesh.userData.arms[1].rotation.x = -1.2 + Math.sin(this.towkay.t * 6) * 0.2;
    }
  }

  headOf(id) {
    const a = this.customers.get(id);
    if (!a) return null;
    const v = new THREE.Vector3();
    a.mesh.getWorldPosition(v);
    v.y += a.mesh.userData.pose === "sit" ? 1.95 : 2.05;
    return v;
  }
}
