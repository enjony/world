import { railClearance, TramRide } from "./tram-ride";
import { dockHeight, mooringBlocked, wasOnOldDock, atDockShelter } from "./training-dock";
import { terrainHeight, inPassage, tunnelZ, slopeAlong } from "./relief";
import {
  elevation,
  edgeDistance,
  furong,
  furongIslands,
  onIsland,
  inside,
  map,
  lakeLevel,
  reservoir,
  spawn,
  underBridge,
  waterHeight,
  type Outline,
} from "./geography";
import { stops, bounds } from "../../../../backend-service/landmarks";
import { fallLimit, flightCeiling, type SaveData } from "../../../../backend-service/save";
export { stops };
export type Point = { x: number; z: number };
export type Obstacle = Point & { w: number; d: number; height: number; outline?: Outline };
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const approach = (a: number, b: number, delta: number) => a + clamp(b - a, -delta, delta);
function groundLevel(x: number, z: number) {
  const deck = dockHeight(x, z);
  return deck === undefined ? terrainHeight(x, z) + elevation(x, z) : lakeLevel + 0.018 + deck;
}

export class Game {
  player = { ...spawn.player };
  car = { ...spawn.car };
  driving = false;
  biking = false;
  boosted = false;
  outfit = 0;
  daylight = 0;
  tram = new TramRide();
  get atStation() {
    return (
      !this.driving && !this.flying && !this.boating && !this.biking && this.tram.near(this.player)
    );
  }
  toggleBike() {
    if (this.driving || this.tram.active) return "请先下车";
    if (this.boating) return "靠岸后可骑摩托";
    if (this.underground) return "请走出步行隧道再骑车";
    if (this.falling) return "请先重新腾云";
    this.biking = !this.biking;
    this.inflation = 0;
    this.launchSpeed = undefined;
    this.speed = this.stride = 0;
    if (!this.flying) this.firstPerson = false;
    this.recenter();
    return this.flying
      ? this.biking
        ? "飞翼已展开"
        : "已切换滑翔伞"
      : this.biking
        ? "骑行中 · 腾云展开飞翼"
        : "已收起摩托";
  }
  private boatY?: number;
  private fallSpeed?: number;
  get boating() {
    return this.boatY !== undefined;
  }
  get falling() {
    return this.fallSpeed !== undefined;
  }
  private flightY?: number;
  private launchTarget = 0;
  private launchSpeed?: number;
  private approachPoint?: Point;
  private inflation = 0;
  // This opening fraction also lets the chase camera follow the canopy after touchdown.
  get canopy() {
    const t = this.inflation;
    return t * t * (3 - 2 * t);
  }
  get groundedLaunch() {
    return this.launchSpeed !== undefined && this.inflation < 1;
  }
  get touchdownClearance() {
    return this.approachPoint
      ? Math.max(0, this.height - groundLevel(this.approachPoint.x, this.approachPoint.z))
      : Infinity;
  }
  private takeoff = { ...spawn.player };
  firstPerson = false;
  roofHeight?: (x: number, z: number) => number;
  get flying() {
    return this.flightY !== undefined;
  }
  speed = 0;
  stride = 0;
  steer = 0;
  wheel = 0;
  view = spawn.player.yaw;
  pitch = 0.025;
  manualView = 0;
  relocations = 0;
  private arrivalView = false;
  visited = new Set<number>();
  obstacles: Obstacle[] = [];
  get subject() {
    return this.driving ? this.car : this.player;
  }
  get underground() {
    return (
      !this.flying && !this.driving && inPassage(this.player.x, this.player.z) && !this.onOverpass
    );
  }
  onOverpass = false;
  get height() {
    if (this.tram.active) return this.tram.height;
    const { x, z } = this.subject;
    if (this.flightY !== undefined) return this.flightY;
    if (this.boatY !== undefined) return this.boatY;
    return this.underground ? 0 : groundLevel(x, z);
  }
  get canEnter() {
    if (this.flying || this.boating || this.underground || this.biking || this.tram.active)
      return false;
    return distance(this.player, this.car) < 4.95;
  }

  landmarkDistance(id: number) {
    if (id !== 1) return distance(this.subject, stops[id]!);
    const { x, z } = this.subject;
    let nearest = edgeDistance(furong, x, z);
    for (const island of furongIslands) nearest = Math.min(nearest, edgeDistance(island, x, z));
    return nearest;
  }
  nearest(unvisited = false) {
    let best = Infinity,
      id = -1;
    stops.forEach((_, i) => {
      if (unvisited && this.visited.has(i)) return;
      const d = this.landmarkDistance(i);
      if (d < best) {
        best = d;
        id = i;
      }
    });
    return id;
  }

  solid(x: number, z: number, r: number, height = 0) {
    return this.collides(x, z, r, height, false);
  }
  private collides(x: number, z: number, r: number, height: number, allowWater: boolean) {
    if (height === 0) {
      if (mooringBlocked(x, z, r) || (this.driving && dockHeight(x, z) !== undefined)) return true;
      if (
        x < bounds.west + r ||
        x > bounds.east - r ||
        z < bounds.north + r ||
        z > bounds.south - r ||
        (!allowWater && !inside(map.land, x, z))
      )
        return true;
    }
    return this.obstacles.some((b) => {
      if (b.height <= height || Math.abs(x - b.x) > b.w / 2 + r || Math.abs(z - b.z) > b.d / 2 + r)
        return false;
      // Only the two lake polygons created by ground() are traversable.
      if (b.outline === reservoir && dockHeight(x, z) !== undefined) return false;
      if (allowWater && b.height === 0.01 && (b.outline === furong || b.outline === reservoir))
        return false;
      if (b.outline && onIsland(b.outline, x, z, r)) return false;
      return !b.outline || inside(b.outline, x, z) || edgeDistance(b.outline, x, z) < r;
    });
  }
  private touchesCar(x: number, z: number) {
    const dx = x - this.car.x,
      dz = z - this.car.z,
      c = Math.cos(this.car.yaw),
      s = Math.sin(this.car.yaw);
    return Math.abs(dx * c + dz * s) < 1.35 && Math.abs(dx * s - dz * c) < 2.55;
  }
  private blocked(x: number, z: number, yaw: number, relocating = false) {
    // The two tunnels cross in plan. Only entering a Furong portal changes levels.
    if (!relocating && this.underground) {
      return x >= -198.4 && x <= 805.4 && Math.abs(z - tunnelZ(x)) > 3.57;
    }
    if (relocating && !this.driving && inPassage(x, z) && Math.abs(x - 187) >= 8)
      return Math.abs(z - tunnelZ(x)) > 3.54;
    if (inPassage(x, z, 1.1) && (x < -195 || x > 802)) {
      if (this.driving || (this.biking && !relocating) || Math.abs(z - tunnelZ(x)) > 3.55)
        return true;
    }
    if (!this.driving) return this.collides(x, z, 0.34, 0, !relocating) || this.touchesCar(x, z);
    // Cover the front, center, and rear with overlapping collision discs.
    for (const offset of [-1.18, 0, 1.18]) {
      if (this.solid(x + Math.sin(yaw) * offset, z - Math.cos(yaw) * offset, 1.05)) return true;
    }
    return false;
  }

  private exitPoint({ x, z }: Point, yaw: number) {
    for (const [turn, step] of [
      [-Math.PI / 2, 1.85],
      [Math.PI / 2, 1.85],
      [Math.PI, 3],
      [0, 3],
    ] as const) {
      const px = x + Math.sin(yaw + turn) * step;
      const pz = z - Math.cos(yaw + turn) * step;
      if (!this.solid(px, pz, 0.4)) return { x: px, z: pz };
    }
  }

  private clearLanding(x: number, z: number, yaw: number, surfaceOnly: boolean, fromAir: boolean) {
    if (waterHeight(x, z) !== undefined) return false;
    if (surfaceOnly && inPassage(x, z, 1.1) && Math.abs(x - 187) >= 8) return false;
    if (this.blocked(x, z, yaw, true)) return false;
    // A path under a cornice or viaduct may be walkable but unsafe for vertical descent.
    if (
      fromAir &&
      (underBridge(x, z) ||
        railClearance(x, z) > 0 ||
        (this.roofHeight?.(x, z) ?? 0) > groundLevel(x, z) + 1.2)
    )
      return false;
    return !this.driving || !!this.exitPoint({ x, z }, yaw);
  }

  private landing(point: Point, yaw: number, surfaceOnly = false, fromAir = false) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z) || !Number.isFinite(yaw)) return;
    // Try the exact position first, then sample concentric rings. Cap the
    // search so a click far out at sea cannot redirect across the campus.
    for (let radius = 0; radius <= 80; radius += radius < 8 ? 0.5 : 2) {
      const steps = radius ? Math.min(40, 8 + Math.ceil(radius * 2)) : 1;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + radius;
        const x = point.x + radius * Math.cos(a);
        const z = point.z + radius * Math.sin(a);
        if (this.clearLanding(x, z, yaw, surfaceOnly, fromAir)) return { x, z, yaw };
      }
    }
  }
  teleport(point: Point, yaw = this.subject.yaw, pitch?: number) {
    const landing = this.landing(point, yaw);
    if (!landing) return false;
    this.cancelFlight();
    this.tram.cancel();
    this.biking = this.boosted = false;
    this.boatY = undefined;
    Object.assign(this.subject, landing);
    this.onOverpass = inPassage(landing.x, landing.z) && Math.abs(landing.x - 187) < 8;
    this.speed = this.steer = this.stride = this.wheel = 0;
    this.recenter();
    this.arrivalView = pitch !== undefined;
    if (pitch !== undefined) this.pitch = pitch;
    this.relocations++;
    this.discover();
    return true;
  }
  private cancelFlight(pack = false) {
    this.flightY = undefined;
    this.fallSpeed = undefined;
    this.firstPerson = false;
    this.launchTarget = 0;
    this.launchSpeed = this.approachPoint = undefined;
    if (!pack) this.inflation = 0;
  }

  toggleFlight() {
    if (this.tram.active) return "请先下电车";
    if (this.driving) return "请先下车再腾云";
    if (this.underground) return "请走出隧道再腾云";
    if (this.falling) {
      this.fallSpeed = undefined;
      const floor = this.airFloor(this.player.x, this.player.z);
      if (this.approachPoint && this.height < floor) {
        // A go-around close to the ground must not jump back to the flight floor.
        this.takeoff = { ...this.player };
        this.launchSpeed = 0;
      } else this.flightY = Math.max(this.height, floor);
      this.approachPoint = undefined;
      this.launchTarget = Math.max(this.height, floor) + 4;
      this.relocations++;
      return "已重新腾云";
    }
    if (this.flying) {
      if (this.waterBelow() !== undefined) {
        this.launchSpeed = undefined;
        this.launchTarget = this.speed = this.fallSpeed = 0;
        this.relocations++;
        return "正在落向水面";
      }
      if (this.groundedLaunch) {
        this.cancelFlight(true);
        this.onOverpass = inPassage(this.player.x, this.player.z);
        this.pitch = clamp(this.pitch, -0.7, 0.85);
        this.relocations++;
        return "已取消起飞";
      }
      const target = this.landing(this.player, this.view, true, !this.biking);
      const offset = target && distance(this.player, target);
      if (!this.biking) {
        if (!target) return "上方有遮挡，请移至空地降落";
        this.launchSpeed = undefined;
        this.approachPoint = target;
        this.launchTarget = this.speed = this.fallSpeed = 0;
        this.relocations++;
        return offset && offset > 1 ? "滑翔至附近空地降落" : "正在滑翔降落";
      }
      if (target && this.teleport(target, this.view)) {
        this.biking = !this.underground;
        if (this.biking) this.pitch = 0.16;
        return this.biking
          ? "已收翼 · 切换摩托"
          : offset && offset > 1
            ? "已在附近空地降落"
            : "已落地";
      }
      if (this.teleport(this.takeoff, this.view)) return "附近没有落点，已返回起飞处";
      return "请移至陆地上空再降落";
    }
    this.takeoff = { ...this.player };
    const onFoot = !this.biking && !this.boating;
    const floor = Math.max(this.height + 1.8, this.airFloor(this.player.x, this.player.z));
    // Keep both feet on the ground until the canopy has filled and the lines are taut.
    this.flightY = onFoot ? this.height : floor;
    if (onFoot) this.launchSpeed = 0;
    this.boatY = undefined;
    this.launchTarget = floor + 16;
    this.onOverpass = false;
    this.arrivalView = false;
    this.speed = this.stride = 0;
    if (!onFoot) this.pitch = 0.42;
    this.manualView = 0;
    this.relocations++;
    return this.biking ? "飞翼已展开 · 松开即可悬停" : "滑翔伞展开 · 松开即可悬停";
  }

  private waterBelow() {
    const { x, z } = this.player;
    const y = waterHeight(x, z);
    if (
      y === undefined ||
      underBridge(x, z) ||
      railClearance(x, z) > 0 ||
      this.blocked(x, z, this.player.yaw) ||
      (this.roofHeight?.(x, z) ?? 0) > y + 1
    )
      return;
    return y;
  }

  private land(dt: number, target: Point) {
    const p = this.player;
    const offset = distance(p, target);
    p.yaw += angleDiff(this.view, p.yaw) * (1 - Math.exp(-4 * dt));
    if (offset > 0.001) {
      // Glide clear of a roof before losing height. Never snap sideways to the landing spot.
      const step = Math.min(offset, dt * Math.min(16, 1.5 + offset * 3));
      const x = p.x + (target.x - p.x) * (step / offset);
      const z = p.z + (target.z - p.z) * (step / offset);
      const floor = Math.min(flightCeiling, this.airFloor(x, z));
      if (this.height < floor) {
        this.flightY = Math.min(floor, this.height + dt * 15);
        this.speed = 0;
      } else {
        p.x = x;
        p.z = z;
        this.speed = step / dt;
      }
      return -1;
    }
    p.x = target.x;
    p.z = target.z;
    this.speed = 0;
    const gap = this.touchdownClearance;
    // Compress long drops, then flare to a walking pace for the last metre.
    const limit = Math.min(34, 9 + gap * 0.14, Math.sqrt(1.1 + 24 * gap));
    const v = this.fallSpeed!;
    this.fallSpeed = approach(v, limit, dt * 16);
    const step = (dt * (this.fallSpeed + v)) / 2;
    if (gap > step) {
      this.flightY = this.height - step;
      return -1;
    }
    this.cancelFlight(true);
    this.onOverpass = inPassage(p.x, p.z) && Math.abs(p.x - 187) < 8;
    this.pitch = clamp(this.pitch, -0.7, 0.85);
    this.manualView = 0;
    this.relocations++;
    return this.discover();
  }

  private descend(dt: number) {
    if (this.approachPoint) return this.land(dt, this.approachPoint);
    const surface = this.waterBelow();
    if (surface === undefined) {
      // A restored save may have acquired a new bridge or obstruction.
      this.fallSpeed = undefined;
      this.flightY = Math.max(this.height, this.airFloor(this.player.x, this.player.z));
      return -1;
    }
    const v = this.fallSpeed!;
    // A deployed canopy increases drag. The winged bike brakes with its thrusters.
    const terminal = this.biking ? 35 : 19;
    this.fallSpeed = Math.min(fallLimit, Math.max(0, v + dt * 24 * (1 - (v / terminal) ** 2)));
    this.flightY = this.height - (dt * (v + this.fallSpeed)) / 2;
    if (this.flightY > surface) return -1;
    this.cancelFlight();
    this.biking = false;
    this.boatY = surface;
    this.player.yaw = this.view;
    this.recenter();
    this.relocations++;
    return this.discover();
  }

  // Flight uses absolute world height. Follow terrain only when clearance runs out.
  private airFloor(x: number, z: number) {
    const land = terrainHeight(x, z);
    let top = Math.max(
      atDockShelter(x, z, 1.4) ? 4.6 : 0,
      elevation(x, z),
      this.touchesCar(x, z) ? 1.6 : 0,
    );
    for (const b of this.obstacles) {
      if (
        b.height <= top ||
        Math.abs(x - b.x) > b.w / 2 + 0.86 ||
        Math.abs(z - b.z) > b.d / 2 + 0.86
      )
        continue;
      if (b.outline && !inside(b.outline, x, z) && edgeDistance(b.outline, x, z) >= 0.86) continue;
      if (b.outline && onIsland(b.outline, x, z, 0.86)) continue;
      top = b.height;
    }
    return Math.max(
      land + top + (top > 4 ? 4.5 : 1.8),
      (this.roofHeight?.(x, z) ?? 0) + 1.4,
      underBridge(x, z) ? 11 : 0,
      railClearance(x, z),
    );
  }

  private fly(dt: number, lateral: number, forward: number, fast: boolean, lift: number) {
    const p = this.player;
    if (this.launchSpeed !== undefined) {
      if (this.manualView <= 0) this.pitch = approach(this.pitch, 0.42, dt * 1.1);
      if (this.groundedLaunch) return -1;
      const floor = this.airFloor(p.x, p.z);
      this.launchSpeed = Math.min(21, this.launchSpeed + 64 * dt);
      this.flightY = Math.min(flightCeiling, this.height + dt * this.launchSpeed);
      if (this.height >= floor || this.height >= flightCeiling) this.launchSpeed = undefined;
      return -1;
    }
    const strength = Math.min(1, Math.hypot(lateral, forward));
    const heading = this.view + Math.atan2(lateral, forward);
    if (strength) p.yaw += angleDiff(heading, p.yaw) * (1 - Math.exp(-dt * 9));
    const step = strength * (fast ? 86 : 26) * dt;
    const x = clamp(p.x + Math.sin(heading) * step, bounds.west, bounds.east);
    const z = clamp(p.z - Math.cos(heading) * step, bounds.north, bounds.south);
    const y = this.height;
    if (lift) this.launchTarget = 0;
    const ascent = lift
      ? y + lift * dt * (fast ? 60 : 17)
      : this.launchTarget > y
        ? approach(
            y,
            this.launchTarget,
            dt * (this.biking ? 18 : Math.min(22, Math.sqrt(88 * (this.launchTarget - y)))),
          )
        : y;
    if (ascent >= this.launchTarget) this.launchTarget = 0;
    const floor = this.airFloor(x, z);
    // Stop at a façade and climb along it, instead of clipping or jumping to the roof.
    if (floor > Math.max(y, ascent) + dt * 45 && step > 0) {
      this.flightY = clamp(
        lift < 0 ? ascent : y + dt * (fast ? 60 : 24),
        this.airFloor(p.x, p.z),
        flightCeiling,
      );
      this.speed = 0;
    } else {
      this.flightY = clamp(ascent, floor, flightCeiling);
      this.speed = Math.hypot(x - p.x, z - p.z) / Math.max(dt, 1e-6);
      p.x = x;
      p.z = z;
      if (lift < 0 && ascent <= floor && this.waterBelow() !== undefined) {
        this.fallSpeed = fast ? 60 : 17;
        this.speed = 0;
        this.relocations++;
      }
    }
    return -1;
  }

  interact() {
    if (this.tram.active || this.atStation) return this.tram.toggle(this);
    if (this.biking) return this.toggleBike();
    if (this.flying) return "请先降落再上车";
    if (this.boating) return "请先靠岸再上车";
    if (!this.driving) {
      if (!this.canEnter) return "先靠近红色汽车";
      this.driving = true;
    } else {
      if (Math.abs(this.speed) > 1) return "请先刹车停稳";
      const a = this.car.yaw;
      const exit = this.exitPoint(this.car, a);
      if (!exit) return "请换个位置停车";
      this.player = { ...exit, yaw: a };
      this.onOverpass = inPassage(exit.x, exit.z);
      this.driving = false;
    }
    this.speed = this.steer = 0;
    this.recenter();
    return "";
  }
  recenter() {
    this.arrivalView = false;
    this.view = this.subject.yaw;
    this.pitch = this.flying ? 0.42 : this.driving || this.boating || this.biking ? 0.16 : 0.025;
    this.manualView = 0;
  }
  reset() {
    this.cancelFlight();
    this.tram.cancel();
    this.biking = this.boosted = false;
    this.boatY = undefined;
    this.takeoff = { ...spawn.player };
    this.onOverpass = false;
    this.player = { ...spawn.player };
    this.car = { ...spawn.car };
    this.driving = false;
    this.speed = this.steer = this.stride = this.wheel = 0;
    this.recenter();
  }

  snapshot(): SaveData {
    const target = Math.min(flightCeiling, this.launchTarget);
    return {
      version: 1,
      ...(this.outfit ? { outfit: this.outfit } : {}),
      ...(this.daylight ? { daylight: this.daylight } : {}),
      ...(this.biking ? { biking: true } : {}),
      ...(this.firstPerson ? { firstPerson: true } : {}),
      ...(this.boating ? { boating: true } : {}),
      ...(this.falling ? { fallSpeed: this.fallSpeed } : {}),
      ...(this.flightY !== undefined && target > this.flightY && !this.falling
        ? { launchTarget: target }
        : {}),
      ...(this.approachPoint
        ? { approachPoint: { x: this.approachPoint.x, z: this.approachPoint.z } }
        : {}),
      ...(this.flying
        ? { flightY: this.flightY, takeoff: { ...this.takeoff }, firstPerson: this.firstPerson }
        : {}),
      ...(this.onOverpass && !this.driving ? { onOverpass: true } : {}),
      player: this.tram.active ? this.tram.origin : { ...this.player },
      car: { ...this.car },
      driving: this.driving,
      view: this.tram.active ? this.tram.origin.yaw : this.view,
      pitch: this.tram.active ? 0.13 : this.pitch,
      visited: [...this.visited],
    };
  }
  restore(saved: SaveData) {
    this.reset();
    this.visited = new Set(saved.visited);
    this.driving = true;
    if (this.blocked(saved.car.x, saved.car.z, saved.car.yaw)) {
      this.reset();
      return;
    }
    this.car = { ...saved.car };
    this.driving = saved.driving;
    // A moved hull, rail or shelter may occupy a previously valid save.
    // Put the player on the nearest walkable surface and keep their progress.
    if (
      !saved.driving &&
      saved.flightY === undefined &&
      mooringBlocked(saved.player.x, saved.player.z, 0.34)
    ) {
      const player = this.landing(saved.player, saved.player.yaw, true);
      if (player) saved = { ...saved, player, boating: false, biking: false, firstPerson: false };
    }
    const insideTunnel = inPassage(saved.player.x, saved.player.z) && !saved.onOverpass;
    const surface = waterHeight(saved.player.x, saved.player.z);
    if (
      surface !== undefined &&
      !saved.boating &&
      !saved.driving &&
      saved.flightY === undefined &&
      wasOnOldDock(saved.player.x, saved.player.z)
    ) {
      saved = { ...saved, boating: true, biking: false, firstPerson: false };
    }
    // Saves from before the island was mapped can place a boat on dry land.
    const wasBoatOnIsland =
      saved.boating &&
      (onIsland(furong, saved.player.x, saved.player.z) ||
        dockHeight(saved.player.x, saved.player.z) !== undefined);
    if (wasBoatOnIsland) saved = { ...saved, boating: false, firstPerson: false };
    if (
      saved.flightY === undefined &&
      !saved.driving &&
      !insideTunnel &&
      ((surface !== undefined) !== !!saved.boating ||
        this.blocked(saved.player.x, saved.player.z, saved.player.yaw))
    ) {
      this.reset();
      return;
    }
    this.player = { ...saved.player };
    this.boatY = saved.boating ? surface : undefined;
    this.biking = !!saved.biking && (!insideTunnel || saved.flightY !== undefined);
    this.firstPerson = !!saved.firstPerson;
    this.outfit = saved.outfit ?? 0;
    this.daylight = saved.daylight ?? 0;
    this.onOverpass = saved.onOverpass === true;
    if (saved.flightY !== undefined) {
      const water = saved.fallSpeed === undefined ? undefined : this.waterBelow();
      const { x, z } = this.player;
      const floor = this.airFloor(x, z);
      // A glide to shore may cross open water. Recheck the destination against
      // the current geometry before resuming, and recompute if it has changed.
      const destination = saved.approachPoint;
      let land: Point | undefined;
      if (saved.fallSpeed !== undefined && !this.biking) {
        if (destination && this.clearLanding(destination.x, destination.z, saved.view, true, true))
          land = { ...destination };
        else if (water === undefined || destination)
          land = this.landing(this.player, saved.view, true, true);
      }
      const surface = groundLevel(x, z);
      const starting =
        !this.biking &&
        saved.fallSpeed === undefined &&
        saved.takeoff?.x === x &&
        saved.takeoff.z === z &&
        saved.flightY < floor &&
        saved.flightY >= surface;
      this.flightY = Math.max(saved.flightY, land || starting ? surface : (water ?? floor));
      if (land || water !== undefined) {
        this.approachPoint = land;
        this.fallSpeed = saved.fallSpeed;
      }
      if (starting) this.launchSpeed = 0;
      this.launchTarget = saved.launchTarget ?? (starting ? floor + 16 : 0);
      this.inflation = this.biking || (starting && this.height === surface) ? 0 : 1;
      this.firstPerson = saved.firstPerson === true;
      const start = saved.takeoff;
      this.takeoff = (start &&
        (waterHeight(start.x, start.z) !== undefined && !this.blocked(start.x, start.z, start.yaw)
          ? { ...start }
          : this.landing(start, start.yaw, true))) ??
        this.landing(this.player, this.player.yaw, true) ?? { ...spawn.player };
    }
    this.view = saved.view;
    this.pitch = saved.pitch;
  }

  private resumeView(dt: number) {
    if (!this.arrivalView) return;
    if (this.manualView > 0) this.arrivalView = false;
    else if (Math.abs(this.speed) > 0.1) {
      const pitch = this.driving || this.boating || this.biking ? 0.16 : 0.025;
      this.pitch = approach(this.pitch, pitch, dt * 0.78);
      if (this.pitch === pitch) this.arrivalView = false;
    }
  }
  tick(dt: number, lateral: number, forward: number, sprint: boolean, brake: boolean, lift = 0) {
    this.boosted =
      !this.groundedLaunch && !this.falling && sprint && Math.hypot(forward, lateral) > 0.1;
    if (this.driving || this.boating || this.tram.active) this.inflation = 0;
    if (this.flying && !this.biking) this.inflation = Math.min(1, this.inflation + dt / 0.42);
    else if (this.inflation > 0) {
      this.inflation = Math.max(0, this.inflation - dt / 0.62);
      if (this.manualView <= 0) this.pitch = approach(this.pitch, 0.025, dt * 1.45);
    }
    if (this.tram.active) return this.tram.tick(this, dt);
    if (this.falling) return this.descend(dt);
    if (this.flying) return this.fly(dt, lateral, forward, sprint, lift);
    this.resumeView(dt);
    const actor = this.subject;
    let heading = actor.yaw;
    if (this.driving) {
      const v = this.speed;
      const drag = brake ? 21 : forward === 0 ? 4.6 : 0;
      this.speed = drag
        ? approach(v, 0, dt * drag)
        : clamp(v + forward * dt * (forward * v < 0 ? 15 : 8.4), -7.5, 23);
      this.steer = approach(this.steer, lateral, dt * 4.1);
      const change = this.steer * clamp(this.speed / 5, -1, 1) * dt * 1.72;
      if (!this.blocked(actor.x, actor.z, actor.yaw + change)) actor.yaw += change;
      heading = actor.yaw;
      this.manualView -= dt;
      if (this.manualView <= 0 && Math.abs(this.speed) > 0.1) {
        this.view += angleDiff(heading, this.view) * (1 - Math.exp(-dt * 5));
      }
    } else {
      const strength = Math.min(1, Math.hypot(lateral, forward));
      const limit = this.boating
        ? sprint
          ? 15
          : 7
        : this.biking
          ? sprint
            ? 39
            : 16
          : sprint
            ? 10
            : 4.35;
      this.speed = approach(this.speed, strength * limit, dt * 29);
      if (strength > 0) {
        heading = this.view + Math.atan2(lateral, forward);
        actor.yaw += angleDiff(heading, actor.yaw) * (1 - Math.exp(-dt * 17));
      }
    }
    return this.travel(dt, heading);
  }
  private travel(dt: number, heading: number) {
    const actor = this.subject;
    const below = this.underground;
    const slope = below || this.boating ? 0 : slopeAlong(actor.x, actor.z, heading);
    const step = (this.speed * dt) / Math.hypot(1, slope);
    const dx = Math.sin(heading) * step,
      dz = -Math.cos(heading) * step;
    const oldX = actor.x,
      oldZ = actor.z;
    if (!this.blocked(actor.x + dx, actor.z + dz, actor.yaw)) {
      actor.x += dx;
      actor.z += dz;
    } else if (this.driving) this.speed = 0;
    else if (!this.blocked(actor.x + dx, actor.z, actor.yaw)) actor.x += dx;
    else if (!this.blocked(actor.x, actor.z + dz, actor.yaw)) actor.z += dz;
    if (!this.driving) {
      const enteredPortal = oldX < -198.4 || oldX > 805.4;
      this.onOverpass = inPassage(actor.x, actor.z) && !below && !enteredPortal;
      const water = this.underground ? undefined : waterHeight(actor.x, actor.z);
      if (this.boatY !== water) {
        this.boatY = water;
        this.biking = this.firstPerson = false;
        this.pitch = water !== undefined ? 0.16 : 0.025;
        this.stride = 0;
        this.relocations++;
        if (!this.boating) this.speed = Math.min(10, this.speed);
      }
    }
    const travel = Math.hypot(actor.x - oldX, actor.z - oldZ);
    if (this.driving) this.wheel += (travel * Math.sign(this.speed)) / 0.38;
    // At sprint speed lengthen each step instead of doubling the footfall rate.
    else if (!this.boating && !this.biking && travel > 0)
      this.stride += travel * (2.48 - clamp(this.speed - 4.35, 0, 5.65) * 0.18);
    else this.stride = 0;
    return this.discover();
  }
  private discover() {
    const i = this.nearest();
    if (
      stops[i] &&
      !this.visited.has(i) &&
      this.landmarkDistance(i) < (i === 0 ? 10 : i === 4 || i === 5 ? 45 : i === 1 ? 14 : 21)
    ) {
      this.visited.add(i);
      return i;
    }
    return -1;
  }
}
