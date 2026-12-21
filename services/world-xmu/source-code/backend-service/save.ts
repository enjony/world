import { stops, bounds } from "./landmarks";

type Pose = { x: number; z: number; yaw: number };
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
  outfit?: number;
  daylight?: number;
  fallSpeed?: number;
  onOverpass?: boolean;
  flightY?: number;
  takeoff?: Pose;
  firstPerson?: boolean;
  view: number;
  pitch: number;
  visited: number[];
}
export interface SaveRecord {
  revision: number;
  state: SaveData | null;
}

function pose(p: unknown): p is Pose {
  if (!p || typeof p !== "object") return false;
  const pos = p as Pose;
  return (
    Number.isFinite(pos.x) &&
    pos.x >= bounds.west &&
    pos.x <= bounds.east &&
    Number.isFinite(pos.z) &&
    pos.z >= bounds.north &&
    pos.z <= bounds.south &&
    Number.isFinite(pos.yaw)
  );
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
    (s.outfit === undefined || [0, 1, 2].includes(s.outfit)) &&
    (s.daylight === undefined || [0, 1, 2, 3].includes(s.daylight)) &&
    (s.firstPerson === undefined || typeof s.firstPerson === "boolean") &&
    (s.boating === undefined || typeof s.boating === "boolean") &&
    (!s.boating || (!s.driving && !s.onOverpass && s.flightY === undefined)) &&
    (s.fallSpeed === undefined ||
      (s.flightY !== undefined &&
        Number.isFinite(s.fallSpeed) &&
        s.fallSpeed >= 0 &&
        s.fallSpeed <= fallLimit)) &&
    (s.onOverpass === undefined || typeof s.onOverpass === "boolean") &&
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
        s.flightY >= (s.fallSpeed === undefined ? 0 : -0.15) &&
        s.flightY <= flightCeiling &&
        Math.abs(s.pitch) <= orbitLimit) &&
    Array.isArray(s.visited) &&
    s.visited.length <= stops.length &&
    new Set(s.visited).size === s.visited.length &&
    s.visited.every((i) => Number.isInteger(i) && i >= 0 && i < stops.length)
  );
}
