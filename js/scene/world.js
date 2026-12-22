// Snapshot-driven actors: customers, helpers, the towkay, tables and cups.
import * as THREE from "three";
import { at, box, cyl, sph } from "./toon.js";
import { emit } from "../bus.js";
import { person, personFor, chair, cup, table, SKIN } from "./people.js";
import { TABLES, DOOR, FRONT_Z, COUNTER_TOWKAY, HELPER_HOME, seatPos, queueSpot, nearestAisle, tableSide } from "./layout.js";

const BACK_Z = -1.9;
const WALK = 2.6; // units per real second at speed 1
const PICKUP = { x: -3.3, z: -2.75, rotY: Math.PI * 0.85 }; // front of the drinks counter
const RUNNER_HOME = { x: -2.6, z: -2.4, rotY: 0.6 };
const MAX_TRAY = 3;

// Things carried on trays and set on tables.
const LIQ = { kopi: "#4a2a18", teh: "#a8552a", milo: "#5e3b22", yuanyang: "#6e3a22" };
function itemMesh(job) {
  const g = new THREE.Group();
  if (job.kind === "drink") {
    if (job.iced) {
      g.add(at(cyl(0.075, 0.065, 0.24, "#d8eef8", { out: 0.06 }), 0, 0.12, 0));
      g.add(at(cyl(0.066, 0.058, 0.17, LIQ[job.item] || "#7a4a2a", { out: 0 }), 0, 0.1, 0));
      g.add(at(box(0.05, 0.05, 0.05, "#ffffff", { out: 0 }), 0.01, 0.21, 0.01));
    } else g.add(cup(LIQ[job.item] || "#7a4a2a"));
    return g;
  }
  g.add(at(cyl(0.2, 0.18, 0.025, "#ffffff", { out: 0.06 }), 0, 0.012, 0));
  const it = job.item;
  if (it === "kaya_toast") { g.add(at(box(0.22, 0.04, 0.12, "#d99a4a", { out: 0.06 }), 0, 0.05, -0.04)); g.add(at(box(0.22, 0.04, 0.12, "#d99a4a", { out: 0.06 }), 0.02, 0.09, 0.05)); }
  else if (it === "soft_eggs") { g.add(at(cyl(0.09, 0.06, 0.07, "#f4efe3", { out: 0.06 }), 0, 0.05, 0)); g.add(at(sph(0.04, "#f0a020", { out: 0 }), 0, 0.08, 0)); }
  else if (it === "mooncake") { g.add(at(cyl(0.1, 0.1, 0.06, "#c07a2c", { out: 0.06 }), 0, 0.05, 0)); }
  else if (it === "chicken_rice") { const r = sph(0.1, "#fbf6ea", { out: 0.05 }); r.scale.y = 0.6; g.add(at(r, -0.05, 0.05, 0)); g.add(at(box(0.14, 0.03, 0.08, "#f3d39a", { out: 0.05 }), 0.08, 0.05, 0.02)); }
  else if (it === "char_kway_teow") { const n = sph(0.13, "#6b3a1a", { out: 0.05 }); n.scale.y = 0.4; g.add(at(n, 0, 0.05, 0)); }
  else if (it === "popiah") { for (const z of [-0.05, 0.05]) { const r = cyl(0.035, 0.035, 0.22, "#f4e7c5", { out: 0.05 }); r.rotation.z = Math.PI / 2; g.add(at(r, 0, 0.05, z)); } }
  else if (it === "satay") { for (let k = 0; k < 4; k++) g.add(at(box(0.2, 0.03, 0.025, "#8b4a1a", { out: 0.05 }), 0, 0.04, -0.06 + k * 0.04)); }
  else g.add(at(sph(0.08, "#c98a3a", { out: 0.05 }), 0, 0.05, 0));
  return g;
}
function trayMesh() {
  const t = new THREE.Group();
  t.add(cyl(0.27, 0.27, 0.03, "#b5562f", { out: 0.05 }));
  t.userData.slots = new THREE.Group(); t.userData.slots.position.y = 0.02; t.add(t.userData.slots);
  return t;
}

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
    let budget = WALK * (this.walkMul || 1) * speed * dt;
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
    this.custSnap = new Map();
    this.itemsFor = new Map(); // customer id -> meshes set on the table
    this.jobs = []; // deliveries waiting at the counter
    this.trips = []; // hawkers walking plates to tables
    this.shop = null; // set by scene/index.js (stall positions, cooking animation)
    // Ah Boy, the towkay's son: always on hand to run drinks and food to the tables.
    this.runners = [];
    const boy = new Actor(person({ shirt: "#f4efe3", pants: "#2f6fb0", shorts: true, hair: "#1a1410", skin: SKIN[0], s: 0.9 }), RUNNER_HOME);
    this.addRunner(boy, RUNNER_HOME);
    scene.add(boy.mesh);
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

  addRunner(actor, home) {
    const tray = trayMesh(); at(tray, 0.22, 1.08, 0.34); tray.visible = false;
    actor.mesh.userData.body.add(tray);
    actor.walkMul = 1.45;
    this.runners.push({ actor, home, tray, state: "idle", load: [], wait: 0, helper: null });
  }
  spotFor(c) {
    const s = seatPos(c.table, c.seat), [tx, tz] = TABLES[c.table];
    const n = (this.itemsFor.get(c.id) || []).length;
    const ox = (tx - s.x) * 0.5, oz = (tz - s.z) * 0.5, side = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.22;
    return { x: s.x + ox + (oz ? side : 0), z: s.z + oz + (ox ? side : 0) };
  }
  placeItem(job) {
    const c = this.custSnap.get(job.customer_id), a = this.customers.get(job.customer_id);
    if (!c || c.table == null || !a || a.leaving) return false;
    const m = itemMesh(job), p = this.spotFor(c);
    at(m, p.x, 0.81, p.z);
    this.scene.add(m);
    if (!this.itemsFor.has(c.id)) this.itemsFor.set(c.id, []);
    this.itemsFor.get(c.id).push(m);
    return true;
  }
  dropCup(id) {
    for (const m of this.itemsFor.get(id) || []) this.scene.remove(m);
    this.itemsFor.delete(id);
  }
  pendingFor(id) {
    return this.jobs.some((j) => j.customer_id === id) || this.runners.some((r) => r.load.some((j) => j.customer_id === id))
      || this.trips.some((t) => t.job.customer_id === id);
  }
  deliver(job) {
    const ok = this.placeItem(job);
    emit("delivered", { ...job, ok });
  }

  leave(id, a) {
    a.mesh.userData.setPose("stand");
    this.dropCup(id);
    a.goTo({ x: DOOR.x, z: DOOR.z });
    a.leaving = true;
    this.leavers.add(id);
  }

  update(snap) {
    this.custSnap = new Map(snap.customers.map((c) => [c.id, c]));
    for (const f of snap.fx || []) {
      if (f.type === "served_ok" && f.table != null) this.jobs.push({ customer_id: f.customer_id, order_id: f.order_id, kind: f.kind, item: f.item, iced: f.iced, score: f.score, done: f.done, table: f.table, t: 0 });
      else if (f.type === "dish_ordered") this.shop?.cook(f.stall, 14);
      else if (f.type === "dish_delivered") this.startTrip({ customer_id: f.customer_id, kind: "dish", item: f.stall, table: f.table });
    }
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
        // after a reload nothing is in flight: put the order straight on the table
        if (c.state === "served" && !this.itemsFor.has(c.id) && !this.pendingFor(c.id)) this.placeItem({ customer_id: c.id, kind: "drink", item: "kopi" });
      }
    }
    for (const [id, a] of this.customers) if (!seen.has(id) && !a.leaving) this.leave(id, a);

    // waiters (hired helpers): clear tables when the engine says so, otherwise run orders like Ah Boy
    while (this.helpers.length < snap.helpers.length) {
      const i = this.helpers.length;
      const home = { x: HELPER_HOME.x + i * 0.8, z: HELPER_HOME.z, rotY: 0.5 };
      const h = new Actor(person({ shirt: "#2f8a66", pants: "#1a1a1a", skin: SKIN[3 - (i % 2)] }), home);
      this.scene.add(h.mesh); this.helpers.push(h);
      this.addRunner(h, home);
      this.runners[this.runners.length - 1].helper = i;
    }
    while (this.helpers.length > snap.helpers.length) {
      const h = this.helpers.pop();
      const r = this.runners.find((x) => x.actor === h);
      if (r) { r.load.forEach((j) => this.deliver(j)); this.runners.splice(this.runners.indexOf(r), 1); }
      this.scene.remove(h.mesh);
    }
    snap.helpers.forEach((h, i) => {
      const a = this.helpers[i], r = this.runners.find((x) => x.actor === a);
      a.clearing = h.state === "clearing";
      if (h.table != null) {
        if (r.state !== "idle") { r.load.forEach((j) => this.deliver(j)); this.endRun(r, false); } // drop everything, go clean
        r.state = "busy";
        a.goTo(tableSide(h.table));
      } else if (r.state === "busy") { r.state = "idle"; a.goTo(r.home); }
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
    this.runFrame(dt, sp); // steps Ah Boy and the waiters
    for (const h of this.helpers) if (!h.moving && h.clearing) h.mesh.userData.arm(1, -0.9 + Math.sin(h.t * 8) * 0.35, -0.5); // wiping
    for (const [id, items] of this.itemsFor) { // sipping and eating
      const a = this.customers.get(id);
      if (!a || a.mesh.userData.pose !== "sit" || !items.length) continue;
      const k = Math.sin(a.t * 0.9 + id * 1.7);
      if (k > 0.55) a.mesh.userData.arm(1, -0.75, -1.9 - (k - 0.55) * 0.6); // cup to the lips
      else a.mesh.userData.arm(1, -0.55, -0.9);
      a.mesh.userData.body.rotation.x = k > 0.55 ? -0.06 : 0;
    }
    this.towkay.step(dt, sp);
    if (this.brewing > 0) {
      this.brewing -= dt;
      this.towkay.mesh.userData.arm(1, -0.8 + Math.sin(this.towkay.t * 6) * 0.15, -0.9);
    }
  }

  endRun(r, home = true) {
    r.load = []; r.tray.visible = false; r.tray.userData.slots.clear();
    r.state = "idle";
    if (home) r.actor.goTo(r.home);
  }
  runFrame(dt, sp) {
    for (const j of this.jobs) j.t += dt;
    // nobody to carry it for too long (e.g. every waiter is cleaning): set it down anyway
    for (let i = this.jobs.length - 1; i >= 0; i--) if (this.jobs[i].t > 25) this.deliver(this.jobs.splice(i, 1)[0]);
    for (const r of this.runners) {
      const a = r.actor, moving = a.step(dt, sp);
      if (r.load.length) a.mesh.userData.arm(1, -0.35, -1.25); // tray held up
      if (r.state === "idle" && this.jobs.length) { r.state = "fetch"; a.goTo(PICKUP); }
      else if (r.state === "fetch" && !moving) {
        if (!this.jobs.length) { this.endRun(r); continue; }
        // take the oldest orders, then visit their tables nearest-first
        r.load = this.jobs.splice(0, MAX_TRAY);
        r.load.forEach((j, k) => { const m = itemMesh(j); at(m, (k - 1) * 0.15, 0, (k % 2) * 0.08); r.tray.userData.slots.add(m); });
        r.tray.visible = true;
        r.state = "deliver";
        this.nextStop(r);
      } else if (r.state === "deliver" && !moving) {
        if ((r.wait -= dt) > 0) { a.mesh.userData.arm(1, -0.9, -0.5); continue; }
        const j = r.load.shift(); // set the order down at the table
        r.tray.userData.slots.children[0]?.removeFromParent();
        if (j) this.deliver(j);
        if (!r.load.length) { this.endRun(r); continue; }
        this.nextStop(r);
      }
    }
    for (let i = this.trips.length - 1; i >= 0; i--) {
      const tr = this.trips[i], moving = tr.actor.step(dt, sp);
      if (tr.state !== "back") tr.actor.mesh.userData.arm(1, -0.35, -1.25);
      if (moving) continue;
      if (tr.state === "out") {
        tr.state = "hand"; tr.wait = 0.6;
      } else if (tr.state === "hand" && (tr.wait -= dt) <= 0) {
        tr.tray.userData.slots.clear(); tr.tray.visible = false;
        this.deliver(tr.job);
        tr.state = "back"; tr.actor.goTo(tr.home);
      } else if (tr.state === "back") {
        this.scene.remove(tr.actor.mesh);
        this.shop?.hawkerAway(tr.job.item, false);
        this.trips.splice(i, 1);
      }
    }
  }
  nextStop(r) {
    const p = r.actor.mesh.position;
    r.load.sort((x, y) => dist(p, this.stopFor(x)) - dist(p, this.stopFor(y)));
    const st = this.stopFor(r.load[0]);
    r.actor.goTo(st);
    r.wait = 0.45; // brief pause at the table while the order is set down
  }
  stopFor(job) {
    const c = this.custSnap.get(job.customer_id);
    return tableSide(c?.table ?? job.table);
  }
  startTrip(job) {
    const front = this.shop?.stallFront(job.item);
    const c = this.custSnap.get(job.customer_id);
    if (!front || !c || c.table == null || this.trips.some((t) => t.job.item === job.item)) { this.deliver(job); return; }
    const actor = new Actor(person(front.look), front);
    actor.walkMul = 1.3;
    const tray = trayMesh(); at(tray, 0.22, 1.08, 0.34);
    tray.userData.slots.add(itemMesh(job));
    actor.mesh.userData.body.add(tray);
    actor.mesh.userData.arm(1, -0.35, -1.25);
    this.scene.add(actor.mesh);
    this.shop?.hawkerAway(job.item, true);
    actor.goTo(tableSide(c.table));
    this.trips.push({ actor, tray, job, state: "out", home: { x: front.x, z: front.z, rotY: Math.PI }, wait: 0 });
  }

  headOf(id) {
    const a = this.customers.get(id);
    if (!a) return null;
    const v = new THREE.Vector3();
    a.mesh.getWorldPosition(v);
    v.y += (a.mesh.userData.pose === "sit" ? 1.55 : 1.98) * a.mesh.scale.y;
    return v;
  }
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
