// Where things are in the shop. The engine only knows table/seat ids; positions live here.
export const TABLES = [[-3.2, 0.2], [0.4, 0.2], [3.8, 0.2], [-3.2, 3.6], [0.4, 3.6], [3.8, 3.6], [-3.2, 6.0], [3.8, 6.0]];
export const SEAT_R = 0.95;
const SEAT_ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
export const DOOR = { x: 0.9, z: 8.6 };
export const AISLES = [-5.2, -1.4, 2.1, 5.6];
export const FRONT_Z = 5.3;
export const COUNTER_TOWKAY = { x: -4.4, z: -4.35, rotY: 0 };
export const HELPER_HOME = { x: -1.6, z: -2.6 };

export function seatPos(tableId, seat) {
  const [tx, tz] = TABLES[tableId] || TABLES[0];
  const a = SEAT_ANG[seat % 4];
  return { x: tx + Math.sin(a) * SEAT_R, z: tz + Math.cos(a) * SEAT_R, rotY: a + Math.PI };
}
export function queueSpot(i, member = 0) {
  return { x: -5.6 + i * 1.5 + member * 0.45, z: 7.4 - member * 0.25, rotY: Math.PI };
}
export function nearestAisle(x) {
  return AISLES.reduce((b, a) => (Math.abs(a - x) < Math.abs(b - x) ? a : b), AISLES[0]);
}
// Waypoints from the door to a seat, walking along aisles so people don't walk through tables.
export function pathTo(target) {
  const ax = nearestAisle(target.x);
  return [{ x: ax, z: Math.min(FRONT_Z + 1.4, DOOR.z) }, { x: ax, z: target.z }, target];
}
export function tableSide(tableId) {
  const [tx, tz] = TABLES[tableId] || TABLES[0];
  return { x: tx + 0.9, z: tz + 0.75, rotY: -2.3 };
}
