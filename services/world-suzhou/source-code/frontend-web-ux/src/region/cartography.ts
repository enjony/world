import { clamp, type Point } from "../geography";
import { cityBounds } from "./stops";
import { near, type Cell, type Shape } from "./survey";

// North is up. A point on the ground remains below the same fingertip while zooming.
export class Projection {
  x = -21095;
  z = 17549;
  scale = 1;
  width = 0;
  height = 0;
  minimum = 1;
  maximum = 2;
  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.minimum = Math.min((w - 52) / 93700, (h - 46) / 87900);
    this.scale = clamp(this.scale, this.minimum, this.maximum);
  }
  pixel(x: number, z: number): Point {
    return [
      (x - this.x) * this.scale + this.width / 2,
      (z - this.z) * this.scale + this.height / 2,
    ];
  }
  point(u: number, v: number): Point {
    return [
      (u - this.width / 2) / this.scale + this.x,
      (v - this.height / 2) / this.scale + this.z,
    ];
  }
  fit(box?: Shape) {
    this.x = box?.x ?? -21095;
    this.z = box?.z ?? 17549;
    this.scale = box
      ? Math.max(
          this.minimum,
          Math.min((this.width - 78) / (box.w * 2), (this.height - 76) / (box.d * 2)),
        )
      : this.minimum;
  }
  pan(u: number, v: number) {
    this.x = clamp(this.x - u / this.scale, cityBounds.minX, cityBounds.maxX);
    this.z = clamp(this.z - v / this.scale, cityBounds.minZ, cityBounds.maxZ);
  }
  zoom(factor: number, u = this.width / 2, v = this.height / 2) {
    const [x, z] = this.point(u, v);
    this.scale = clamp(this.scale * factor, this.minimum, this.maximum);
    const [a, b] = this.pixel(x, z);
    this.pan(u - a, v - b);
  }
  ruler() {
    const unit = 80 / this.scale;
    const exp = 10 ** Math.floor(Math.log10(unit));
    const length = exp * (unit >= 5 * exp ? 5 : unit >= 2 * exp ? 2 : 1);
    return {
      text: length >= 1000 ? length / 1000 + " km" : length + " m",
      pixels: length * this.scale,
    };
  }
}

const land = [
  "",
  "#8fc2c6",
  "#bdd3ab",
  "#98b393",
  "#dad5a4",
  "#e3d7c1",
  "#e3ceb2",
  "#d8d6c9",
  "#e4d5bb",
  "#d9e2be",
];
const regions = ["#ecc3a7", "#f3dda5", "#c4d6b1", "#d0ddbb", "#dfe5c9", "#f0dfb9"];
const outlines = new WeakMap<Shape, Path2D>();
function outline(shape: Shape) {
  let path = outlines.get(shape);
  if (!path) {
    path = new Path2D();
    for (const ring of [shape.path, ...shape.holes]) {
      path.moveTo(...ring[0]!);
      for (let i = 1; i < ring.length; i++) path.lineTo(...ring[i]!);
      path.closePath();
    }
    outlines.set(shape, path);
  }
  return path;
}

export function renderMap(
  field: HTMLCanvasElement,
  view: Projection,
  survey: Cell,
  area?: string,
  nearby: Cell[] = [],
) {
  const { x, z, width, height, scale } = view;
  const density = Math.min(devicePixelRatio, 2);
  const ctx = field.getContext("2d")!;
  if (
    field.width !== Math.round(width * density) ||
    field.height !== Math.round(height * density)
  ) {
    field.width = Math.round(width * density);
    field.height = Math.round(height * density);
  }
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-x, -z);
  const radius = Math.hypot(width, height) / scale / 2;
  const shown = (s: Shape) => near(s, x, z, radius);
  const focus = survey.districts.find((s) => s.name === area);
  const layers = nearby.length ? nearby : [survey];
  for (const s of survey.districts) {
    ctx.fillStyle = regions[s.kind - 10]!;
    ctx.fill(outline(s), "evenodd");
  }
  if (nearby.length)
    for (const c of layers)
      for (const s of c.districts) {
        ctx.fillStyle = "#f2ecd9";
        ctx.fill(outline(s), "evenodd");
      }
  for (const water of [false, true])
    for (const c of layers)
      for (const s of c.ground) {
        if ((s.kind === 1) !== water || !shown(s)) continue;
        ctx.fillStyle = land[s.kind]!;
        ctx.fill(outline(s), "evenodd");
      }
  ctx.lineJoin = ctx.lineCap = "round";
  for (const c of layers)
    for (const w of c.ways) {
      if (!near(w, x, z, radius)) continue;
      ctx.beginPath();
      ctx.moveTo(...w.path[0]!);
      for (let i = 1; i < w.path.length; i++) ctx.lineTo(...w.path[i]!);
      ctx.strokeStyle =
        w.kind < 20
          ? "#72afb8"
          : w.kind === 26
            ? "#736d5fb0"
            : w.kind === 25
              ? "#c99159cf"
              : "#fffdf3";
      ctx.lineWidth = Math.max((w.kind === 25 ? 1.38 : w.kind < 20 ? 1.25 : 0.85) / scale, w.width);
      ctx.stroke();
    }
  for (const c of nearby)
    for (const b of c.buildings) {
      if (!shown(b)) continue;
      ctx.fillStyle = b.estimated ? "#c8bda7" : "#aa9f8e";
      ctx.fill(outline(b), "evenodd");
    }
  for (const s of survey.districts) {
    if (focus && focus !== s) {
      ctx.fillStyle = "#fcf8e695";
      ctx.fill(outline(s), "evenodd");
    }
    ctx.lineWidth = (s === focus ? 2.3 : 1) / scale;
    ctx.strokeStyle = s === focus ? "#895039" : "#386858b0";
    ctx.setLineDash(s === focus ? [] : [5 / scale, 3 / scale]);
    ctx.stroke(outline(s));
  }
  ctx.setLineDash([]);
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.font = 'italic 600 14px "Songti SC", serif';
  ctx.textAlign = "center";
  ctx.fillStyle = "#276570";
  for (const [name, u, v] of [
    ["太　湖", -45100, 14900],
    ["金鸡湖", 6010, 570],
    ["阳澄湖", 11700, -11830],
    ["东太湖", -8600, 19800],
  ] as const) {
    if (scale > 0.018 || name[0] === "太") ctx.fillText(name, ...view.pixel(u, v));
  }
}
