import type { Floor, Support, WalkSurfaces } from "./walk-surfaces";
import { DriveMotion } from "./drive-motion";
import { plazaBikeYaw, savedPlazaView } from "./chen-plaza";
import type { Crowd } from "./crowd";
import { egret } from "./outfits";
import type { BridgeContact, BridgeDecks } from "./bridge-decks";
import type { BaichengWalk } from "./baicheng-walk";
import { nearbyObstacles } from "./obstacle-grid";
import { library, libraryHeight } from "./library-steps";
import { stairSurface } from "./hillside-steps";
import { kindergartenSurface, onEntranceSteps } from "./kindergarten-steps";
import { pathHeight, trailLevels } from "./reservoir-path";
import {
  platformHeading,
  dockHeight,
  mooringBlocked,
  wasOnOldDock,
  atDockShelter,
} from "./training-dock";
import { terrainHeight, tunnelFloor, inPassage, tunnelYaw, tunnelZ, slopeAlong } from "./relief";
import {
  elevation,
  wasInletSpur,
  changedBeach,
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
import { flightCeiling, type SaveData } from "../../../../backend-service/save";
export { stops };
export type Point = { x: number; z: number };
export type WalkTarget = Point & { name: string; entrance?: Point; pitch?: number };
export type Obstacle = Point & { w: number; d: number; height: number; outline?: Outline };
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const stampRadius = (id: number) =>
  id === 0 ? 10 : id === 4 || id === 5 ? 45 : id === 1 ? 14 : 21;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const approach = (a: number, b: number, delta: number) => a + clamp(b - a, -delta, delta);
const footSpeed = (sprint: boolean) => (sprint ? 10 : 4.35);
// Keep the wall test and the slide on the same line, even at very small timesteps.
const tunnelClearance = 3.54;
const carHalfWidth = 1.35;
const carHalfLength = 2.55;
const carRadius = Math.hypot(carHalfWidth, carHalfLength);
const frontAxle = 0.78;
const forkLevels = trailLevels(terrainHeight);
export function groundLevel(x: number, z: number) {
  const deck = dockHeight(x, z);
  if (deck !== undefined) return lakeLevel + 0.018 + deck;
  const stair = libraryHeight(x, z);
  if (stair !== undefined) return stair;
  const ground = kindergartenSurface(x, z, terrainHeight(x, z));
  const dais = elevation(x, z, ground);
  if (dais > 0) return ground + dais;
  return stairSurface(x, z, pathHeight(x, z, ground, forkLevels));
}

export class Game {
  crowd?: Crowd;
  // Passenger journeys use the coach deck even above elevated roads.
  // Only the last safe walking or driving position is saved during a ride.
  passengerY?: number;
  walks?: WalkSurfaces;
  private storey: Floor = 0;
  get footSupport() {
    if (
      !this.walks ||
      this.passengerY !== undefined ||
      this.flying ||
      this.onRoof ||
      this.boating ||
      this.driving ||
      this.biking ||
      this.onBridge ||
      this.underground
    )
      return;
    return this.walks.sample(this.player.x, this.player.z, this.storey);
  }
  player = { ...spawn.player };
  car = { ...spawn.car };
  driving = false;
  biking = false;
  boosted = false;
  outfit: number = egret;
  daylight = 0;
  toggleBike(steering = false) {
    if (this.driving) return "请先下车";
    if (this.boating) return "靠岸后可骑摩托";
    if (this.falling) return "请先重新腾云";
    if (this.onRoof) return "屋顶只能步行或腾云";
    if (this.footSupport) return "请走到室外平地再骑车";
    if (this.onBridge) return this.bridgeName + "请步行通过";
    if (!this.biking && !this.flying) {
      const { x, z, yaw } = this.player;
      if (this.blocked(x + frontAxle * Math.sin(yaw), z - frontAxle * Math.cos(yaw), yaw)) {
        const along = steering ? undefined : plazaBikeYaw(this, frontAxle);
        if (along === undefined) return "前轮放不下，转向再骑";
        this.player.yaw = along;
      }
    }
    this.biking = !this.biking;
    this.inflation = 0;
    // Movement is camera-relative in all four modes. Turning the camera to
    // the rider here would apply the same stick angle a second time.
    this.stride = 0;
    if (!this.flying) {
      this.firstPerson = false;
      if (!this.biking) this.speed = Math.min(this.speed, footSpeed(this.boosted));
      // Ease only the pitch while moving. Respect an explicit look gesture.
      this.arrivalView = this.speed > 0.1;
      if (!this.arrivalView && this.manualView <= 0) this.pitch = this.biking ? 0.16 : 0.025;
    }
    return this.flying
      ? this.biking
        ? "飞翼已展开"
        : "已切换喷气背包"
      : this.biking
        ? "骑行中 · 腾云展开飞翼"
        : "已收起摩托";
  }
  private boatY?: number;
  private fallSpeed?: number;
  private resumeWing = false;
  // Radians about the pilot's local right axis, independent of camera pitch.
  flightTilt = 0;
  // The same damped inputs move the harness and the touchdown point.
  glideRight = 0;
  glideForward = 0;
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
  // The canopy is a brake, separate from the two powered flight modes.
  // Its lines go slack for a moment after touchdown as the fabric folds.
  get canopy() {
    const t = this.inflation;
    return t * t * (3 - 2 * t);
  }
  get touchdownClearance() {
    if (!this.falling) return Infinity;
    const { x, z } = this.approachPoint ?? this.player;
    const surface =
      this.bridge?.y ?? this.roofY ?? (this.approachPoint ? groundLevel(x, z) : waterHeight(x, z));
    return surface === undefined ? Infinity : Math.max(0, this.height - surface);
  }
  private takeoff = { ...spawn.player };
  firstPerson = false;
  // Indoor eye level is a local camera preference. Never turn it into
  // a vehicle or flight flag in version-1 saves.
  roomView = false;
  hoodView = false;
  changeView() {
    if (this.driving) {
      this.hoodView = !this.hoodView;
      this.recenter();
    } else if (this.flying || this.biking || this.boating) this.firstPerson = !this.firstPerson;
    else if (this.footSupport?.floor) this.roomView = !this.roomView;
  }
  // Temporary camera clearance, never part of the saved control mode.
  closeCamera = false;
  roofHeight?: (x: number, z: number) => number;
  // Only the roof flag is serialized. The surface is re-sampled from the
  // current building mesh both during a saved glide and after touchdown.
  roofSurface?: (x: number, z: number, requireClearance?: boolean) => number | undefined;
  private roofY?: number;
  get onRoof() {
    return this.roofY !== undefined && !this.flying;
  }
  get approachingRoof() {
    return this.roofY !== undefined && this.falling;
  }
  get flying() {
    return this.flightY !== undefined;
  }
  get inMotion() {
    return (
      this.speed !== 0 ||
      this.falling ||
      this.canopy > 0 ||
      (this.flying && (this.launchSpeed !== undefined || this.launchTarget > this.height))
    );
  }
  speed = 0;
  stride = 0;
  steer = 0;
  readonly drive = new DriveMotion();
  wheel = 0;
  view = spawn.player.yaw;
  pitch = 0.025;
  manualView = 0;
  relocations = 0;
  private arrivalView:
    | boolean
    | (Point & { yaw: number })
    | { lookAt: Point; offset: number; pitch: number } = false;
  get framingArrival() {
    return typeof this.arrivalView === "object";
  }
  visited = new Set<number>();
  // Append static footprints or replace the array when swapping districts.
  obstacles: Obstacle[] = [];
  // Local area names and map shading are independent of the numbered
  // landmarks. Adding a site must not renumber a player's discoveries.
  areas: {
    name: string;
    en: string;
    outline: Outline;
    color?: string;
    holes?: Outline[];
    rebuilt?: boolean;
  }[] = [];
  kerbHeight?: (x: number, z: number) => number | undefined;
  coachBlocksCar?: (x: number, z: number, yaw: number) => boolean;
  busAt?: (x: number, z: number, r: number, height: number) => boolean;
  passingBus?: (
    x: number,
    y: number,
    z: number,
    fx: number,
    fz: number,
    rise: number,
    ideal: number,
  ) => number;
  // During streaming the player may turn, climb and retreat even if the
  // next road is not loaded yet. No restriction after the district swap.
  canTravel?: (p: Point) => boolean;
  get subject() {
    return this.driving ? this.car : this.player;
  }
  // The walk graph includes the tunnel but not elevated decks or rooftops.
  get walkingOnGround() {
    return (
      this.passengerY === undefined &&
      !this.flying &&
      !this.driving &&
      !this.boating &&
      !this.biking &&
      !this.onBridge &&
      !this.onRoof
    );
  }
  get underground() {
    return (
      this.passengerY === undefined &&
      !this.flying &&
      !this.onRoof &&
      !this.driving &&
      inPassage(this.player.x, this.player.z) &&
      !this.onOverpass
    );
  }
  // Keep the existing flag for the tunnel crossing and the curved stair.
  // Multi-level interchanges also need the identity of the current span.
  onOverpass = false;
  footbridge?: BaichengWalk;
  bridges?: BridgeDecks;
  private bridge?: BridgeContact;
  get onBridge() {
    return this.onOverpass && (!!this.bridge || this.onFootbridge);
  }
  get bridgeName() {
    return this.bridge?.span?.name ?? "白城天桥";
  }
  get approachingBridge() {
    return this.falling && !!this.bridge;
  }
  get waitingForBus() {
    if (!this.bridge || !this.falling || !this.busAt) return false;
    const { x, z } = this.approachPoint!;
    return this.busAt(x, z, 0.42, this.bridge.y - terrainHeight(x, z));
  }
  // Once the lane is clear, let the driver brake for the landing spot
  // before the pilot enters the coach's vertical envelope.
  get trafficHeight() {
    return this.approachingBridge && !this.waitingForBus ? this.bridge!.y : this.height;
  }
  get overBridge() {
    return this.flying && !this.falling && !!this.bridgeTarget();
  }
  get onFootbridge() {
    return (
      this.onOverpass &&
      !this.bridge &&
      !this.driving &&
      !!this.footbridge?.deck(this.player.x, this.player.z)
    );
  }
  get height() {
    if (this.passengerY !== undefined) return this.passengerY;
    const { x, z } = this.subject;
    if (this.flightY !== undefined) return this.flightY;
    if (this.roofY !== undefined) return this.roofY;
    if (this.boatY !== undefined) return this.boatY;
    if (this.bridge) return this.bridge.y;
    if (this.onOverpass && !this.driving) {
      const deck = this.footbridge?.deck(x, z);
      if (deck) return deck.y;
    }
    if (this.underground) return tunnelFloor;
    return this.footSupport?.y ?? this.kerbHeight?.(x, z) ?? groundLevel(x, z);
  }
  get canEnter() {
    if (
      this.flying ||
      this.onRoof ||
      this.boating ||
      this.underground ||
      this.biking ||
      this.footSupport ||
      this.onBridge
    )
      return false;
    return distance(this.player, this.car) < 4.95;
  }

  landmarkDistance(id: number, point: Point = this.subject) {
    if (id !== 1) return distance(point, stops[id]!);
    const { x, z } = point;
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
    if (this.busAt?.(x, z, r, height)) return true;
    if (height === 0) {
      if (this.footbridge?.obstructs(x, z, r)) return true;
      if (this.walks?.nearby(x, z)) {
        const deck = this.walks.sample(x, z);
        if ((this.driving || this.biking) && deck) return true;
        if (this.driving || this.biking) {
          const y = groundLevel(x, z);
          if (this.walks.blocked(x, z, y + 0.04, y + 1.8, r)) return true;
        }
      }
      if (this.driving && onEntranceSteps(x, z, r)) return true;
      if (mooringBlocked(x, z, r) || (this.driving && dockHeight(x, z) !== undefined)) return true;
      if (
        this.driving &&
        Math.abs(x - library.x) < library.halfWidth + r &&
        z > library.z &&
        z < library.z + library.lower.first + r
      )
        return true;
      if (
        x < bounds.west + r ||
        x > bounds.east - r ||
        z < bounds.north + r ||
        z > bounds.south - r ||
        (!allowWater && !inside(map.land, x, z))
      )
        return true;
    }
    return this.hitsObstacle(x, z, r, height, allowWater);
  }
  private hitsObstacle(x: number, z: number, r: number, height: number, allowWater = false) {
    return nearbyObstacles(this.obstacles, x, z, r).some((b) => {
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
  touchesCar(x: number, z: number, margin = 0) {
    const dx = x - this.car.x,
      dz = z - this.car.z,
      c = Math.cos(this.car.yaw),
      s = Math.sin(this.car.yaw);
    return (
      Math.abs(dx * c + dz * s) < carHalfWidth + margin &&
      Math.abs(dx * s - dz * c) < carHalfLength + margin
    );
  }
  private blocked(x: number, z: number, yaw: number, relocating = false) {
    // The two tunnels cross in plan. Only entering a Furong portal changes levels.
    if (!relocating && this.underground) {
      return x >= -198.4 && x <= 805.4 && Math.abs(z - tunnelZ(x)) > tunnelClearance;
    }
    if (relocating && !this.driving && inPassage(x, z) && Math.abs(x - 187) >= 8)
      return Math.abs(z - tunnelZ(x)) > tunnelClearance;
    if (inPassage(x, z, 1.1) && (x < -195 || x > 802)) {
      if (this.driving || Math.abs(z - tunnelZ(x)) > 3.55) return true;
    }
    if (!this.driving) return this.collides(x, z, 0.34, 0, !relocating) || this.touchesCar(x, z);
    // The fleet uses a box, which extends a few centimetres past the
    // collision discs. Leave its rear clear so a stopped bus can pull away.
    if (this.coachBlocksCar?.(x, z, yaw)) return true;
    // Cover the front, center, and rear with overlapping collision discs.
    for (const offset of [-1.18, 0, 1.18]) {
      if (this.solid(x + Math.sin(yaw) * offset, z - Math.cos(yaw) * offset, 1.05)) return true;
    }
    return false;
  }

  // Test the same patch of ground used by footsteps and bike wheels.
  clearFootstep(x: number, z: number) {
    return (
      !this.blocked(x, z, this.player.yaw) && (!this.walks || this.walkingLevel(x, z) !== undefined)
    );
  }

  private exitPoint({ x, z }: Point, yaw: number, steppingOut = false) {
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw);
    let fallback: Point | undefined;
    // A door can open beside a pillar yet leave no room for the next
    // step. Prefer the other door or the nose when the pavement ends.
    for (const [side, ahead] of [
      [-1.85, 0],
      [1.85, 0],
      [0, 3],
      [0, -3],
    ] as const) {
      const px = x - dz * side + dx * ahead;
      const pz = z + dx * side + dz * ahead;
      if (this.solid(px, pz, 0.4)) continue;
      // A map preview only needs a viable position. Passing people must
      // never change where a teleport lands or invalidate a saved car.
      if (!steppingOut) return { x: px, z: pz };
      if (this.crowd?.people.some((p) => !p.tunnel && (p.x - px) ** 2 + (p.z - pz) ** 2 < 0.7 ** 2))
        continue;
      fallback ??= { x: px, z: pz };
      if (ahead < 0) continue;
      let clear = true;
      for (let d = 0.35; d <= 1.8; d += 0.35) {
        if (this.solid(px + dx * d, pz + dz * d, 0.38)) {
          clear = false;
          break;
        }
      }
      if (
        clear &&
        !this.crowd?.people.some((p) => {
          if (p.tunnel) return false;
          const u = p.x - px,
            v = p.z - pz;
          const along = u * dx + v * dz;
          return along > 0 && along < 2.5 && Math.abs(v * dx - u * dz) < 0.82;
        })
      )
        return { x: px, z: pz };
    }
    return fallback;
  }

  // A single centre hit could be the tip of a spire. Require support under
  // both feet, allowing pitched tile faces but excluding unsupported edges.
  private roofSupport(x: number, z: number) {
    const surface = this.roofSurface;
    if (!surface || x < bounds.west || x > bounds.east || z < bounds.north || z > bounds.south)
      return;
    const y = surface(x, z, true);
    if (y === undefined || y <= groundLevel(x, z) + 1.8 || y >= flightCeiling - 2) return;
    for (const d of [-0.22, 0.22]) {
      const a = surface(x + d, z);
      const b = surface(x, z + d);
      if (a === undefined || b === undefined || Math.abs(y - a) > 0.34 || Math.abs(y - b) > 0.34)
        return;
    }
    return y;
  }

  get overRoof() {
    if (!this.flying || this.falling) return false;
    return !!this.roofLanding();
  }

  private roofLanding() {
    const p = this.player;
    const top = this.roofSurface?.(p.x, p.z);
    // Do not pull a street landing sideways onto a neighbouring building.
    if (top === undefined || top > this.height || top <= groundLevel(p.x, p.z) + 1.8) return;
    for (let ring = 0; ring <= 10; ring++) {
      const steps = ring ? 12 : 1;
      for (let i = 0; i < steps; i++) {
        const a = this.view + (2 * Math.PI * i) / steps;
        const x = p.x + ring * 0.35 * Math.cos(a);
        const z = p.z + ring * 0.35 * Math.sin(a);
        const y = this.roofSupport(x, z);
        if (
          y !== undefined &&
          y <= this.height &&
          (ring === 0 || this.airFloor(x, z) <= this.height)
        )
          return { point: { x, z }, y };
      }
    }
  }

  // Use the actual edge of the viaduct. Before its collision data is
  // available the first section of the curved staircase stays protected.
  private coveredStair(x: number, z: number, stair: { t: number; y: number }) {
    return this.bridges?.blocked(x, z, stair.y + 0.3) ?? stair.t < 0.24;
  }
  private bridgeLanding(x: number, z: number) {
    const stair = this.footbridge?.deck(x, z, 0.82);
    // The north flight runs under the viaduct. Always land on the upper
    // surface, never through its floor or just inside a guard rail.
    const deck =
      stair && !this.coveredStair(x, z, stair)
        ? { id: this.footbridge!.id, y: stair.y }
        : this.bridges?.sample(x, z);
    if (!deck) return;
    // The conservative flight grid includes the empty corners of rotated
    // buildings. Test actual roof triangles before rejecting a touchdown.
    const roof = this.roofSurface ? this.roofSurface(x, z) : this.roofHeight?.(x, z);
    if (
      (roof !== undefined && roof > deck.y + 0.3) ||
      this.hitsObstacle(x, z, 0.34, Math.max(0.05, deck.y - terrainHeight(x, z)))
    )
      return;
    return deck;
  }
  private bridgeTarget() {
    const { x, z } = this.player;
    const deck = this.bridgeLanding(x, z);
    if (deck && deck.y <= this.height) return { deck, point: { x, z } };
    // A pilot over a railing can still set both feet down just inside.
    // Never pull a flight above the adjacent water or road onto a bridge.
    if (
      !(this.footbridge?.deck(x, z, 1.27) || this.bridges?.blocked(x, z, -Infinity)) ||
      this.height < this.airFloor(x, z)
    )
      return;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const point = { x: x + 0.65 * Math.sin(angle), z: z + 0.65 * Math.cos(angle) };
      const safe = this.bridgeLanding(point.x, point.z);
      if (
        safe &&
        safe.y + 0.4 < this.height &&
        !this.bridges?.blocked(x, z, safe.y + 0.35) &&
        this.airFloor(point.x, point.z) <= this.height
      )
        return { deck: safe, point };
    }
  }

  private standOnBridge(deck: BridgeContact) {
    this.onOverpass = true;
    // Stair movement already tracks the exact tread via onOverpass.
    this.bridge = deck.span ? deck : undefined;
  }

  private clearLanding(x: number, z: number, yaw: number, surfaceOnly: boolean, fromAir: boolean) {
    if (waterHeight(x, z) !== undefined) return false;
    if (surfaceOnly && inPassage(x, z, 1.1) && Math.abs(x - 187) >= 8) return false;
    if (this.blocked(x, z, yaw, true)) return false;
    if (this.walks?.nearby(x, z)) {
      const floor = this.walks.sample(x, z);
      const y = floor?.y ?? groundLevel(x, z);
      if (this.walks.blocked(x, z, y + 0.04, y + 1.78, 0.34)) return false;
    }
    // A path under a cornice or viaduct may be walkable but unsafe for vertical descent.
    if (
      fromAir &&
      (underBridge(x, z) ||
        this.bridges?.blocked(x, z, -Infinity) ||
        (this.roofHeight?.(x, z) ?? 0) > groundLevel(x, z) + 1.2)
    )
      return false;
    return !this.driving || !!this.exitPoint({ x, z }, yaw);
  }

  private landing(point: Point, yaw: number, surfaceOnly = false, fromAir = false, avoid?: Point) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z) || !Number.isFinite(yaw)) return;
    // Try the exact position first, then sample concentric rings. Cap the
    // search so a click far out at sea cannot redirect across the campus.
    for (let radius = 0; radius <= 80; radius += radius < 8 ? 0.5 : 2) {
      const steps = radius ? Math.min(40, 8 + Math.ceil(radius * 2)) : 1;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + radius;
        const x = point.x + radius * Math.cos(a);
        const z = point.z + radius * Math.sin(a);
        // Leave room for the pedestrian when relocating a parked car.
        if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < 3) continue;
        if (this.clearLanding(x, z, yaw, surfaceOnly, fromAir)) return { x, z, yaw };
      }
    }
  }
  // A footpath arrival leaves the car where it was. A failed search
  // must not change the player, current vehicle, or the saved position.
  walkTo(point: Point, yaw: number, pitch?: number) {
    const driving = this.driving;
    this.driving = false;
    if (this.teleport(point, yaw, pitch)) {
      if (pitch !== undefined) this.arrivalView = { ...this.player };
      return true;
    }
    this.driving = driving;
    return false;
  }
  // Preview a click by the gate without changing the current vehicle or
  // position. A blocked pin can resolve to ground outside the loaded area.
  teleportLanding(point: Point, yaw: number) {
    return this.landing(point, yaw);
  }
  teleport(point: Point, yaw = this.subject.yaw, pitch?: number) {
    const landing = this.teleportLanding(point, yaw);
    if (!landing) return false;
    this.cancelFlight();
    this.biking = this.boosted = false;
    this.boatY = undefined;
    if (!this.driving) this.hoodView = false;
    Object.assign(this.subject, landing);
    this.onOverpass = inPassage(landing.x, landing.z) && Math.abs(landing.x - 187) < 8;
    this.drive.reset();
    this.speed = this.steer = this.stride = this.wheel = 0;
    this.recenter();
    this.arrivalView = pitch !== undefined;
    if (pitch !== undefined) this.pitch = pitch;
    this.relocations++;
    this.discover();
    return true;
  }
  private cancelFlight(pack = false) {
    this.roomView = false;
    this.storey = 0;
    this.flightY = this.roofY = this.bridge = undefined;
    this.resumeWing = false;
    this.glideRight = this.glideForward = this.flightTilt = 0;
    this.fallSpeed = undefined;
    this.firstPerson = false;
    this.launchTarget = 0;
    this.launchSpeed = this.approachPoint = undefined;
    if (!pack) this.inflation = 0;
  }

  toggleFlight() {
    if (this.driving) return "请先下车再腾云";
    if (this.underground) return "请走出隧道再腾云";
    if (this.footSupport?.floor) {
      const { x, z } = this.player;
      const dining = this.areas.some((a) => a.name.endsWith("餐厅") && inside(a.outline, x, z));
      return dining ? "请先离开楼梯或餐厅再腾云" : "请走到室外平地再腾云";
    }
    if (!this.flying) {
      const { x, z } = this.player;
      const stair = this.footbridge?.deck(x, z, 1.67);
      if (
        stair && !this.bridge
          ? !this.onFootbridge || this.coveredStair(x, z, stair)
          : this.bridges?.blocked(x, z, this.height + 0.3)
      )
        return "请先走出桥下再腾云";
    }
    if (this.falling) {
      // Re-engage only the original powered vehicle. Accelerate smoothly even
      // when a last-second go-around begins below normal flight clearance.
      this.fallSpeed = this.approachPoint = this.roofY = this.bridge = undefined;
      this.glideRight = this.glideForward = 0;
      this.biking = this.resumeWing;
      this.resumeWing = false;
      this.inflation = 0;
      const floor = this.airFloor(this.player.x, this.player.z);
      if (this.height < floor) {
        this.takeoff = { ...this.player };
        this.launchSpeed = 0;
      }
      this.launchTarget = Math.max(this.height, floor) + 4;
      this.speed = 0;
      this.relocations++;
      return "已重新腾云";
    }
    if (this.flying) {
      const bridge = this.bridgeTarget();
      if (bridge) {
        const { deck, point } = bridge;
        if (this.height <= deck.y + 0.02) {
          this.cancelFlight();
          this.standOnBridge(deck);
          this.pitch = clamp(this.pitch, -0.7, 0.85);
          this.relocations++;
          return "已取消起飞";
        }
        this.bridge = deck;
        this.beginLanding(point);
        return "正在滑翔至桥面";
      }
      const roof = this.roofLanding();
      if (roof) {
        if (this.height <= roof.y + 0.02) {
          this.cancelFlight();
          this.roofY = roof.y;
          this.pitch = clamp(this.pitch, -0.7, 0.85);
          this.relocations++;
          return "已取消起飞";
        }
        this.roofY = roof.y;
        this.beginLanding(roof.point);
        return "正在滑翔至屋顶";
      }
      if (this.waterBelow() !== undefined) {
        this.beginLanding();
        return "正在落向水面";
      }
      const target = this.landing(this.player, this.view, true, true);
      if (!target) return "上方有遮挡，请移至空地降落";
      const offset = distance(this.player, target);
      if (!offset && this.height <= groundLevel(target.x, target.z) + 0.02) {
        this.cancelFlight();
        this.onOverpass = inPassage(target.x, target.z);
        this.pitch = clamp(this.pitch, -0.7, 0.85);
        this.relocations++;
        return "已取消起飞";
      }
      // A clear, level approach carries the pilot forward, even from hover.
      // Narrow decks, islands and water keep their exact touchdown point.
      if (!offset && !this.preciseApproach()) {
        const y = groundLevel(target.x, target.z);
        const available = Math.max(0, this.height - y - 3);
        const run = Math.min(
          5,
          2.4 + this.speed * 0.1,
          available * (0.13 + Math.min(0.1, this.speed * 0.004)),
        );
        for (let d = 0.3; d <= run; d += 0.3) {
          const x = this.player.x + Math.sin(this.player.yaw) * d;
          const z = this.player.z - Math.cos(this.player.yaw) * d;
          if (
            Math.abs(groundLevel(x, z) - y) > 0.2 ||
            !this.clearLanding(x, z, this.view, true, true) ||
            this.airFloor(x, z) > y + 2.8
          )
            break;
          target.x = x;
          target.z = z;
        }
      }
      this.beginLanding(target);
      return offset > 1 ? "滑翔至附近空地降落" : "正在滑翔降落";
    }
    this.takeoff = { ...this.player };
    const floor = Math.max(this.height + 1.8, this.airFloor(this.player.x, this.player.z));
    // Only an ordinary moving ground launch can carry momentum. A precise
    // takeoff stays directly over its roof, deck, island or water surface.
    if (this.onRoof || this.onOverpass || this.boating || this.preciseApproach()) this.speed = 0;
    this.flightY = this.height;
    this.roofY = this.bridge = undefined;
    this.launchSpeed = this.inflation = 0;
    this.boatY = undefined;
    this.launchTarget = floor + 16;
    this.onOverpass = false;
    this.arrivalView = false;
    this.stride = 0;
    this.manualView = 0;
    this.relocations++;
    return this.biking ? "飞翼已展开 · 松开即可悬停" : "喷气背包启动 · 松开即可悬停";
  }

  private preciseApproach() {
    const { x, z } = this.player;
    return (
      dockHeight(x, z) !== undefined || onIsland(furong, x, z) || waterHeight(x, z) !== undefined
    );
  }

  private beginLanding(target?: Point) {
    // Reveal the opening canopy even when the pilot was in the cockpit.
    // The camera eases back, and the perspective button remains available.
    this.firstPerson = false;
    this.resumeWing = this.biking;
    this.biking = false;
    this.launchSpeed = undefined;
    this.launchTarget = this.speed = this.fallSpeed = this.inflation = 0;
    this.approachPoint = target;
    this.boosted = false;
    this.relocations++;
  }

  private waterBelow(x = this.player.x, z = this.player.z) {
    const y = waterHeight(x, z);
    if (
      y === undefined ||
      underBridge(x, z) ||
      this.bridges?.blocked(x, z, -Infinity) ||
      this.blocked(x, z, this.player.yaw) ||
      (this.roofHeight?.(x, z) ?? 0) > y + 1
    )
      return;
    return y;
  }

  private steerCanopy(dt: number, lateral: number, forward: number) {
    // Use camera axes for the stick as well as the keyboard. A small dead
    // zone leaves a neutral stick on the original automatic approach.
    const length = Math.hypot(lateral, forward);
    const gain = length > 0.08 ? clamp((length - 0.08) / 0.92, 0, 1) / length : 0;
    const clearance = this.touchdownClearance;
    const authority = this.canopy * clamp((clearance - 0.45) / 2.65, 0, 1);
    const response = 1 - Math.exp(-dt * (gain ? 7.5 : 11));
    this.glideRight += (lateral * gain * authority - this.glideRight) * response;
    this.glideForward += (forward * gain * authority - this.glideForward) * response;
    const strength = Math.hypot(this.glideRight, this.glideForward);
    if (strength < 0.001 || clearance < 0.45 || dt <= 0) return 0;
    const p = this.player;
    const sin = Math.sin(this.view),
      cos = Math.cos(this.view);
    const speed = 6.8;
    const x = p.x + dt * speed * (cos * this.glideRight + sin * this.glideForward);
    const z = p.z + dt * speed * (sin * this.glideRight - cos * this.glideForward);
    if (this.canTravel && !this.canTravel({ x, z })) return 0;

    // The saved destination must be valid even if the player releases now.
    // A roof approach stays supported by both feet up to the final flare.
    // At an obstruction keep the last safe target, including escape paths
    // already chosen while opening over a gate or a bridge.
    const deck = this.approachingRoof ? undefined : this.bridgeLanding(x, z);
    if (this.bridge && (!deck || Math.abs(deck.y - this.bridge.y) > 0.4)) return 0;
    const roof = deck ? undefined : this.roofSupport(x, z);
    let water: number | undefined;
    if (this.approachingRoof && (roof === undefined || Math.abs(roof - this.roofY!) > 0.4))
      return 0;
    if (!deck && roof === undefined) {
      water = this.waterBelow(x, z);
      if (water === undefined && !this.clearLanding(x, z, this.view, true, true)) {
        // The clearance zone extends beyond the rails. Only cross it
        // towards an actual supported target, high enough to clear the deck.
        if (underBridge(x, z) && this.height >= this.airFloor(x, z)) {
          for (let d = 0.3; d <= 3.1; d += 0.3) {
            const u = x + ((x - p.x) * d) / (dt * speed * strength);
            const v = z + ((z - p.z) * d) / (dt * speed * strength);
            const safe = this.bridgeLanding(u, v);
            if (
              !safe ||
              this.height < this.airFloor(u, v) ||
              (this.canTravel && !this.canTravel({ x: u, z: v }))
            )
              continue;
            this.bridge = safe;
            this.approachPoint = { x: u, z: v };
            break;
          }
        }
        return 0;
      }
    }
    const floor = deck?.y ?? roof ?? water ?? groundLevel(x, z);
    if (floor + 0.4 > this.height) return 0;
    if (deck && floor + 4.5 > this.height && this.busAt?.(x, z, 0.42, floor - terrainHeight(x, z)))
      return 0;
    p.x = x;
    p.z = z;
    this.bridge = deck;
    this.roofY = roof;
    this.approachPoint = water === undefined ? { x, z } : undefined;
    return speed * strength;
  }

  private descend(dt: number, lateral: number, forward: number) {
    const p = this.player;
    const drift = this.steerCanopy(dt, lateral, forward);
    const target = this.approachPoint;
    const water = target ? undefined : this.waterBelow();
    if (!target && water === undefined) {
      // A new obstruction may invalidate an older approach over water.
      this.toggleFlight();
      return -1;
    }
    p.yaw += angleDiff(this.view, p.yaw) * (1 - Math.exp(-4 * dt));
    const offset = target ? distance(p, target) : 0;
    let gap = this.touchdownClearance;
    if (target && offset > 0.001) {
      // Spread short glides over the descent, then flare vertically for the
      // last three metres. Escape paths over a roof must clear it first.
      const glide =
        gap > 3 && offset <= (gap - 3) * 0.32 && this.airFloor(p.x, p.z) < this.height - gap + 3
          ? Math.max(0.2, (this.fallSpeed! * offset) / (gap - 3))
          : 16;
      this.speed = approach(this.speed, Math.min(glide, Math.sqrt(32 * offset)), 18 * dt);
      const fraction = Math.min(1, (dt * this.speed) / offset);
      const x = p.x + (target.x - p.x) * fraction;
      const z = p.z + (target.z - p.z) * fraction;
      const floor = Math.min(flightCeiling, this.airFloor(x, z));
      if (this.height < floor) {
        this.flightY = Math.min(floor, this.height + dt * 15);
        this.speed = 0;
        this.fallSpeed = 0;
        return -1;
      }
      p.x = x;
      p.z = z;
      gap = Math.min(gap, this.height - floor);
    } else {
      if (target) {
        p.x = target.x;
        p.z = target.z;
      }
      this.speed = drift;
    }
    // Let a coach already passing under the canopy clear the landing
    // spot. Keep steering and go-around available throughout the wait.
    const occupied = this.waitingForBus;
    if (occupied) gap = Math.max(0, gap - 4.5);
    // Gravity loads the lines, drag checks the initial fall, and braking
    // distance (v² = vTouch² + 2ad) governs the flare over land and water.
    // Compress the long middle leg of very high descents only.
    const cruise = 5.4 + 0.3 * Math.max(0, gap - 10);
    const limit = Math.min(36, cruise + 9 * (1 - this.canopy), Math.sqrt(0.81 + 8 * gap));
    const v = this.fallSpeed!;
    this.fallSpeed = approach(v, limit, dt * (v > limit ? 14 : 9.81));
    const step = ((this.fallSpeed + v) / 2) * dt;
    if (gap > step) {
      this.flightY = this.height - step;
      return -1;
    }
    if (offset > 0.001 || occupied) {
      // Still crossing an obstruction. Its clearance plane is not a landing.
      this.flightY = this.height - gap;
      this.fallSpeed = 0;
      return -1;
    }
    const roof = this.roofY;
    const deck = this.bridge;
    if (deck && this.bridgeLanding(p.x, p.z)?.id !== deck.id) {
      // A replaced structure may invalidate an old approach.
      this.toggleFlight();
      return -1;
    }
    this.cancelFlight(water === undefined);
    if (roof !== undefined) {
      this.roofY = roof;
      this.onOverpass = false;
      this.pitch = clamp(this.pitch, -0.7, 0.85);
      this.manualView = 0;
      this.relocations++;
      return -1;
    }
    if (water !== undefined) {
      this.boatY = water;
    }
    if (deck) this.standOnBridge(deck);
    else this.onOverpass = !!target && inPassage(p.x, p.z) && Math.abs(p.x - 187) < 8;
    this.pitch = clamp(this.pitch, -0.7, 0.85);
    this.manualView = 0;
    this.relocations++;
    return this.discover();
  }

  // Flight uses absolute world height. Follow terrain only when clearance runs out.
  private airFloor(x: number, z: number) {
    const land = terrainHeight(x, z);
    let top = Math.max(
      atDockShelter(x, z, 1.4) ? 4.6 : 0,
      groundLevel(x, z) - land,
      this.touchesCar(x, z) ? 1.6 : 0,
    );
    for (const b of nearbyObstacles(this.obstacles, x, z, 0.86)) {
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
      underBridge(x, z) || this.bridges?.blocked(x, z, -Infinity) ? 18 : 0,
    );
  }

  // Look up to half a second along the actual stick direction. Check at
  // most six points, spaced no farther apart than the 2 m roof grid.
  // Allow one sample interval to finish the climb before the leading edge.
  private climbAhead(heading: number, speed: number, dt: number, rate: number) {
    const reach = Math.min(speed * 0.5, 12);
    const count = Math.ceil(reach / 2);
    const stride = reach / count;
    const dx = Math.sin(heading) * stride;
    const dz = -Math.cos(heading) * stride;
    const { x, z } = this.player;
    const y = this.height;
    const highest = Math.min(flightCeiling, y + (rate * reach) / speed);
    let climb = 0;
    for (let i = 1; i <= count; i++) {
      const u = x + dx * i;
      const v = z + dz * i;
      if (u < bounds.west || u > bounds.east || v < bounds.north || v > bounds.south) break;
      const floor = this.airFloor(u, v);
      if (floor <= y || floor > highest) continue;
      const seconds = Math.max(dt, ((i - 1) * stride) / speed);
      climb = Math.max(climb, (floor - y) / seconds);
    }
    return y + dt * Math.min(rate, climb);
  }

  // Below flight clearance the nose still needs the same room as on the
  // road. Sweep both the pilot and the leading edge, even on a boosted ride.
  private rollIntoFlight(dt: number, heading: number) {
    const p = this.player;
    const dx = Math.sin(heading),
      dz = -Math.cos(heading);
    const move = dt * this.speed;
    const reach = move + (this.biking ? frontAxle : 0);
    const samples = Math.ceil(reach / 0.3);
    for (let i = 1; i <= samples; i++) {
      const d = (reach * i) / samples;
      const x = p.x + dx * d,
        z = p.z + dz * d;
      if (
        !this.clearLanding(x, z, heading, true, true) ||
        (this.canTravel && !this.canTravel({ x, z })) ||
        this.airFloor(x, z) > groundLevel(x, z) + 1.9 ||
        this.crowd?.people.some(
          (person) => !person.tunnel && (person.x - x) ** 2 + (person.z - z) ** 2 < 1,
        )
      ) {
        this.speed = 0;
        return;
      }
    }
    const x = p.x + dx * move,
      z = p.z + dz * move;
    // The first centimetres of climb are relative to the road. Carry
    // its uphill component, without snapping over a step or a ledge.
    const rise = groundLevel(x, z) - groundLevel(p.x, p.z);
    if (rise > move * 0.25) {
      this.speed = 0;
      return;
    }
    if (rise > 0) this.flightY = Math.min(flightCeiling, this.height + rise);
    p.x = x;
    p.z = z;
    // Old saves identify a launch below the flight floor by the position
    // directly underneath it. Keep that point current until we are clear.
    this.takeoff = { ...p };
  }

  private fly(dt: number, lateral: number, forward: number, fast: boolean, lift: number) {
    const p = this.player;
    const strength = Math.min(1, Math.hypot(lateral, forward));
    const heading = this.view + Math.atan2(lateral, forward);
    const speed = strength * (fast ? 86 : 26);
    if (this.launchSpeed !== undefined) {
      if (this.manualView <= 0) this.pitch = approach(this.pitch, 0.42, dt * 1.1);
      this.launchSpeed = Math.min(21, this.launchSpeed + 42 * dt);
      this.flightY = Math.min(flightCeiling, this.height + dt * this.launchSpeed);
      this.speed = Math.min(this.speed, speed);
      if (this.speed > 0) {
        p.yaw += angleDiff(heading, p.yaw) * (1 - Math.exp(-dt * 9));
        this.rollIntoFlight(dt, heading);
      }
      const floor = this.airFloor(p.x, p.z);
      if (this.height >= floor || this.height >= flightCeiling) this.launchSpeed = undefined;
      return -1;
    }
    if (strength) p.yaw += angleDiff(heading, p.yaw) * (1 - Math.exp(-dt * 9));
    const y = this.height;
    if (lift) this.launchTarget = 0;
    let ascent = lift
      ? y + lift * dt * (fast ? 60 : 17)
      : this.launchTarget > y
        ? approach(
            y,
            this.launchTarget,
            dt * (this.biking ? 18 : Math.min(22, Math.sqrt(88 * (this.launchTarget - y)))),
          )
        : y;
    let x = p.x,
      z = p.z;
    const step = speed * dt;
    // Recompute every step so steering, hovering or explicit vertical
    // controls immediately take over. Keep the wall check for taller roofs.
    if (step && !lift && !this.canTravel && y < flightCeiling)
      ascent = Math.max(ascent, this.climbAhead(heading, speed, dt, fast ? 60 : 24));
    if (ascent >= this.launchTarget) this.launchTarget = 0;
    if (step) {
      x = clamp(p.x + Math.sin(heading) * step, bounds.west, bounds.east);
      z = clamp(p.z - Math.cos(heading) * step, bounds.north, bounds.south);
    } else if (ascent !== y && !this.preciseApproach()) {
      // Lead a vertical input by about six degrees once clear of the surface.
      // Use actual altitude change so hovering, a ceiling or a wall never
      // translates the pilot. Explicit steering always takes precedence.
      const nextY = clamp(ascent, this.airFloor(x, z), flightCeiling);
      const drift = Math.min(0.11 * Math.abs(nextY - y), 2.6 * dt);
      const nx = x + Math.sin(p.yaw) * drift;
      const nz = z - Math.cos(p.yaw) * drift;
      if (
        drift &&
        this.clearLanding(nx, nz, p.yaw, true, true) &&
        this.airFloor(nx, nz) <= Math.min(y, nextY)
      ) {
        x = nx;
        z = nz;
      }
    }
    if (this.canTravel && !this.canTravel({ x, z })) {
      x = p.x;
      z = p.z;
    }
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
        this.beginLanding();
      }
    }
    return -1;
  }

  interact() {
    if (this.onRoof) return "请先从屋顶腾云离开";
    if (this.onBridge) return "请先走下" + this.bridgeName;
    if (this.biking) return this.toggleBike();
    if (this.flying) return "请先降落再上车";
    if (this.boating) return "请先靠岸再上车";
    if (!this.driving) {
      if (!this.canEnter) return "先靠近红色汽车";
      this.driving = true;
    } else {
      if (Math.abs(this.speed) > 1) return "请先刹车停稳";
      const a = this.car.yaw;
      const exit = this.exitPoint(this.car, a, true);
      if (!exit) return "请换个位置停车";
      this.player = { ...exit, yaw: a };
      this.onOverpass = inPassage(exit.x, exit.z);
      this.driving = this.hoodView = false;
    }
    this.drive.reset();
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
    this.passengerY = undefined;
    this.cancelFlight();
    this.biking = this.boosted = false;
    this.boatY = undefined;
    this.takeoff = { ...spawn.player };
    this.onOverpass = false;
    this.player = { ...spawn.player };
    this.car = { ...spawn.car };
    this.driving = this.hoodView = false;
    this.drive.reset();
    this.speed = this.steer = this.stride = this.wheel = 0;
    this.recenter();
    // Invalidate the previous approach on the first frame back at the gate.
    this.relocations++;
  }

  private onOuting = false;

  // A temporary event borrows the controls and the world, never the tour.
  // Keep even a mid-glide landing target. Restoring a disk save would have
  // to validate it against traffic that has moved since the event started.
  suspendTrip() {
    const trip = {
      player: this.player,
      car: this.car,
      driving: this.driving,
      biking: this.biking,
      boosted: this.boosted,
      boatY: this.boatY,
      fallSpeed: this.fallSpeed,
      resumeWing: this.resumeWing,
      flightTilt: this.flightTilt,
      glideRight: this.glideRight,
      glideForward: this.glideForward,
      flightY: this.flightY,
      launchTarget: this.launchTarget,
      launchSpeed: this.launchSpeed,
      approachPoint: this.approachPoint,
      inflation: this.inflation,
      takeoff: this.takeoff,
      firstPerson: this.firstPerson,
      hoodView: this.hoodView,
      storey: this.storey,
      roofY: this.roofY,
      stride: this.stride,
      wheel: this.wheel,
      view: this.view,
      pitch: this.pitch,
      manualView: this.manualView,
      arrivalView: this.arrivalView,
      visited: this.visited,
      onOverpass: this.onOverpass,
      bridge: this.bridge,
      daylight: this.daylight,
      outfit: this.outfit,
    };
    this.onOuting = true;
    this.reset();
    return () => {
      // Ground vehicles wait with the brake on. A moving vehicle would drive
      // straight through the place where the player expects to return.
      this.reset();
      Object.assign(this, trip);
      this.onOuting = false;
    };
  }

  snapshot(): SaveData {
    const target = Math.min(flightCeiling, this.launchTarget);
    return {
      version: 1,
      ...(this.outfit !== egret ? { outfit: this.outfit } : {}),
      ...(this.daylight ? { daylight: this.daylight } : {}),
      ...(this.biking ? { biking: true } : {}),
      ...(this.falling && this.resumeWing ? { resumeWing: true } : {}),
      ...(this.firstPerson ? { firstPerson: true } : {}),
      ...(this.hoodView && this.driving ? { hoodView: true as const } : {}),
      ...(this.boating ? { boating: true } : {}),
      ...(this.roofY !== undefined ? { rooftop: true } : {}),
      ...(this.storey === 2 || this.storey === 3 ? { walkLevel: this.storey } : {}),
      ...(this.bridge ? { bridgeId: this.bridge.id } : {}),
      ...(this.falling ? { fallSpeed: this.fallSpeed, canopyProgress: this.inflation } : {}),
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
      player: { ...this.player },
      car: { ...this.car },
      driving: this.driving,
      view: this.view,
      pitch: this.pitch,
      visited: [...this.visited],
    };
  }
  // Only move blocked dry-land saves in a lot whose footprint has changed.
  // Other invalid positions keep the existing validation and recovery rules.
  private rebuilt({ x, z }: Point) {
    return (
      this.areas.some(
        (a) => a.rebuilt && inside(a.outline, x, z) && !a.holes?.some((h) => inside(h, x, z)),
      ) && waterHeight(x, z) === undefined
    );
  }
  // Interior barriers are storey-specific and excluded from solid().
  // A legacy save on the old apron can now intersect a column or handrail.
  private inNewBarrier({ x, z }: Point) {
    if (!this.walks?.nearby(x, z)) return false;
    const y = this.walks.sample(x, z)?.y ?? groundLevel(x, z);
    return this.walks.blocked(x, z, y + 0.04, y + 1.78, 0.34);
  }
  restore(saved: SaveData) {
    this.reset();
    this.visited = new Set(saved.visited);
    this.driving = true;
    if (this.blocked(saved.car.x, saved.car.z, saved.car.yaw)) {
      // The new tide line can cover the nose of a car whose centre is dry.
      // Move only a previously dry, otherwise unobstructed car back onto sand.
      const { x, z, yaw } = saved.car;
      let flooded = false;
      const clear = [-1.18, 0, 1.18].every((offset) => {
        const u = x + Math.sin(yaw) * offset;
        const v = z - Math.cos(yaw) * offset;
        const wet = !inside(map.land, u, v);
        // Each disc must be either newly flooded or still on dry land.
        if (wet !== changedBeach(u, v)) return false;
        flooded ||= wet;
        return !this.collides(u, v, 1.05, 0, true);
      });
      const avoid = saved.driving || saved.flightY !== undefined ? undefined : saved.player;
      const parked =
        ((flooded && clear) ||
          this.rebuilt(saved.car) ||
          [-1.18, 0, 1.18].some((d) =>
            this.walks?.sample(x + d * Math.sin(yaw), z - d * Math.cos(yaw)),
          )) &&
        this.landing(saved.car, yaw, true, false, avoid);
      if (!parked) {
        this.reset();
        return;
      }
      saved = { ...saved, car: parked };
    }
    this.car = { ...saved.car };
    this.driving = saved.driving;
    if (saved.bridgeId && saved.onOverpass && saved.flightY === undefined) {
      const { x, z } = saved.player;
      const deck = this.bridges?.sample(x, z, undefined, saved.bridgeId);
      if (deck) {
        this.player = { ...saved.player };
        this.standOnBridge(deck);
        this.view = saved.view;
        this.pitch = saved.pitch;
        this.outfit = saved.outfit ?? egret;
        this.daylight = saved.daylight ?? 0;
        return;
      }
      // A removed span cannot leave a player suspended above open water.
      saved = {
        ...saved,
        onOverpass: undefined,
        bridgeId: undefined,
        boating: waterHeight(x, z) !== undefined,
      };
    }
    if (saved.rooftop && saved.flightY === undefined) {
      const { x, z, yaw } = saved.player;
      const roof = this.roofSupport(x, z);
      if (roof !== undefined) {
        this.player = { ...saved.player };
        this.roofY = roof;
        this.view = saved.view;
        this.pitch = saved.pitch;
        this.outfit = saved.outfit ?? egret;
        this.daylight = saved.daylight ?? 0;
        return;
      }
      // A replaced model can remove a roof. Keep progress and choose a safe
      // street nearby instead of keeping a stale airborne elevation.
      const player = this.landing(saved.player, yaw, true, true);
      if (player) saved = { ...saved, player, rooftop: undefined };
      else return;
    }
    // A moved hull, rail, shelter or building may occupy a previously valid save.
    // Put the player on the nearest walkable surface and keep their progress.
    if (
      !saved.driving &&
      saved.flightY === undefined &&
      (mooringBlocked(saved.player.x, saved.player.z, 0.34) ||
        (!saved.boating &&
          this.rebuilt(saved.player) &&
          (this.solid(saved.player.x, saved.player.z, 0.34) ||
            (!saved.walkLevel && this.inNewBarrier(saved.player)))))
    ) {
      const player = this.landing(saved.player, saved.player.yaw, true);
      if (player) saved = { ...saved, player, boating: false, biking: false, firstPerson: false };
    }
    if (!saved.driving && saved.flightY === undefined && !saved.boating) {
      const { x, z } = saved.player;
      const support = this.walks?.sample(x, z, saved.walkLevel);
      // A floor hint never supplies height or opens a wall. Re-query the
      // current mesh schedule, including the interior stair landings.
      if (
        (saved.walkLevel && !support) ||
        (support && this.walks!.blocked(x, z, support.y + 0.04, support.y + 1.78, 0.34))
      ) {
        this.reset();
        return;
      }
      // Older saves can have a motorcycle on a formerly flat doorstep.
      if (support && saved.biking) saved = { ...saved, biking: false, firstPerson: false };
      this.storey = support?.floor ?? 0;
    }
    const insideTunnel = inPassage(saved.player.x, saved.player.z) && !saved.onOverpass;
    const onFootbridge =
      !!saved.onOverpass &&
      !saved.biking &&
      !saved.driving &&
      saved.flightY === undefined &&
      !!this.footbridge?.deck(saved.player.x, saved.player.z);
    const surface = waterHeight(saved.player.x, saved.player.z);
    if (
      !saved.driving &&
      saved.flightY === undefined &&
      (surface !== undefined) !== !!saved.boating &&
      changedBeach(saved.player.x, saved.player.z)
    ) {
      saved = { ...saved, boating: surface !== undefined, biking: false, firstPerson: false };
    }
    if (
      surface !== undefined &&
      !saved.boating &&
      !saved.driving &&
      saved.flightY === undefined &&
      (wasOnOldDock(saved.player.x, saved.player.z) || wasInletSpur(saved.player.x, saved.player.z))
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
      !onFootbridge &&
      ((surface !== undefined) !== !!saved.boating ||
        this.blocked(saved.player.x, saved.player.z, saved.player.yaw))
    ) {
      this.reset();
      return;
    }
    this.player = { ...saved.player };
    this.boatY = saved.boating ? surface : undefined;
    // Older saves kept the motorcycle equipped throughout the descent.
    this.biking = !!saved.biking && saved.fallSpeed === undefined;
    this.firstPerson = !!saved.firstPerson;
    this.hoodView = this.driving && saved.hoodView === true;
    this.outfit = saved.outfit ?? egret;
    this.daylight = saved.daylight ?? 0;
    this.onOverpass =
      onFootbridge || (!!saved.onOverpass && inPassage(saved.player.x, saved.player.z));
    if (saved.flightY !== undefined) {
      const water = saved.fallSpeed === undefined ? undefined : this.waterBelow();
      const { x, z } = this.player;
      const floor = this.airFloor(x, z);
      // A glide to shore may cross open water. Recheck the destination against
      // the current geometry before resuming, and recompute if it has changed.
      const destination = saved.approachPoint;
      let land: Point | undefined;
      if (saved.fallSpeed !== undefined) {
        const roof =
          saved.rooftop && destination ? this.roofSupport(destination.x, destination.z) : undefined;
        const deck =
          saved.bridgeId && destination
            ? this.bridgeLanding(destination.x, destination.z)
            : undefined;
        if (destination && deck && deck.id === saved.bridgeId && saved.flightY >= deck.y) {
          this.bridge = deck;
          land = { ...destination };
        } else if (destination && roof !== undefined && saved.flightY >= roof) {
          this.roofY = roof;
          land = { ...destination };
        } else if (
          destination &&
          this.clearLanding(destination.x, destination.z, saved.view, true, true)
        )
          land = { ...destination };
        else if (water === undefined || destination)
          land = this.landing(this.player, saved.view, true, true);
      }
      const surface = this.bridge?.y ?? waterHeight(x, z) ?? groundLevel(x, z);
      const starting =
        saved.fallSpeed === undefined &&
        saved.takeoff?.x === x &&
        saved.takeoff.z === z &&
        saved.flightY < floor &&
        saved.flightY >= surface;
      this.flightY = Math.max(saved.flightY, land || starting ? surface : (water ?? floor));
      if (land || water !== undefined) {
        this.approachPoint = land;
        this.fallSpeed = saved.fallSpeed;
        this.resumeWing = !!(saved.resumeWing || saved.biking);
      }
      if (starting) this.launchSpeed = 0;
      this.launchTarget = saved.launchTarget ?? (starting ? floor + 16 : 0);
      this.inflation = this.falling ? (saved.canopyProgress ?? 1) : 0;
      this.firstPerson = saved.firstPerson === true;
      const start = saved.takeoff;
      this.takeoff = (start &&
        (this.bridgeLanding(start.x, start.z) ||
        this.roofSupport(start.x, start.z) !== undefined ||
        (waterHeight(start.x, start.z) !== undefined && !this.blocked(start.x, start.z, start.yaw))
          ? { ...start }
          : this.landing(start, start.yaw, true))) ??
        this.landing(this.player, this.player.yaw, true) ?? { ...spawn.player };
    }
    this.view = saved.view;
    this.pitch = saved.pitch;
    if (savedPlazaView(this)) this.arrivalView = { ...this.player };
  }

  // A guided walk ends where the player actually stopped. Once braking
  // finishes, turn towards the exhibit without relocating the walker.
  faceArrival(lookAt: Point, offset: number, pitch: number) {
    if (this.walkingOnGround && !this.underground && this.manualView <= 0)
      this.arrivalView = { lookAt, offset, pitch };
  }
  private resumeView(dt: number, moving: boolean) {
    if (!this.arrivalView) return;
    if (this.manualView > 0) this.arrivalView = false;
    else if (this.arrivalView !== true && "lookAt" in this.arrivalView) {
      if (moving || !this.walkingOnGround || this.underground) {
        this.arrivalView = true;
        return;
      }
      if (Math.abs(this.speed) > 0.1) return;
      const { lookAt, offset, pitch } = this.arrivalView;
      const yaw = Math.atan2(lookAt.x - this.player.x, this.player.z - lookAt.z) - offset;
      const turn = (a: number) => {
        const delta = angleDiff(yaw, a);
        return Math.abs(delta) < 0.002
          ? yaw
          : a + clamp(delta * (1 - Math.exp(-dt * 6)), -dt * 2.65, dt * 2.65);
      };
      this.view = turn(this.view);
      this.player.yaw = turn(this.player.yaw);
      this.pitch = approach(this.pitch, pitch, dt * 0.42);
      if (this.view === yaw && this.player.yaw === yaw && this.pitch === pitch)
        this.arrivalView = { ...this.player };
    } else if (Math.abs(this.speed) > 0.1) {
      // Keep a framed walk-in steady for the first step. Turning away or
      // leaving the spot releases it, even if the player comes straight back.
      const origin = this.arrivalView;
      if (origin !== true) {
        if (
          distance(this.player, origin) < 0.85 &&
          Math.abs(angleDiff(this.player.yaw, origin.yaw)) < 0.45
        )
          return;
        this.arrivalView = true;
      }
      const pitch = this.driving || this.boating || this.biking ? 0.16 : 0.025;
      this.pitch = approach(this.pitch, pitch, dt * 0.78);
      if (this.pitch === pitch) this.arrivalView = false;
    }
  }
  tick(dt: number, lateral: number, forward: number, sprint: boolean, brake: boolean, lift = 0) {
    this.crowd?.step(dt, this);
    this.boosted =
      this.launchSpeed === undefined &&
      !this.falling &&
      sprint &&
      Math.hypot(forward, lateral) > 0.1;
    if (this.falling) {
      this.inflation = Math.min(1, this.inflation + dt / 0.9);
      // Ease back from a vertical aerial view before switching to the ground camera.
      this.manualView -= dt;
      if (this.manualView <= 0 && !this.firstPerson)
        this.pitch = approach(this.pitch, 0.27, dt * 0.72);
    } else if (this.inflation > 0) {
      this.inflation = this.driving ? 0 : Math.max(0, this.inflation - dt / 0.76);
      if (this.manualView <= 0)
        this.pitch = approach(this.pitch, this.biking || this.boating ? 0.16 : 0.025, dt * 0.65);
    }
    if (this.flying) {
      const y = this.height;
      const stamp = this.falling
        ? this.descend(dt, lateral, forward)
        : this.fly(dt, lateral, forward, sprint, lift);
      if (this.flying && dt > 0) {
        // Measure actual vertical motion so the nose levels off at a ceiling
        // or over a roof even with the climb or descent control still held.
        const climb = (this.height - y) / dt;
        const target = this.falling
          ? (-0.085 * this.canopy - 0.21 * this.glideForward) *
            Math.min(1, this.touchdownClearance / 3)
          : 0.21 * Math.tanh(climb / 15);
        this.flightTilt += (target - this.flightTilt) * (1 - Math.exp(-6.5 * dt));
      }
      return stamp;
    }
    this.resumeView(dt, !!(lateral || forward));
    const actor = this.subject;
    let heading = actor.yaw,
      requested = 0;
    const previousYaw = heading;
    const previousSpeed = this.speed;
    if (this.driving) {
      const v = this.speed;
      const drag = brake ? 21 : forward === 0 ? 4.6 : 0;
      // Resolve gravity along the chassis. Regenerative braking holds
      // the car at rest on steep slopes, including when reversing uphill.
      const grade = clamp(this.groundGrade(heading), -0.32, 0.32);
      const gravity = (9.81 * grade) / Math.hypot(1, grade);
      this.speed = drag
        ? approach(v, 0, dt * (drag + Math.sign(v) * gravity))
        : clamp(v + dt * (forward * (forward * v < 0 ? 15 : 8.4) - gravity), -7.5, 23);
      this.steer = approach(this.steer, lateral, dt * 4.1);
      const change = this.steer * clamp(this.speed / 5, -1, 1) * dt * 1.72;
      if (!this.blocked(actor.x, actor.z, actor.yaw + change)) actor.yaw += change;
      heading = actor.yaw;
      // A car-mounted camera turns with the chassis, including during a free look.
      if (this.hoodView) this.view += heading - previousYaw;
      this.manualView -= dt;
      if (this.manualView <= 0 && Math.abs(this.speed) > 0.1) {
        this.view += angleDiff(heading, this.view) * (1 - Math.exp(-dt * 5));
      }
    } else {
      const strength = Math.min(1, Math.hypot(lateral, forward));
      // Leave room to stop in a doorway or turn into a narrow aisle.
      // Existing stairs already get a grade-dependent speed below.
      const support = strength && this.footSupport;
      const room =
        support &&
        support.floor &&
        !support.deck.count &&
        this.walks?.roomAt(actor.x, actor.z, support.y);
      const limit = this.boating
        ? sprint
          ? 15
          : 7
        : this.biking
          ? sprint
            ? 39
            : 16
          : room && !room.openAir
            ? sprint
              ? 4.35
              : 2.15
            : footSpeed(sprint);
      if (strength > 0) {
        heading = this.view + Math.atan2(lateral, forward);
        actor.yaw += angleDiff(heading, actor.yaw) * (1 - Math.exp(-dt * 17));
      }
      // Use actual input direction for sidesteps. Uphill costs more
      // effort, while a steep descent calls for shorter, careful steps.
      const grade = strength ? this.groundGrade(heading) : 0;
      const effort = this.biking
        ? clamp(1 - grade * 0.55, 0.75, 1.055)
        : clamp(1 - grade * 1.65 - Math.max(0, -grade - 0.05) * 3.1, 0.5, 1.07);
      requested = strength * limit * effort;
      this.speed = approach(this.speed, requested, dt * 29);
    }
    const stamp = this.travel(dt, heading, requested);
    if (this.driving)
      this.drive.step(dt, previousSpeed, this.speed, actor.yaw - previousYaw, brake);
    // A fractional step after a collision can still fit inside the gap.
    // Keep the exhaust idle until the rider actually starts moving.
    else if (this.speed < 0.1) this.boosted = false;
    return stamp;
  }
  // Use the same two contact samples as the vehicle mesh. The grade of
  // the hills over a tunnel and under a roof is unrelated to the rider.
  groundGrade(heading: number) {
    if (this.flying || this.underground || this.onRoof || this.boating) return 0;
    const { x, z } = this.subject;
    const span = this.bridge?.span;
    if (span) return span.grade * (span.ux * Math.sin(heading) - span.uz * Math.cos(heading));
    if (this.onFootbridge) return this.footbridge!.grade(x, z, heading);
    const deck = this.footSupport?.deck;
    if (deck)
      return deck.count
        ? ((deck.c * Math.cos(heading) - deck.s * Math.sin(heading)) * deck.rise) / deck.run
        : 0;
    if (dockHeight(x, z) !== undefined) return 0;
    return slopeAlong(x, z, heading);
  }
  // Clip the front wheel's path in the parked car's frame. An endpoint
  // test alone can skip a corner, especially on longer mobile frames.
  private parkedContact(u: number, v: number, step: number) {
    const dx = this.player.x + frontAxle * u - this.car.x;
    const dz = this.player.z + frontAxle * v - this.car.z;
    if (this.underground || Math.max(Math.abs(dx), Math.abs(dz)) > carRadius + step) return;
    const c = Math.cos(this.car.yaw),
      s = Math.sin(this.car.yaw);
    const interval = (start: number, rate: number, half: number): [number, number] => {
      if (!rate) return Math.abs(start) < half ? [-Infinity, Infinity] : [Infinity, -Infinity];
      const a = (-half - start) / rate,
        b = (half - start) / rate;
      return a < b ? [a, b] : [b, a];
    };
    const [side, leaveSide] = interval(dx * c + dz * s, u * c + v * s, carHalfWidth);
    const [end, leaveEnd] = interval(dx * s - dz * c, u * s - v * c, carHalfLength);
    const hit = Math.max(side, end);
    // A turn or an old save may already overlap. Allow steering out.
    if (hit < 0 || hit >= Math.min(step, leaveSide, leaveEnd)) return;
    return { hit, side: side > end, c, s };
  }
  private moveBike(heading: number, step: number, requested: number) {
    const p = this.player;
    const u = Math.sin(heading),
      v = -Math.cos(heading);
    // The front axle sits 78 cm ahead of the pivot. Probe in the direction
    // of travel so a rider can turn out of a tight spot, even from an old save.
    const blocked = (x: number, z: number) =>
      this.blocked(x, z, p.yaw) || this.blocked(x + frontAxle * u, z + frontAxle * v, p.yaw);
    const car = this.parkedContact(u, v, step);
    const x = p.x + u * step,
      z = p.z + v * step;
    if (!car && !blocked(x, z)) {
      p.x = x;
      p.z = z;
      return;
    }
    // Limit the throttle to the component along the wall. Projecting the
    // remaining speed again each frame would brake even a shallow graze.
    const slide = (a: number, b: number) => {
      const dot = a * u + b * v;
      const speed = Math.min(this.speed, Math.abs(dot) * requested);
      if (speed < 0.01) return false;
      const d = (Math.sign(dot) * step * speed) / this.speed;
      const x = p.x + a * d,
        z = p.z + b * d;
      if (blocked(x, z)) return false;
      p.x = x;
      p.z = z;
      this.speed = speed;
      return true;
    };
    if (car) {
      // Glide along the doors, but stop at either bumper.
      if (car.side && slide(car.s, -car.c)) return;
    } else {
      const below = this.underground;
      const angle = below ? -tunnelYaw : mooringBlocked(x, z, 0.34) ? platformHeading : 0;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      if (slide(c, s) || (!below && slide(s, -c))) return;
    }
    // Close the last fraction of a fast step. Otherwise the next frame
    // sees an open gap, accelerates again and flashes the exhaust.
    let lo = 0,
      hi = car?.hit ?? step;
    while (hi - lo > 0.0001) {
      const d = (lo + hi) / 2;
      if (blocked(p.x + d * u, p.z + d * v)) hi = d;
      else lo = d;
    }
    p.x += lo * u;
    p.z += lo * v;
    this.speed = 0;
  }
  // Shared by a real substep and the optional walking guide. An absent
  // support is open ground. Null means an impassable wall or drop.
  stepSupport(x: number, z: number, before: Support | undefined, y: number, r: number) {
    const walks = this.walks!;
    const after = walks.sample(x, z, before?.floor, y) ?? walks.sample(x, z);
    // A slab may continue under an enclosed first flight. Check the support
    // that the next frame and a restored save will actually select there.
    const actual = after && walks.sample(x, z, after.floor);
    const next = actual?.y ?? this.kerbHeight?.(x, z) ?? groundLevel(x, z);
    if ((before || after) && Math.abs(y - next) > 0.245) return null;
    if (walks.blocked(x, z, next + 0.04, next + 1.78, r)) return null;
    return actual;
  }
  private walkingLevel(x: number, z: number): Floor | undefined {
    const before = this.footSupport;
    const after = this.stepSupport(x, z, before, before?.y ?? this.height, 0.34);
    if (after !== null) return after?.floor ?? 0;
  }
  private walkStep(dx: number, dz: number) {
    const p = this.player;
    const tryMove = (x: number, z: number) => {
      if (this.blocked(x, z, p.yaw)) return false;
      const floor = this.walkingLevel(x, z);
      if (floor === undefined) return false;
      p.x = x;
      p.z = z;
      this.storey = floor;
      return true;
    };
    // A slow frame must not skip a narrow tread, rail or threshold.
    const n = Math.ceil(Math.hypot(dx, dz) / 0.12);
    dx /= n;
    dz /= n;
    for (let i = 0; i < n; i++) {
      if (tryMove(p.x + dx, p.z + dz)) continue;
      // Slide along the actual stair or room. World axes can pull a
      // head-on walker sideways along a rotated railing or glass door.
      const deck = this.footSupport?.deck;
      const c = deck?.c ?? 1,
        s = deck?.s ?? 0;
      const u = dx * c - dz * s,
        v = dx * s + dz * c;
      if (Math.abs(u) > 1e-8 && tryMove(p.x + u * c, p.z - u * s)) continue;
      if (Math.abs(v) > 1e-8 && tryMove(p.x + v * s, p.z + v * c)) continue;
      this.speed = 0;
      break;
    }
  }
  private travel(dt: number, heading: number, requested: number) {
    const actor = this.subject;
    const below = this.underground;
    const slope = this.groundGrade(heading);
    const step = (this.speed * dt) / Math.hypot(1, slope);
    const dx = Math.sin(heading) * step,
      dz = -Math.cos(heading) * step;
    const oldX = actor.x,
      oldZ = actor.z;
    if (this.canTravel && !this.canTravel({ x: actor.x + dx, z: actor.z + dz })) {
      this.speed = this.stride = 0;
      return -1;
    }
    if (this.onRoof) {
      if (!step) {
        this.stride = 0;
        return -1;
      }
      // Small substeps keep a sprint from jumping across an eave or gap.
      const n = Math.ceil(Math.abs(step) / 0.16);
      for (let i = 0; i < n; i++) {
        const x = actor.x + dx / n,
          z = actor.z + dz / n;
        const y = this.roofSupport(x, z);
        if (y === undefined || Math.abs(y - this.roofY!) > 0.3) {
          this.speed = 0;
          break;
        }
        actor.x = x;
        actor.z = z;
        this.roofY = y;
      }
      this.stride += Math.hypot(actor.x - oldX, actor.z - oldZ) * 2.48;
      return -1;
    }
    // Walk through an open end, stay between the rails even on the bend,
    // and hand off to the ground only at the opposite landing or on return.
    // A car, bike or pedestrian already on the lower road keeps that level.
    if (!step && this.onBridge) {
      this.stride = 0;
      return -1;
    }
    if (
      this.bridges &&
      !this.onFootbridge &&
      !this.driving &&
      !this.biking &&
      !this.boating &&
      step
    ) {
      const move = this.bridges.step(actor, dx, dz, this.bridge);
      if (move) {
        const hit = move.deck
          ? this.busAt?.(move.x, move.z, 0.34, move.deck.y - terrainHeight(move.x, move.z))
          : this.blocked(move.x, move.z, actor.yaw);
        if (hit) {
          this.speed = 0;
          return -1;
        }
        actor.x = move.x;
        actor.z = move.z;
        this.bridge = move.deck;
        this.onOverpass = !!move.deck;
        this.stride += 2.48 * Math.hypot(actor.x - oldX, actor.z - oldZ) * Math.hypot(1, slope);
        return this.discover();
      }
    }
    if (this.footbridge && !this.driving && !this.biking && !this.boating && step) {
      const move = this.footbridge.step(actor, dx, dz, this.onFootbridge);
      if (move) {
        if (!move.above && this.blocked(move.x, move.z, actor.yaw)) {
          this.speed = 0;
          return -1;
        }
        actor.x = move.x;
        actor.z = move.z;
        this.onOverpass = move.above;
        this.stride += 2.48 * Math.hypot(actor.x - oldX, actor.z - oldZ) * Math.hypot(1, slope);
        return this.discover();
      }
    }
    if (this.biking && step > 0) this.moveBike(heading, step, requested);
    else if (
      step &&
      !below &&
      !this.driving &&
      !this.biking &&
      !this.boating &&
      this.walks &&
      (this.walks.nearby(oldX, oldZ) || this.walks.nearby(oldX + dx, oldZ + dz))
    ) {
      this.walkStep(dx, dz);
    } else if (!this.blocked(actor.x + dx, actor.z + dz, actor.yaw)) {
      actor.x += dx;
      actor.z += dz;
    } else if (this.driving) this.speed = 0;
    else if (below && inPassage(actor.x + dx, tunnelZ(actor.x + dx))) {
      // Follow the diagonal passage wall on foot without crossing the vault.
      const z = tunnelZ(actor.x + dx);
      actor.x += dx;
      actor.z = clamp(actor.z + dz, z - tunnelClearance, z + tunnelClearance);
    } else if (mooringBlocked(actor.x + dx, actor.z + dz, 0.34)) {
      // Slide along the rotated deck axes. Splitting by world X/Z would
      // push a player sideways when walking straight into a rail or hull.
      const c = Math.cos(platformHeading),
        s = Math.sin(platformHeading);
      const along = dx * c + dz * s,
        out = dx * s - dz * c;
      if (
        Math.abs(along) > 1e-8 &&
        !this.blocked(actor.x + c * along, actor.z + s * along, actor.yaw)
      ) {
        actor.x += c * along;
        actor.z += s * along;
      } else if (
        Math.abs(out) > 1e-8 &&
        !this.blocked(actor.x + s * out, actor.z - c * out, actor.yaw)
      ) {
        actor.x += s * out;
        actor.z -= c * out;
      }
    } else if (!this.blocked(actor.x + dx, actor.z, actor.yaw)) actor.x += dx;
    else if (!this.blocked(actor.x, actor.z + dz, actor.yaw)) actor.z += dz;
    // A held stick can still steer out of a stop. Don't store throttle
    // against a wall, or slow a genuine slide along it on every substep.
    if (step > 0 && Math.hypot(actor.x - oldX, actor.z - oldZ) < step * 1e-6) this.speed = 0;
    this.crowd?.contact(this, oldX, oldZ);
    if (!this.driving) {
      const enteredPortal = oldX < -198.4 || oldX > 805.4;
      this.onOverpass = inPassage(actor.x, actor.z) && !below && !enteredPortal;
      const water = this.underground ? undefined : waterHeight(actor.x, actor.z);
      if (this.boatY !== water) {
        this.boatY = water;
        this.inflation = 0;
        this.biking = this.firstPerson = false;
        this.pitch = water !== undefined ? 0.16 : 0.025;
        this.stride = 0;
        this.relocations++;
        if (!this.boating) this.speed = Math.min(10, this.speed);
      }
    }
    const travel = Math.hypot(actor.x - oldX, actor.z - oldZ) * Math.hypot(1, slope);
    if (this.driving) this.wheel += (travel * Math.sign(this.speed)) / 0.38;
    // At sprint speed lengthen each step instead of doubling the footfall rate.
    else if (!this.boating && !this.biking && travel > 0)
      this.stride += travel * (2.48 - clamp(this.speed - 4.35, 0, 5.65) * 0.18);
    else this.stride = 0;
    return this.discover();
  }
  private discover() {
    if (this.onOuting) return -1;
    const i = this.nearest();
    if (stops[i] && !this.visited.has(i) && this.landmarkDistance(i) < stampRadius(i)) {
      this.visited.add(i);
      return i;
    }
    return -1;
  }
}
