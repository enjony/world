import { stops, bounds } from "./landmarks";

type Position = { x: number; z: number };
type Pose = Position & { yaw: number };
export const flightCeiling = 650;
export const orbitLimit = 1.56;
export const fallLimit = 76;
export interface SaveData {
  version: 1;
  player: Pose;
  car: Pose;
  driving: boolean;
  boating?: boolean;
  biking?: boolean;
  // Only a go-around can restore the previous powered mode.
  resumeWing?: boolean;
  rooftop?: boolean;
  walkLevel?: 2 | 3;
  outfit?: number;
  daylight?: number;
  fallSpeed?: number;
  canopyProgress?: number;
  launchTarget?: number;
  approachPoint?: Position;
  onOverpass?: boolean;
  // Identify the span at multi-level crossings. Never trust a saved deck height.
  bridgeId?: number;
  flightY?: number;
  takeoff?: Pose;
  firstPerson?: boolean;
  // Keep car views separate. Older clients reject firstPerson in a car.
  hoodView?: true;
  view: number;
  pitch: number;
  visited: number[];
}
export interface SaveRecord {
  revision: number;
  state: SaveData | null;
}

function position(p: unknown): p is Position {
  if (!p || typeof p !== "object") return false;
  const pos = p as Position;
  return (
    Number.isFinite(pos.x) &&
    pos.x >= bounds.west &&
    pos.x <= bounds.east &&
    Number.isFinite(pos.z) &&
    pos.z >= bounds.north &&
    pos.z <= bounds.south
  );
}

function pose(p: unknown): p is Pose {
  return position(p) && "yaw" in p && Number.isFinite(p.yaw);
}

export function isSaveData(input: unknown): input is SaveData {
  if (!input || typeof input !== "object") return false;
  const s = input as SaveData;
  return (
    s.version === 1 &&
    pose(s.player) &&
    pose(s.car) &&
    typeof s.driving === "boolean" &&
    (s.biking === undefined ||
      (typeof s.biking === "boolean" && (!s.biking || (!s.boating && !s.driving)))) &&
    (s.walkLevel === undefined ||
      ((s.walkLevel === 2 || s.walkLevel === 3) &&
        !s.driving &&
        !s.biking &&
        !s.boating &&
        !s.rooftop &&
        !s.onOverpass &&
        s.bridgeId === undefined &&
        s.flightY === undefined)) &&
    (s.rooftop === undefined ||
      (s.rooftop === true &&
        !s.driving &&
        !s.biking &&
        !s.boating &&
        !s.onOverpass &&
        (s.flightY === undefined ||
          (s.fallSpeed !== undefined && s.approachPoint !== undefined)))) &&
    (s.resumeWing === undefined ||
      (s.resumeWing === true && !s.biking && s.fallSpeed !== undefined)) &&
    (s.outfit === undefined || [0, 1, 2].includes(s.outfit)) &&
    (s.daylight === undefined || [0, 1, 2, 3].includes(s.daylight)) &&
    (s.firstPerson === undefined || typeof s.firstPerson === "boolean") &&
    (s.hoodView === undefined || (s.hoodView === true && s.driving)) &&
    (s.boating === undefined || typeof s.boating === "boolean") &&
    (!s.boating || (!s.driving && !s.onOverpass && s.flightY === undefined)) &&
    (s.fallSpeed === undefined ||
      (s.flightY !== undefined &&
        Number.isFinite(s.fallSpeed) &&
        s.fallSpeed >= 0 &&
        s.fallSpeed <= fallLimit)) &&
    (s.launchTarget === undefined ||
      (s.flightY !== undefined &&
        s.fallSpeed === undefined &&
        Number.isFinite(s.launchTarget) &&
        s.launchTarget > s.flightY &&
        s.launchTarget <= flightCeiling)) &&
    (s.canopyProgress === undefined ||
      (s.fallSpeed !== undefined &&
        Number.isFinite(s.canopyProgress) &&
        s.canopyProgress >= 0 &&
        s.canopyProgress <= 1)) &&
    (s.approachPoint === undefined ||
      (s.fallSpeed !== undefined &&
        position(s.approachPoint) &&
        Math.hypot(s.approachPoint.x - s.player.x, s.approachPoint.z - s.player.z) <= 80.001)) &&
    (s.onOverpass === undefined || typeof s.onOverpass === "boolean") &&
    (s.bridgeId === undefined ||
      (Number.isSafeInteger(s.bridgeId) &&
        s.bridgeId > 0 &&
        !s.biking &&
        !s.boating &&
        !s.driving &&
        !s.rooftop &&
        (s.flightY === undefined
          ? s.onOverpass === true
          : s.fallSpeed !== undefined && s.approachPoint !== undefined))) &&
    Number.isFinite(s.view) &&
    Number.isFinite(s.pitch) &&
    (s.flightY === undefined
      ? (!s.firstPerson || (!s.driving && (!!s.biking || !!s.boating))) &&
        s.takeoff === undefined &&
        s.pitch >= -0.7 &&
        s.pitch <= 0.85
      : !s.driving &&
        !s.onOverpass &&
        (s.takeoff === undefined || pose(s.takeoff)) &&
        (s.firstPerson === undefined || typeof s.firstPerson === "boolean") &&
        Number.isFinite(s.flightY) &&
        // The sea is 15 cm below the map datum during takeoff and final approach.
        s.flightY >= (s.fallSpeed === undefined && s.launchTarget === undefined ? 0 : -0.15) &&
        s.flightY <= flightCeiling &&
        Math.abs(s.pitch) <= orbitLimit) &&
    Array.isArray(s.visited) &&
    s.visited.length <= stops.length &&
    new Set(s.visited).size === s.visited.length &&
    s.visited.every((i) => Number.isInteger(i) && i >= 0 && i < stops.length)
  );
}
