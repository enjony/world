import {
  arc,
  clamp,
  distance,
  foyer,
  gallery,
  behindReception,
  receptionLine,
  insideHall,
  inverse,
  local,
  stairDividers,
  stairEdge,
  stairReturn,
  frontSteps,
  rise,
  upper,
  lower,
  start,
  type Point,
} from "./survey";
import { type Viewpoint } from "./places";
import {
  island,
  islandSpring,
  islandAccess,
  islandPier,
  islandPromenade,
  lakeDistance,
  shoreDistance,
  support,
} from "./landform";
import type { Navigation } from "./navigation";
import { parking } from "./districts";

// Turning the camera must never move the player. From behind a stone
// drum, first face the clear aisle. At the centre, face through the doors.
export function hallTurn(p: Point): Point {
  const u = Math.abs(p.x);
  if (u < foyer.halfDoor - 0.42) return { x: 0, z: 4.1 };
  if (u > foyer.wall && p.z > -5.55) {
    for (const column of gallery.columns) {
      const dx = u - column.x;
      if (p.z > column.z && Math.abs(dx) < column.radius + 0.36)
        return { x: Math.sign(p.x) * (column.x + Math.sign(dx) * (column.radius + 0.55)), z: p.z };
    }
    return { x: p.x, z: gallery.axis };
  }
  return { x: 0, z: gallery.axis };
}

export type Ride = "walk" | "bike" | "fly";
export type Intent = {
  forward: number;
  strafe: number;
  turn: number;
  tilt: number;
  lift: number;
  boost: boolean;
};
export const idle = (): Intent => ({
  forward: 0,
  strafe: 0,
  turn: 0,
  tilt: 0,
  lift: 0,
  boost: false,
});
export type SavedPosition = Viewpoint & { ride: Ride; feet: number };
const ease = (now: number, to: number, rate: number, dt: number) =>
  now + (to - now) * (1 - Math.exp(-rate * dt));
const limit = 163;
function hoverFloor(x: number, z: number, floor: number) {
  return Math.max(floor + 0.92, lakeDistance(x, z) < 0.7 ? 1 : -2.45);
}
// A3's sliding doors are separate from the static obstacle mesh. Leave
// room for the front wheel (0.69 + 0.338 m) and the projecting door frame.
const bikeStop = foyer.door + 1.14;

// Version 1 also saved visits to the open strip beside the old A3
// balustrade. Keep the same side and tread station when the paired stone
// return now occupies that strip. Normal collision checks still apply.
function besideReturn(p: SavedPosition) {
  const { head, tip, inner, width, height } = stairReturn;
  const radius = p.ride === "fly" ? 0.48 : p.ride === "bike" ? 0.46 : 0.34;
  const outer = inner + width + radius;
  const oldEdge = 10.39 + 1.24 / 2 + radius;
  if (
    Math.abs(p.x) < oldEdge ||
    Math.abs(p.x) >= outer ||
    p.z <= head - radius ||
    p.z >= tip + radius
  )
    return p;
  if (p.ride === "fly" && (p.feet > height || p.feet < support(p.x, p.z) - 0.08)) return p;
  const x = Math.sign(p.x) * (outer + 0.01);
  return { ...p, x, feet: Math.max(p.feet, support(x, p.z)) };
}

// V1 stored absolute flight heights on ten equal terraces. Check the
// former chord at the save, so a new riser can lift a low flight without
// accepting positions below the old earth or inside the former divider.
function previousSeating(q: number) {
  if (q < upper) return q < upper - frontSteps.apron ? 0 : 0.017;
  if (q >= lower) return -rise + (q <= lower + frontSteps.apron ? 0.017 : 0);
  return 0.026 - (rise * Math.floor((q - upper) / ((lower - upper) / 10))) / 10;
}
function besideSeating(p: SavedPosition) {
  const r = Math.abs(p.x);
  const { half, bay } = frontSteps;
  if (r < half || r > stairEdge || p.z < upper - 3 || p.z > lower + arc(stairEdge) + 3) return p;
  const u = (r - half) / bay,
    i = Math.floor(u);
  const left = half + i * bay;
  const q = p.z - arc(left) - (u - i) * (arc(left + bay) - arc(left));
  const old = previousSeating(q);
  if (p.feet < old - 0.08 || (p.ride !== "fly" && p.feet > old + 0.08)) return p;
  const radius = p.ride === "fly" ? 0.48 : p.ride === "bike" ? 0.46 : 0.34;
  let z = p.z;
  for (const wall of stairDividers) {
    if (Math.abs(wall.x - p.x) >= wall.width / 2 + radius || p.feet > wall.height) continue;
    // The shifted head post can cover part of the old upper walk.
    const clearance = wall.end + radius;
    if (p.z > upper + arc(wall.x) - clearance && p.z < lower + arc(wall.x) + clearance) return p;
    if (p.z > wall.head - clearance && p.z < wall.foot + clearance)
      z = wall.head - clearance - 0.01;
  }
  return { ...p, z, feet: Math.max(p.feet, support(p.x, z)) };
}

// The original stage used a wide centre aisle across the channel.
// Keep valid saves where they are. When an old surface has gone, use
// the nearest part of the same landing and check the new footing again.
function besideIsland(p: SavedPosition) {
  const { x, z } = inverse(island, p),
    r = Math.hypot(x, z);
  // A flight can start on the former centre ramp or end within
  // the 8 cm ground tolerance beside the new brick approach.
  if (p.ride === "fly" && r > 26 && r < 33) {
    const centre = r < 29 && z < -22.22 && Math.abs(x) < 5;
    const { start, approach, half, shoulder } = islandAccess;
    const side =
      x < start && x > start - approach && Math.abs(z - islandAccess.z) < half + shoulder;
    if (centre || side) {
      const floor = support(p.x, p.z);
      const ramp = 0.19 + 0.31 * (Math.max(0, -z - 22.64) + Math.max(0, Math.abs(x) - 3.48));
      if (p.feet >= (centre ? ramp - 0.08 : floor - 0.16) && p.feet < floor - 0.08)
        return { ...p, feet: floor + 0.1 };
    }
  }
  if (r > 26) return p;
  const radius = p.ride === "bike" ? 0.46 : 0.34;
  if (p.ride === "fly") {
    // Recover a flight inside the forward fan at the nearer edge of
    // its steelwork, keeping the original side and clearing the deck.
    const dz = z - islandSpring.z;
    if (
      p.feet > -0.13 &&
      p.feet <= 5.09 &&
      Math.abs(Math.abs(x) - islandSpring.x) < 2.4 &&
      Math.abs(dz) < 3
    ) {
      return {
        ...p,
        ...local(island, x, islandSpring.z + (dz < 0 ? -3 : 3)),
        feet: Math.max(p.feet, 0.23),
      };
    }
    // Leave a low flight above the rail or the changed bank, or just
    // beyond the widened foot of the canopy. Never cross the roof.
    if (p.feet < -1.15 || p.feet > 5) return p;
    if (Math.abs(Math.abs(x) - 12) < 1.44 && Math.abs(z) >= 2.18 && Math.abs(z) <= 2.68) {
      return { ...p, ...local(island, x, Math.sign(z) * 2.72), feet: Math.max(p.feet, 1.33) };
    }
    if (p.feet <= 1.27 && (shoreDistance(p.x, p.z) > 0.5 || p.feet > -0.13)) {
      const feet = Math.max(1.33, support(p.x, p.z) + 0.1);
      return { ...p, feet };
    }
    return p;
  }
  if (p.feet === 0.23) {
    if (z > -22.22 && z < -10.66 && Math.abs(x) <= 3.26 - 0.085 - radius) {
      return { ...p, ...local(island, x, z < -14.4 ? -18.45 : -10.5) };
    }
    // The rear service landing was wider. The deck beside the springs
    // now has two extra end posts at the entrance to the footbridge.
    if (z > 11 && z < 14.1 && Math.abs(x) < 2.99) {
      return { ...p, ...local(island, clamp(x, -1, 1), Math.max(z, islandPier.start + 1)) };
    }
    if (r < 11.3 && Math.abs(x) > 9.6 && z < -1.7)
      return { ...p, ...local(island, x * 0.84, z * 0.84) };
  }
  // A narrow strip of formerly dry soil now sits under the retaining
  // walk. At either end of its arc, keep the player on the nearer bank.
  const { inner, outer, angle } = islandPromenade;
  if (
    r > 13 &&
    r < outer &&
    z < 0 &&
    Math.abs(x) > 3.3 &&
    p.feet >= -0.84 &&
    p.feet <= 0.23 &&
    shoreDistance(p.x, p.z) > 0.78
  ) {
    const a = clamp(Math.atan2(x, -z), -angle + 0.04, angle - 0.04),
      radius = (inner + outer) / 2;
    return { ...p, ...local(island, radius * Math.sin(a), -radius * Math.cos(a)) };
  }
  if (
    x > islandAccess.start - 0.6 &&
    x < -13 &&
    shoreDistance(p.x, p.z) > 0.78 &&
    Math.abs(z - islandAccess.z) < islandAccess.half + 0.6
  )
    return { ...p, ...local(island, x, islandAccess.z) };
  return p;
}

// An older save in the eastern lot can coincide with a newly parked car
// or a tree. Search within one car length of the old position and
// leave room to set off on a bike. Never move an already valid position.
function besideParking(p: SavedPosition, nav: Navigation) {
  const floor = support(p.x, p.z);
  if (p.feet < floor - 0.08 || (p.ride !== "fly" && p.feet > floor + 0.08)) return p;
  const onIsland = parking.some(({ path, width }) =>
    path.some((q) => distance(q, p) <= width / 2 + 0.58),
  );
  if (!onIsland) return p;
  const spot = nearby(
    p,
    4,
    0.25,
    (x, z) => nav.walk(x, z, 0.66) && (p.ride !== "fly" || nav.air(x, z, p.feet)),
  );
  return spot ? { ...p, ...spot } : p;
}

export class Explorer {
  x = start.x;
  z = start.z;
  yaw = start.yaw;
  pitch = start.pitch;
  feet = support(this.x, this.z);
  ride: Ride = "walk";
  thirdPerson = false;
  private riseTo = 0;
  private jumping = false;
  private vy = 0;
  private vx = 0;
  private vz = 0;
  private head = 1.69;
  private footLag = 0;
  private stride = 0;
  private bob = 0;
  private accumulator = 0;
  private open = false;
  private aperture = 0;
  public landing = false;
  public moved = 0;
  public blocked = false;
  public onNotice: (message: string) => void = () => {};
  constructor(
    public nav: Navigation,
    public steady = false,
  ) {}
  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
  get kmh() {
    return Math.round(this.speed * 3.6);
  }
  get forwardSpeed() {
    return -this.vx * Math.sin(this.yaw) - this.vz * Math.cos(this.yaw);
  }
  get lateralSpeed() {
    return this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
  }
  // Continue simulation through the landing, door travel and last fraction
  // of camera settling even after the input that started them is released.
  get moving() {
    return (
      this.jumping ||
      this.landing ||
      this.speed > 0 ||
      this.aperture !== Number(this.open) ||
      Math.abs(this.bob) > 0.0001 ||
      Math.abs(this.footLag) > 0.0001 ||
      Math.abs(this.head - (this.ride === "bike" ? 1.51 : 1.69)) > 0.0001 ||
      (this.ride === "fly" &&
        (Math.abs(this.vy) > 0.001 || Math.abs(this.feet - this.riseTo) > 0.001))
    );
  }
  get eye() {
    return {
      x: this.x,
      z: this.z,
      y: this.feet + this.head + this.bob + this.footLag,
      yaw: this.yaw,
      pitch: this.pitch,
      door: this.door,
    };
  }
  get door() {
    return this.aperture * this.aperture * (3 - 2 * this.aperture);
  }
  get atDoor() {
    return (
      !this.open &&
      this.ride !== "fly" &&
      Math.abs(this.x) < 3.45 &&
      this.z > foyer.door &&
      this.z < foyer.door + 4.9
    );
  }
  enter() {
    if (!this.atDoor) return;
    if (this.ride === "bike") return this.onNotice("请先下车，再步行进入门厅");
    this.open = true;
    if (this.steady) this.aperture = 1;
  }
  get height() {
    return this.feet - support(this.x, this.z);
  }
  get canShoot() {
    return this.ride !== "fly" && !this.jumping;
  }
  snapshot(): SavedPosition {
    return {
      x: this.x,
      z: this.z,
      feet: this.ride === "fly" ? this.feet : support(this.x, this.z),
      yaw: this.yaw,
      pitch: this.pitch,
      ride: this.ride,
    };
  }
  restore(p: SavedPosition) {
    if (
      ![p.x, p.z, p.feet, p.yaw, p.pitch].every(Number.isFinite) ||
      Math.abs(p.pitch) > 1.5 ||
      Math.abs(p.yaw) > 1e4
    )
      return false;
    if (!["walk", "bike", "fly"].includes(p.ride)) return false;
    p = besideReturn(p);
    // Older links could put pedestrians behind the A3 reception screen.
    // Only recover points that previously cleared both the glass and the
    // rear wall. Keep the same lateral position and viewing direction.
    if (p.ride === "walk" && behindReception(p.x, p.z)) {
      const line = receptionLine(p.x);
      const clearance = 0.41 * Math.hypot(1, foyer.setback / foyer.wall);
      if (
        p.z < foyer.lobby - foyer.setback + 0.34 ||
        p.z > line - clearance ||
        Math.abs(p.feet - support(p.x, p.z)) > 0.08
      )
        return false;
      p = { ...p, z: line + 0.52 };
    }
    if (
      p.ride === "bike" &&
      (insideHall(p) || (Math.abs(p.x) < foyer.halfDoor && Math.abs(p.z - foyer.door) < 0.58))
    )
      return false;
    const available = (q: SavedPosition) =>
      q.ride === "fly"
        ? q.feet <= limit && this.nav.air(q.x, q.z, q.feet)
        : this.nav.walk(q.x, q.z, q.ride === "bike" ? 0.46 : 0.34);
    if (!available(p)) {
      p = besideSeating(p);
      p = besideParking(besideIsland(p), this.nav);
      if (!available(p)) return false;
    }
    // Move older parked bikes to the new stop without rejecting the save.
    if (p.ride === "bike" && Math.abs(p.x) < 2 && p.z > foyer.door && p.z < bikeStop) {
      p = this.nav.walk(p.x, bikeStop, 0.46) ? { ...p, z: bikeStop } : { ...p, ride: "walk" };
    }
    this.travel(p);
    this.ride = p.ride;
    if (this.ride === "fly") {
      this.feet = p.feet;
      // The first frame has zero elapsed time. Request another one for
      // an interrupted landing even when there is no water or user input.
      this.riseTo = Math.max(p.feet, hoverFloor(p.x, p.z, support(p.x, p.z)));
    }
    return true;
  }
  travel(p: Viewpoint) {
    this.x = p.x;
    this.z = p.z;
    this.yaw = p.yaw;
    this.pitch = p.pitch;
    this.feet = support(p.x, p.z);
    this.head = 1.69;
    this.ride = "walk";
    this.landing = false;
    this.jumping = false;
    // Restoring on the sill must never strand the player between the leaves.
    this.open =
      insideHall(p) || (Math.abs(p.x) < foyer.halfDoor && Math.abs(p.z - foyer.door) < 0.47);
    this.aperture = Number(this.open);
    this.bob = 0;
    this.footLag = 0;
    this.vy = 0;
    this.stop();
  }
  stop() {
    this.vx = this.vz = this.accumulator = 0;
    this.blocked = false;
  }
  look(horizontal: number, vertical: number) {
    this.yaw = (this.yaw + horizontal) % (2 * Math.PI);
    this.pitch = clamp(this.pitch + vertical, -1.46, 1.46);
  }
  cycle() {
    if (this.ride === "fly") return this.onNotice("先降落到路面，再骑行");
    if (this.jumping) return;
    if (
      this.ride === "walk" &&
      (insideHall(this) ||
        (Math.abs(this.x) < 2 && this.z < bikeStop && this.z > foyer.door - 0.64))
    )
      return this.onNotice("请在门厅外骑行");
    if (this.ride === "walk" && !this.nav.walk(this.x, this.z, 0.46))
      return this.onNotice("请先到开阔处骑行");
    this.ride = this.ride === "bike" ? "walk" : "bike";
    this.onNotice(this.ride === "bike" ? "骑行中 · 再按一次下车" : "已下车");
  }
  flight() {
    if (this.ride !== "fly") {
      if (!this.nav.flightColumn(this.x, this.z, this.feet, 24))
        return this.onNotice("上方有遮挡，请到开阔处起飞");
      this.ride = "fly";
      this.riseTo = Math.min(limit, this.feet + 22);
      this.jumping = false;
      this.vy = 0;
      this.landing = false;
      this.onNotice("起飞 · 可随时调整高度");
      return;
    }
    if (!this.landing && !this.nav.landing(this.x, this.z, this.feet))
      return this.onNotice("下方没有落脚点，请移到空地或桥面");
    this.landing = !this.landing;
    this.riseTo = this.feet;
    if (this.landing) this.onNotice("正在降落");
    else this.onNotice("继续飞行");
  }
  jump() {
    if (this.ride === "walk" && !this.jumping) {
      this.jumping = true;
      this.vy = 4.71;
    }
  }
  update(input: Intent, elapsed: number) {
    this.accumulator += clamp(elapsed, 0, 0.16);
    while (this.accumulator >= 1 / 90) {
      this.step(input, 1 / 90);
      this.accumulator -= 1 / 90;
    }
  }
  private step(input: Intent, dt: number) {
    const fly = this.ride === "fly",
      bike = this.ride === "bike";
    if (
      this.open &&
      (fly || this.z > foyer.door + 6.4 || (Math.abs(this.x) > foyer.wall && !insideHall(this)))
    )
      this.open = false;
    if (this.aperture !== Number(this.open)) {
      const target = Number(this.open);
      this.aperture = this.steady
        ? target
        : this.aperture + clamp(target - this.aperture, -dt * 1.05, dt * 1.29);
    }
    this.look(input.turn * dt * 1.78, input.tilt * dt * 1.18);
    const speed = fly
      ? input.boost
        ? 43
        : 22
      : bike
        ? input.boost
          ? 17
          : 10.2
        : input.boost
          ? 7.82
          : 4.33;
    const norm = speed / Math.max(1, Math.hypot(input.forward, input.strafe));
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    const forward = input.forward * norm,
      side = input.strafe * norm;
    const damp = fly ? 5.1 : bike ? 6.3 : 16;
    this.vx = ease(this.vx, c * side - s * forward, damp, dt);
    this.vz = ease(this.vz, -s * side - c * forward, damp, dt);
    if (this.speed < 0.002) this.vx = this.vz = 0;
    const dx = this.vx * dt,
      dz = this.vz * dt;
    const allowed = (x: number, z: number) => {
      if (fly)
        return (
          this.nav.air(x, z, this.feet) && (!this.landing || this.nav.landing(x, z, this.feet))
        );
      if (bike && Math.abs(x) < 2 && z > foyer.door && z < bikeStop) return false;
      if (
        Math.abs(z - foyer.door) < (bike ? 0.58 : 0.47) &&
        Math.abs(x) < foyer.halfDoor &&
        (bike || Math.abs(x) + 0.34 > foyer.halfDoor * this.door)
      )
        return false;
      return (
        this.nav.walk(x, z, bike ? 0.46 : 0.34) &&
        Math.abs(support(x, z) - support(this.x, this.z)) < 0.56
      );
    };
    const before = { x: this.x, z: this.z };
    if (dx || dz) {
      if (allowed(this.x + dx, this.z + dz)) {
        this.x += dx;
        this.z += dz;
      } else {
        // When pressing almost squarely into a wall, suppress tiny tangential
        // motion. Otherwise holding the key while stopped changes the return path.
        const slide = 0.055 * dt * Math.hypot(forward, side);
        if (Math.abs(dx) > slide && allowed(this.x + dx, this.z)) this.x += dx;
        else this.vx = 0;
        if (Math.abs(dz) > slide && allowed(this.x, this.z + dz)) this.z += dz;
        else this.vz = 0;
      }
    }
    const travel = distance(this, before);
    this.moved += travel;
    this.blocked = !!(input.forward || input.strafe) && travel < 0.00005;
    const floor = support(this.x, this.z);
    if (fly) {
      if (input.lift) {
        this.landing = false;
        this.riseTo = clamp(this.feet + input.lift * 32, floor + 1.28, limit);
      }
      const min = this.landing ? floor : hoverFloor(this.x, this.z, floor);
      // A cancelled or restored descent can request a hover below clearance.
      // Once stationary, settle at the reachable height instead of pushing down forever.
      if (!this.landing && !this.speed && this.riseTo < min) this.riseTo = min;
      const target = this.landing ? floor : this.riseTo;
      const climb = clamp((target - this.feet) * 2.85, -15, 17);
      this.vy = ease(this.vy, climb, 7, dt);
      const feet = clamp(this.feet + this.vy * dt, min, limit);
      if (this.nav.flightColumn(this.x, this.z, feet)) this.feet = feet;
      else {
        this.vy = 0;
        if (!this.landing) this.riseTo = this.feet;
      }
      if (input.lift) this.riseTo = this.feet;
      if (this.landing && this.feet - floor < 0.07) {
        this.feet = floor;
        this.ride = "walk";
        this.vy = 0;
        this.landing = false;
        this.onNotice("已降落 · 步行");
      }
    } else if (this.jumping) {
      this.vy -= 12.3 * dt;
      this.feet += this.vy * dt;
      if (this.feet <= floor) {
        this.feet = floor;
        this.vy = 0;
        this.jumping = false;
      }
    } else {
      // Feet follow individual treads. The eye absorbs the change over
      // several frames, including cycles crossing the bleachers at speed.
      this.footLag = clamp(this.footLag + this.feet - floor, -0.43, 0.43);
      this.feet = floor;
    }
    // A bicycle starts climbing when the front tyre reaches the riser.
    // Sample ahead by the eye spring's delay (~57 ms at 90 Hz). Ignore
    // drops past railings, and use the same eye for mirrors and postcards.
    const lead = bike ? dt / Math.expm1(16 * dt) : 0;
    const ahead = bike ? support(this.x + this.vx * lead, this.z + this.vz * lead) - floor : 0;
    const lift = Math.abs(ahead) > 0.72 ? 0 : clamp(ahead, -0.4, 0.4);
    this.footLag = ease(this.footLag, lift, fly || this.jumping ? 21 : bike ? 16 : 12, dt);
    this.stride += travel * 3.92;
    const bob =
      !this.steady && !fly && !bike && !this.jumping
        ? Math.sin(this.stride) * 0.028 * Math.min(this.speed / 3, 1)
        : 0;
    this.bob = ease(this.bob, bob, 27, dt);
    this.head = ease(this.head, bike ? 1.51 : 1.69, 8, dt);
  }
}
export function nearestFooting(nav: Navigation, p: Point) {
  if (nav.walk(p.x, p.z)) return p;
  if (behindReception(p.x, p.z)) {
    const z = receptionLine(p.x) + 0.52;
    if (nav.walk(p.x, z)) return { x: p.x, z };
  }
  return nearby(p, 45, 0.75, nav.walk);
}
function nearby(p: Point, limit: number, step: number, valid: (x: number, z: number) => boolean) {
  // Sample at one point per metre around each ring for map arrivals.
  // Use the same proportions on the smaller parking search.
  for (let r = step; r <= limit; r += step) {
    const n = Math.ceil(2 * Math.PI * r * (0.75 / step));
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n,
        x = p.x + r * Math.cos(t),
        z = p.z + r * Math.sin(t);
      if (valid(x, z)) return { x, z };
    }
  }
  return undefined;
}
