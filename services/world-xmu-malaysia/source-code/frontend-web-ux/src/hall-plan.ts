import { hallTurn } from "./player";
import {
  distance,
  foyer,
  gallery,
  insideHall,
  porticoColumns,
  vestibuleJamb,
  type Point,
} from "./survey";

// The same turns drive the compass, the gold arrow and the recenter button.
// Look beyond the doors on the final leg, but measure only to the sill.
export function hallExit(at: Point) {
  if (!insideHall(at)) return;
  const points = [{ x: at.x, z: at.z }];
  let remaining = 0;
  // At most one turn around a column, one into the aisle, one into
  // the central bay, and the straight run through the doors.
  for (let i = 0; i < 4; i++) {
    const from = points[i]!;
    const to = hallTurn(from);
    if (!insideHall(to)) {
      const t = (foyer.door - from.z) / (to.z - from.z);
      const sill = { x: from.x + (to.x - from.x) * t, z: foyer.door };
      points.push(sill);
      remaining += distance(from, sill);
      return { points, next: i ? points[1]! : to, remaining };
    }
    remaining += distance(from, to);
    points.push(to);
  }
}

// World X/Z coordinates, north-up like the campus compass. The exterior
// paving and columns help distinguish the courtyard from the glazed rooms.
function draw(c: CanvasRenderingContext2D) {
  const { front, back, end, jamb } = gallery;
  const { wall, lobby, setback, door, halfDoor } = foyer;
  c.fillStyle = "#213946";
  c.fillRect(-40, -30, 80, 50);
  c.fillStyle = "#b6c4af";
  c.fillRect(-40, door, 80, 18);
  c.fillStyle = "#dbe0d4";
  c.fillRect(-2.3, door, 4.6, 18);
  const gate = vestibuleJamb;
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    c.fillStyle = "#668480";
    for (const p of porticoColumns) c.fillRect(p.x - 0.84, p.z - 0.84, 1.68, 1.68);
    c.fillStyle = "#334b58";
    c.fillRect(gate.x - gate.w / 2, gate.z - gate.d / 2, gate.w, gate.d);
    c.beginPath();
    c.moveTo(0, lobby);
    c.lineTo(wall, lobby - setback);
    c.lineTo(wall, back);
    c.lineTo(end - jamb / 2, back);
    c.lineTo(end - jamb / 2, front);
    c.lineTo(wall, front);
    c.lineTo(wall, door);
    c.lineTo(halfDoor, door);
    c.lineTo(0, door);
    c.fillStyle = "#478385";
    c.fill();
    c.strokeStyle = "#c3e9e6";
    c.lineWidth = 0.27;
    c.stroke();
    c.fillStyle = "#233d4d";
    for (const p of gallery.columns) {
      c.beginPath();
      c.arc(p.x, p.z, p.radius, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  c.fillStyle = "#fff8d7";
  c.fillRect(-halfDoor, door - 0.27, halfDoor * 2, 0.54);
}
export const hallPlan = { draw, exit: hallExit };
export type HallPlan = typeof hallPlan;
