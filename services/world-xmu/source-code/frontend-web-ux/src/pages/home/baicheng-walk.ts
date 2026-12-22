import * as T from "three";
import { road, terrainHeight } from "./relief";
import type { Point } from "./game";

// Both the treads and the collision layer use the same arc-length coordinates.
export const segments = 180,
  stairs = 72;
const edge = 0.82;
export const crest = 15.3,
  paving = 0.023;
const clamp = T.MathUtils.clamp;
export class BaichengWalk {
  readonly id = 308027982;
  readonly curve = new T.CatmullRomCurve3(road(this.id).map(([x, z]) => new T.Vector3(x, 0, z)));
  readonly length = this.curve.getLength();
  private from = terrainHeight(...road(this.id)[0]!);
  private to = terrainHeight(...road(this.id).at(-1)!);
  private samples = Array.from({ length: segments + 1 }, (_, i) =>
    this.curve.getPointAt(i / segments),
  );
  // Ease the first climb under the concrete viaduct. At the seaward end
  // gain clearance quickly above Huandao Road. Both slopes vanish at the crest.
  fraction(t: number) {
    const north = t < 0.5;
    // Let the first nosing sink towards the grade across each sloping pavement.
    const u = Math.max(0, (segments * (north ? t : 1 - t) - 0.62) / (segments / 2 - 0.62));
    return north ? u * (0.8 + u * (1.4 - 1.2 * u)) : u * (1.8 - u * (0.6 + 0.2 * u));
  }
  level(t: number) {
    const h = (t < 0.5 ? this.from : this.to) + paving;
    return h + (crest - h) * this.fraction(t);
  }
  tread(i: number) {
    return this.level((i < stairs ? i + 1 : i) / segments) + 0.012;
  }
  private floor(t: number) {
    const i = clamp(Math.floor(t * segments), 0, segments - 1);
    return i < stairs || i >= segments - stairs ? this.tread(i) : this.level(t);
  }
  // Project onto the nearest chord. Beyond an open end retain a signed
  // station, so a step off the last stair hands control back to the path.
  project(x: number, z: number) {
    if (x < -282 || x > -249 || z < 172 || z > 221) return;
    let best = 10,
      s = 0,
      side = 0,
      ux = 0,
      uz = 0;
    for (let i = 0; i < segments; i++) {
      const a = this.samples[i]!,
        b = this.samples[i + 1]!;
      const dx = x - a.x,
        dz = z - a.z;
      if (Math.abs(dx) > 3.5 || Math.abs(dz) > 3.5) continue;
      const tx = b.x - a.x,
        tz = b.z - a.z,
        l2 = tx * tx + tz * tz;
      const k = (dx * tx + dz * tz) / l2;
      const u = clamp(k, 0, 1),
        ex = dx - tx * u,
        ez = dz - tz * u;
      if (ex * ex + ez * ez >= best) continue;
      best = ex * ex + ez * ez;
      const len = Math.sqrt(l2);
      ux = tx / len;
      uz = tz / len;
      s = i + ((i === 0 && k < 0) || (i === segments - 1 && k > 1) ? k : u);
      side = dz * ux - dx * uz;
    }
    if (best >= 10) return;
    const t = s / segments;
    return { t, side, ux, uz, y: this.floor(clamp(t, 0, 1)) };
  }
  deck(x: number, z: number, limit = edge + 0.04) {
    const p = this.project(x, z);
    if (p && p.t >= 0 && p.t <= 1 && Math.abs(p.side) <= limit) return p;
  }
  obstructs(x: number, z: number, r: number) {
    const p = this.deck(x, z, 1.27 + r);
    return !!p && p.y - terrainHeight(x, z) < (r > 0.6 ? 3.25 : 2.98);
  }
  cameraBlocked(x: number, z: number, y: number) {
    const p = this.project(x, z);
    if (!p) return false;
    if (p.t >= 0 && p.t <= 1 && Math.abs(p.side) < 1.37 && y > p.y - 1.3 && y < p.y + 0.29)
      return true;
    return y > 13.21 && y < 15.98 && z < 178.45 + (-220 - x) * 0.122 && z > 163;
  }
  grade(x: number, z: number, yaw: number) {
    const p = this.deck(x, z);
    if (!p) return 0;
    const a = Math.max(0, p.t - 0.01),
      b = Math.min(1, p.t + 0.01);
    const slope = (this.level(b) - this.level(a)) / ((b - a) * this.length);
    return slope * (p.ux * Math.sin(yaw) - p.uz * Math.cos(yaw));
  }
  // Do not let a pedestrian walk onto a deck from a crossing street below.
  step(start: Point, dx: number, dz: number, above: boolean) {
    const x = start.x + dx,
      z = start.z + dz;
    const next = this.project(x, z);
    if (!next) return;
    if (!above) {
      if (
        next.t < 0 ||
        next.t > 1 ||
        Math.abs(next.side) > edge ||
        Math.min(next.t, 1 - next.t) * this.length > 1.21
      )
        return;
      const old = this.project(start.x, start.z);
      if (!old || (old.t > 0 && old.t < 1)) return;
    }
    const offset = clamp(next.side, -edge, edge) - next.side;
    return { x: x - next.uz * offset, z: z + next.ux * offset, above: next.t >= 0 && next.t <= 1 };
  }
}
