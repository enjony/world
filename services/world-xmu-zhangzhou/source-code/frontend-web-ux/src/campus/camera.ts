import type { Site } from "../landmark-sites";
import { angle, clamp } from "../journey";
import { rad, wings, local, type Point } from "../survey";

export type CameraFrame = Point & { y: number; yaw: number; pitch: number; scale: number };
export type Viewport = { left: number; right: number; top: number; bottom: number };
export const north = Math.PI / 2;
export const drawingYaw = Math.PI / 4;
export const drawingPitch = Math.asin(1 / Math.sqrt(3));

// Include the approaches and the wooded banks as well as all the roof corners.
const bounds = [
  ...wings.flatMap((p) =>
    [-1, 1].flatMap((i) => [-1, 1].map((k) => local(p, (i * p.w) / 2, (k * p.d) / 2))),
  ),
  { x: 0, z: 218 },
  { x: -620, z: 201 },
  { x: 789, z: 182 },
  // Extrema of the walkable land raster along the overview bearings.
  { x: -1302, z: -80 },
  { x: 1332, z: -626 },
  { x: 978, z: -1064 },
  { x: -72, z: -1040 },
  { x: 504, z: 196 },
  { x: -696, z: 184 },
];

// All units in metres, radians and CSS pixels. The camera looks down -Z at
// zero yaw. +X points towards the north district in the campus survey.
export class CampusCamera {
  frame: CameraFrame = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.85, scale: 1 };
  cx = 0;
  cy = 0;
  min = 0.05;
  private width = 1;
  private height = 1;
  private viewWidth = 1;
  private viewHeight = 1;
  private automatic: "overview" | "top" | undefined;

  resize(width: number, height: number, area: Viewport) {
    this.width = width;
    this.height = height;
    this.cx = (area.left + area.right) * 0.5;
    this.cy = (area.top + area.bottom) * 0.5;
    this.viewWidth = Math.max(100, area.right - area.left);
    this.viewHeight = Math.max(100, area.bottom - area.top);
    this.min = Math.min(this.viewWidth, this.viewHeight) / 2700;
    if (this.automatic) this.fit(this.automatic);
    else this.limit();
  }
  fit(preset: "overview" | "top" = "overview") {
    this.automatic = preset;
    const f = this.frame;
    f.y = 0;
    f.x = f.z = 0;
    f.scale = 1;
    f.yaw = preset === "top" ? north : this.viewWidth > this.viewHeight ? 11 * rad : 81 * rad;
    f.pitch = preset === "top" ? north : 49 * rad;
    const xy = bounds.map((p) => this.project(p));
    const xs = xy.map((p) => p.x);
    const ys = xy.map((p) => p.y);
    const a = Math.min(...xs),
      b = Math.max(...xs);
    const c = Math.min(...ys),
      d = Math.max(...ys);
    const center = this.plane((a + b) / 2, (c + d) / 2);
    f.x = center.x;
    f.z = center.z;
    f.scale = Math.min(this.viewWidth / (b - a + 95), this.viewHeight / (d - c + 120));
  }
  focus(point: Point, y: number, span: number, yaw?: number, pitch?: number) {
    this.automatic = undefined;
    const f = this.frame;
    f.x = point.x;
    f.y = y;
    f.z = point.z;
    if (yaw !== undefined) f.yaw = yaw;
    if (pitch !== undefined) f.pitch = pitch;
    f.scale = Math.min(this.viewWidth, this.viewHeight * 1.25) / span;
    this.limit();
  }
  // A selected entrance may be at the end of a hundred-metre courtyard.
  // Frame the whole assembly in the space between the card and the tools.
  focusSite(site: Site, yaw: number, pitch: number) {
    this.focus(site.main, site.main.h * 0.5, 100, yaw, pitch);
    const points = site.parts.flatMap((p) => {
      const fringe = site.id === "activity" && p === site.main ? 18 : 2;
      const width = p.w * 0.5 + fringe,
        depth = p.d * 0.5 + fringe;
      const high = p.h + p.rise + (p.id === "activity-3" ? 14 : 4);
      return [-width, width].flatMap((x) =>
        [-depth, depth].flatMap((z) => [0, high].map((y) => this.project(local(p, x, z), y))),
      );
    });
    if (site.id === "library" || site.id === "music") {
      const apron = site.id === "library" ? [39, 36] : [29, -33];
      for (const sign of [-1, 1])
        points.push(this.project(local(site.main, sign * apron[0]!, apron[1]!)));
    }
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const center = this.plane((minX + maxX) * 0.5, (minY + maxY) * 0.5, this.frame.y);
    this.frame.x = center.x;
    this.frame.z = center.z;
    this.frame.scale *=
      0.82 * Math.min(this.viewWidth / (maxX - minX), this.viewHeight / (maxY - minY));
    this.limit();
  }
  private limit() {
    const f = this.frame;
    f.x = clamp(f.x, -1360, 1360);
    f.z = clamp(f.z, -970, 323);
    f.y = clamp(f.y, 0, 145);
    f.yaw = angle(f.yaw);
    f.pitch = clamp(f.pitch, 16 * rad, north);
    f.scale = clamp(f.scale, this.min, 16);
  }
  rotate(dx: number, dy: number) {
    this.automatic = undefined;
    this.frame.yaw += dx * 0.0055;
    this.frame.pitch += dy * 0.004;
    this.limit();
  }
  align(yaw: number, pitch = this.frame.pitch) {
    this.automatic = undefined;
    this.frame.yaw = yaw;
    this.frame.pitch = pitch;
    this.limit();
  }
  project(p: Point, y = 0) {
    const f = this.frame,
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw);
    const x = p.x - f.x,
      z = p.z - f.z;
    return {
      x: this.cx + f.scale * (c * x + s * z),
      y: this.cy + f.scale * ((c * z - s * x) * Math.sin(f.pitch) - (y - f.y) * Math.cos(f.pitch)),
    };
  }
  plane(x: number, y: number, at = 0) {
    const f = this.frame,
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw);
    const right = (x - this.cx) / f.scale;
    const down = ((y - this.cy) / f.scale + (at - f.y) * Math.cos(f.pitch)) / Math.sin(f.pitch);
    return { x: f.x + c * right - s * down, z: f.z + s * right + c * down };
  }
  pan(dx: number, dy: number) {
    this.automatic = undefined;
    const p = this.plane(this.cx - dx, this.cy - dy, this.frame.y);
    this.frame.x = p.x;
    this.frame.z = p.z;
    this.limit();
  }
  zoom(factor: number, x = this.cx, y = this.cy) {
    const old = this.frame.scale;
    this.frame.scale = clamp(old * factor, this.min, 16);
    const k = 1 - this.frame.scale / old;
    this.pan((x - this.cx) * k, (y - this.cy) * k);
  }
  // The original high-resolution drawing uses a fixed axonometric key.
  // Its screen centre and the free camera's usable centre may differ.
  get screenCenter() {
    return this.plane(this.width / 2, this.height / 2);
  }
  get compass() {
    const { yaw, pitch } = this.frame;
    return Math.atan2(Math.cos(yaw), Math.sin(yaw) * Math.sin(pitch));
  }
  get scaleBar() {
    const scale = this.frame.scale;
    const ideal = Math.min(96, this.width * 0.2) / scale;
    const order = Math.pow(10, Math.floor(Math.log10(ideal)));
    const metres = [5, 2, 1].find((a) => a * order <= ideal)! * order;
    return { metres, width: metres * scale };
  }
  serialize() {
    const { x, y, z, yaw, pitch, scale } = this.frame;
    return [x, y, z, yaw, pitch, scale].map((n) => Number(n.toFixed(5))).join(",");
  }
  restore(text: string | null) {
    if (!text || text.length > 120) return false;
    const parts = text.split(",");
    if (parts.length !== 6 || parts.some((s) => !/^-?\d+(\.\d+)?$/.test(s))) return false;
    const [x, y, z, yaw, pitch, scale] = parts.map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    if (![x, y, z, yaw, pitch, scale].every(Number.isFinite) || scale <= 0) return false;
    this.automatic = undefined;
    this.frame = { x, y, z, yaw, pitch, scale };
    this.limit();
    return true;
  }
}
