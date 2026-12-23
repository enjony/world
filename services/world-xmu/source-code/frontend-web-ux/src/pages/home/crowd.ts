import type { Fleet } from "./transit-fleet";
import { angleDiff, clamp, groundLevel, type Game, type Point } from "./game";
import { terrainHeight, tunnelFloor, tunnelZ } from "./relief";
import { contactTime, personalRadius as radius, type Body } from "./crowd-contact";
import { besidePromenade, onWalk, routes, type Walk } from "./walking-routes";

export function floorAt(tunnel: boolean, x: number, z: number, game?: Game) {
  if (tunnel) return tunnelFloor + 0.015;
  const ground = game?.kerbHeight?.(x, z) ?? groundLevel(x, z);
  // The graded terrain tiles sit 34 mm below their survey samples.
  return ground === terrainHeight(x, z) ? ground - 0.032 : ground;
}

// Stable, independent traits. A camera move must never re-roll an outfit,
// change walking speed, or decide which two people meet at an entrance.
function fraction(n: number) {
  const f = Math.sin(n * 47.566 + 1.46) * 5128.37;
  return f - Math.floor(f);
}

export class Walker {
  x = 0;
  z = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  distance = 0;
  pace = 0;
  look = 0;
  flinch = 0;
  side = 0;
  alert = 0;
  cooldown = 0;
  avoiding = 0;
  pause = 0;
  direction = 1;
  blocked = 0;
  progress = 0;
  readonly scale: number;
  readonly cruise: number;
  readonly stride: number;
  readonly tunnel: boolean;
  readonly neighbours: Walker[] = [];
  readonly target = { x: 0, z: 0, fx: 0, fz: 0 };

  constructor(
    readonly route: Walk,
    readonly id: number,
    index: number,
  ) {
    this.tunnel = route.place === "tunnel";
    this.scale = 0.917 + 0.147 * fraction(id);
    const beach = route.place === "sand";
    this.cruise = (beach ? 0.88 : 1.08) + fraction(id + 760) * 0.51;
    this.stride = this.scale * (1.18 + 0.26 * fraction(id + 351));
    this.distance = fraction(id + 31) * this.stride;
    this.progress = (2 * route.half * (index + 0.13 + fraction(id + 710) * 0.63)) / route.count;
    onWalk(route, this.progress, this);
    onWalk(route, this.progress + 0.07, this.target);
    this.yaw = Math.atan2(this.target.x - this.x, this.z - this.target.z);
    this.vx = Math.sin(this.yaw) * this.cruise;
    this.vz = -Math.cos(this.yaw) * this.cruise;
    this.pace = this.cruise;
  }
}

function body(): Body {
  return { x: 0, z: 0, dx: 0, dz: -1, reach: 0, width: 0, speed: 0, tunnel: false };
}

function setBody(
  b: Body,
  p: Point & { yaw: number },
  reach: number,
  width: number,
  speed: number,
  tunnel = false,
) {
  b.x = p.x;
  b.z = p.z;
  b.dx = Math.sin(p.yaw);
  b.dz = -Math.cos(p.yaw);
  b.reach = reach;
  b.width = width;
  b.speed = speed;
  b.tunnel = tunnel;
}

// React before contact. Keep to the same side throughout a pass, even
// when the player stops or turns after the other person starts yielding.
function yieldTo(p: Walker, b: Body, dt: number) {
  if (b.tunnel !== p.tunnel) return;
  const x = p.x - b.x,
    z = p.z - b.z;
  const ahead = x * b.dx + z * b.dz,
    side = z * b.dx - x * b.dz;
  const gap = Math.abs(ahead) - b.reach,
    width = b.width + radius;
  if (Math.abs(side) > width + 1.45 || gap > 2.6 + Math.abs(b.speed) * 0.68) return;
  const close = Math.hypot(Math.max(0, gap), side);
  const along = b.speed - p.vx * b.dx - p.vz * b.dz;
  const time = clamp(ahead / (along || 0.001), 0, 0.68);
  const offset = side + (p.vz * b.dx - p.vx * b.dz) * time;
  const threat =
    Math.abs(ahead - along * time) < b.reach + width + 0.34 && Math.abs(offset) < width + 0.32;
  if (Math.abs(b.speed) > 0.25 && (threat || close < width + 1.4)) {
    const head = clamp(angleDiff(Math.atan2(-x, z), p.yaw), -1, 1);
    p.look += (head - p.look) * Math.min(1, dt * 9);
    p.alert = Math.max(p.alert, threat ? 0.65 : 0.26);
  }
  if (threat && b.speed) {
    if (!p.avoiding) p.side = Math.abs(side) > 0.05 ? Math.sign(side) : p.id % 2 ? 1 : -1;
    p.avoiding = 0.42;
  }
  const crossing = p.avoiding > 0 && b.speed && gap < Math.abs(b.speed) * 0.72 + width;
  if (threat || crossing || close < width + 0.38) {
    const s = crossing ? p.side : Math.sign(side) || (p.id % 2 ? 1 : -1);
    // A fast bicycle needs a quick side step. A parked car just needs
    // a wide berth. Move away from the nearest end if already behind it.
    const push = Math.max(0.12, width + 0.49 - Math.abs(side));
    const scale = crossing
      ? clamp((width + 0.36 - s * side) * 5.8, 0, Math.abs(b.speed) > 7 ? 3.3 : 2.15)
      : clamp(push * 1.94, 0.5, 1.86);
    if (crossing) {
      const reverse = Math.min(0, s * (p.target.z * b.dx - p.target.x * b.dz));
      p.target.x += s * b.dz * reverse;
      p.target.z -= s * b.dx * reverse;
    }
    p.target.x -= s * b.dz * scale;
    p.target.z += s * b.dx * scale;
    if (close < width + 0.32) {
      const front = ahead - clamp(ahead, -b.reach, b.reach);
      const nx = front * b.dx - side * b.dz,
        nz = front * b.dz + side * b.dx;
      const force = clamp((width + 0.32 - close) * 8, 0, 3) / (close || 1);
      p.target.x += nx * force;
      p.target.z += nz * force;
    }
  }
}

function separate(p: Walker, q: Walker) {
  const x = p.x - q.x,
    z = p.z - q.z;
  const u = p.vx - q.vx,
    v = p.vz - q.vz;
  const t = clamp(-(x * u + z * v) / (u * u + v * v + 0.001), 0, 0.64);
  const a = x + t * u,
    b = z + t * v;
  if (a * a + b * b > 0.89 * 0.89) return;
  const d = Math.hypot(x, z) || 0.001;
  // Each person takes part of the correction. Prefer the same passing
  // convention on a head-on approach instead of mirroring every turn.
  const normal = Math.hypot(a, b);
  const gain = (0.89 - normal) / (normal + 0.06);
  const force = (Math.max(0, 0.83 - d) * 4) / d;
  const steer = normal < 0.28 ? (0.28 - normal) * 1.7 : 0;
  p.target.x += a * gain + x * force - v * steer;
  p.target.z += b * gain + z * force + u * steer;
}

function clampOut(p: Point, x: number, z: number, r: number) {
  const dx = p.x - x,
    dz = p.z - z;
  const d = dx * dx + dz * dz;
  if (d >= r * r) return;
  const k = r / Math.sqrt(d || 1);
  p.x = x + (d ? dx * k : r);
  p.z = z + dz * k;
}

function clearBody(p: Walker, b: Body) {
  if (p.tunnel !== b.tunnel) return;
  const x = p.target.x - b.x,
    z = p.target.z - b.z;
  if (Math.abs(x) > 4 || Math.abs(z) > 4) return;
  const l = clamp(x * b.dx + z * b.dz, -b.reach, b.reach);
  clampOut(p.target, b.x + b.dx * l, b.z + b.dz * l, b.width + radius + 0.003);
}

function safe(p: Walker, x: number, z: number, g?: Game) {
  if (p.tunnel) return Math.abs(z - tunnelZ(x)) < 3.1 && x > -197.9 && x < 804.9;
  // The road grid is shared with the driver. Query at ankle height so
  // car-only restrictions do not appear when a driver presses E.
  if (p.route.place === "sand" && besidePromenade(x, z, radius)) return false;
  return !g || (!g.solid(x, z, radius, 0.001) && !g.footbridge?.obstructs(x, z, radius));
}

export class Crowd {
  readonly people: Walker[] = [];
  private readonly actor = body();
  private readonly parked = body();
  private readonly coach = body();
  fleet?: Fleet;
  get buses() {
    return this.fleet?.buses;
  }
  private nextIndex = 0;
  private readonly cells = new Map<number, Walker[]>();
  private readonly free: Walker[][] = [];
  private readonly focus: Walker[] = [];
  private elapsed = 0;
  contacts = 0;

  constructor(lines = routes) {
    for (const lane of lines)
      for (let i = 0; i < lane.count; i++)
        this.people.push(new Walker(lane, this.people.length, i));
    this.index();
    // Resolve crossed routes once before the first frame. Subsequent
    // separation is part of the simulation, independent of camera/LOD.
    for (const p of this.people)
      for (const q of p.neighbours) if (q.id < p.id) clampOut(p, q.x, q.z, 0.62);
  }

  // Rebuild short lists at 8 Hz. People cannot close the extra three
  // metres of search margin between queries. No per-frame all-pairs loop.
  private index() {
    for (const cell of this.cells.values()) {
      cell.length = 0;
      this.free.push(cell);
    }
    this.cells.clear();
    for (const p of this.people) {
      p.neighbours.length = 0;
      const key = Math.floor(p.x / 4) * 8192 + Math.floor(p.z / 4);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const group = this.cells.get(key + 8192 * i + j);
          if (!group) continue;
          for (const q of group)
            if (p.tunnel === q.tunnel && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 16) {
              p.neighbours.push(q);
              q.neighbours.push(p);
            }
        }
      let cell = this.cells.get(key);
      if (!cell) this.cells.set(key, (cell = this.free.pop() ?? []));
      cell.push(p);
    }
  }
  step(dt: number, game?: Game) {
    if (dt <= 0) return;
    this.elapsed += dt;
    if (this.elapsed >= this.nextIndex) {
      this.index();
      this.nextIndex = this.elapsed + 0.125;
    }
    this.focus.length = 0;
    // Street routes have no indoor storey. A pedestrian below the gallery
    // must not push a diner through the rail at the same map coordinates.
    const live =
      game &&
      game.passengerY === undefined &&
      !game.flying &&
      !game.boating &&
      !game.onBridge &&
      !game.onRoof &&
      !game.footSupport?.floor;
    const { actor, parked } = this;
    if (live)
      setBody(
        actor,
        game.subject,
        game.driving ? 1.22 : game.biking ? 0.76 : 0,
        game.driving ? 1.06 : game.biking ? 0.38 : 0.34,
        game.speed,
        game.underground,
      );
    if (game && !game.driving) setBody(parked, game.car, 1.22, 1.06, 0);
    for (const p of this.people) {
      const { target, route } = p;
      const x = p.x,
        z = p.z;
      const near =
        live &&
        p.tunnel === actor.tunnel &&
        Math.abs(x - actor.x) < 32 &&
        Math.abs(z - actor.z) < 32;
      const car =
        game &&
        !game.driving &&
        !p.tunnel &&
        Math.abs(x - parked.x) < 6 &&
        Math.abs(z - parked.z) < 6;
      if (near) this.focus.push(p);
      p.flinch = Math.max(0, p.flinch - dt * 1.3);
      p.cooldown = Math.max(0, p.cooldown - dt);
      p.avoiding = Math.max(0, p.avoiding - dt);
      p.alert = Math.max(0, p.alert - dt * 1.7);
      p.look *= 1 - dt * 3;
      const corner = (p.progress % route.half) - route.span;
      const speed = corner > -0.48 ? Math.min(p.cruise, 0.38 + route.radius * 1.21) : p.cruise;
      // Pause to take in the view, with a personal clock and a soft
      // restart. Walking phase only advances by actual metres travelled.
      p.pause = Math.max(0, p.pause - dt);
      if (
        route.place === "sand" &&
        p.id % 3 === 1 &&
        !p.pause &&
        (this.elapsed + p.id * 5.8) % 21 < dt
      )
        p.pause = 2 + p.scale;
      onWalk(route, p.progress, target);
      const fx = target.fx * p.direction,
        fz = target.fz * p.direction;
      const u = x - target.x,
        v = z - target.z;
      const lead = u * fx + v * fz;
      const aim = p.pause ? 0 : speed;
      target.x = fx * aim - clamp(u * 2.9, -1.1, 1.1);
      target.z = fz * aim - clamp(v * 2.9, -1.1, 1.1);
      for (const q of p.neighbours) separate(p, q);
      if (this.fleet && !p.tunnel && route.place !== "sand") {
        for (const bus of this.fleet.nearby(x, z, 18)) {
          const { pose } = bus;
          if (
            bus.away ||
            Math.abs(x - pose.x) > 18 ||
            Math.abs(z - pose.z) > 18 ||
            Math.abs(terrainHeight(x, z) - pose.y) > 2.1
          )
            continue;
          const b = this.coach;
          b.x = pose.x;
          b.z = pose.z;
          b.dx = pose.dx;
          b.dz = pose.dz;
          b.reach = pose.half - 0.38;
          b.width = pose.width + 0.16;
          b.speed = bus.speed;
          yieldTo(p, b, dt);
        }
      }
      if (near) yieldTo(p, actor, dt);
      if (car) yieldTo(p, parked, dt);
      const response = Math.min(1, dt * (p.alert > 0 ? 12 : 8));
      p.vx += (target.x - p.vx) * response;
      p.vz += (target.z - p.vz) * response;
      const step = dt * Math.min(1, 3.2 / (Math.hypot(p.vx, p.vz) || 1));
      target.x = x + p.vx * step;
      target.z = z + p.vz * step;
      for (const q of p.neighbours) clampOut(target, q.x, q.z, 2 * radius + 0.003);
      if (near) clearBody(p, actor);
      if (car) clearBody(p, parked);
      if (safe(p, target.x, target.z, game)) {
        p.x = target.x;
        p.z = target.z;
        p.blocked = 0;
      } else {
        if (safe(p, target.x, z, game)) p.x = target.x;
        else if (safe(p, x, target.z, game)) p.z = target.z;
        // A newly streamed wall can cut across a path. After an
        // unsuccessful slide, walk back instead of marching in place.
        p.blocked += dt;
        if (p.blocked > 0.5) {
          p.direction = -p.direction;
          p.blocked = 0;
        }
      }
      const dx = p.x - x,
        dz = p.z - z;
      const moved = Math.hypot(dx, dz);
      const rate = Math.min(3.2, moved / dt);
      p.pace += (rate - p.pace) * Math.min(1, dt * 12);
      if (rate > 0.1) {
        p.yaw += clamp(angleDiff(Math.atan2(dx, -dz), p.yaw), -dt * 5, dt * 5);
        p.distance += moved;
      }
      if (!p.pause)
        p.progress += p.direction * clamp(fx * dx + fz * dz + lead * dt * 4, 0, dt * speed * 1.25);
      if (p.progress < 0) p.progress += 2 * route.half;
    }
  }

  // Clip the accepted movement to the first person in its swept path.
  // Turning, wall sliding and portal constraints have already run.
  contact(game: Game, oldX: number, oldZ: number) {
    if (!this.focus.length) return;
    const a = game.subject,
      mx = a.x - oldX,
      mz = a.z - oldZ;
    if (!mx && !mz) return;
    const b = this.actor;
    b.dx = Math.sin(a.yaw);
    b.dz = -Math.cos(a.yaw);
    let t = 1,
      touched: Walker | undefined;
    for (const p of this.focus) {
      const time = contactTime(b, p, mx, mz);
      if (time < t) {
        t = time;
        touched = p;
      }
    }
    if (!touched) return;
    const p = touched;
    const fraction = Math.max(0, t - 0.002 / (Math.hypot(mx, mz) || 1));
    a.x = oldX + mx * fraction;
    a.z = oldZ + mz * fraction;
    const x = p.x - a.x,
      z = p.z - a.z;
    // Someone pinned between a pedestrian and a stationary car needs
    // room to pass. Keep only the unused tangential part of a footstep.
    // Never slide a vehicle, or move through the parked car or a neighbour.
    const onFoot = !game.driving && !game.biking;
    if (onFoot) {
      const slip = ((mz * x - mx * z) / (x * x + z * z || 1)) * (1 - fraction);
      const px = a.x - z * slip,
        pz = a.z + x * slip;
      if (
        slip &&
        game.clearFootstep(px, pz) &&
        !this.focus.some(
          (q) => q !== p && (px - q.x) ** 2 + (pz - q.z) ** 2 < (b.width + radius) ** 2,
        )
      ) {
        a.x = px;
        a.z = pz;
      }
    }
    if (p.cooldown) {
      // Continuous contact counts once. Re-arm only after separation.
      p.cooldown = Math.max(p.cooldown, 0.22);
      if (!onFoot) game.speed *= 0.65;
      return;
    }
    const side = Math.sign(z * b.dx - x * b.dz) || (p.id % 2 ? 1 : -1);
    const strength = clamp(Math.abs(game.speed) / 13, 0.2, 1);
    const push = 0.86 + 1.85 * strength;
    p.vx = (x * 0.48 - side * b.dz) * push;
    p.vz = (z * 0.48 + side * b.dx) * push;
    p.cooldown = 0.45;
    p.avoiding = 0.42;
    p.flinch = Math.max(p.flinch, strength);
    p.alert = 1;
    p.side = side;
    p.pause = 0;
    this.contacts++;
    game.speed *= game.driving || game.biking ? 0.18 : 0.47;
  }
}
