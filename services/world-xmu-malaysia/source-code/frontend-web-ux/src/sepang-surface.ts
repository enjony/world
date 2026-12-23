import * as T from "three";
import type { Point } from "./survey";
import { bounds, type Region, type Trunk } from "./sepang-plan";

// Colours in the campus paving key. Road verges are drawn in one pass before
// any asphalt, so that turns at cross streets stay open in both map modes.
export const roadWidth: Record<string, number> = {
  highway: 9.4,
  avenue: 7.8,
  street: 6.6,
  ramp: 5.8,
  lane: 4.86,
  access: 3.8,
  path: 1.85,
  track: 3.27,
  rail: 3.21,
  drain: 2.42,
};
const surfaces: Record<string, string> = {
  forest: "#4b7049",
  park: "#74994f",
  lawn: "#87a665",
  housing: "#a9ae85",
  school: "#c3b8a4",
  paving: "#beb6a7",
  parking: "#797f86",
  water: "#509ea1",
  earth: "#b89d72",
  pitch: "#699752",
  trackfield: "#b67558",
  tennis: "#438b83",
};
type Pen = CanvasRenderingContext2D;
type Stroke = { bounds: ReturnType<typeof bounds>; path: Path2D };

function stroke(p: Pen, path: Path2D, width: number, paint: string) {
  p.strokeStyle = paint;
  p.lineWidth = width;
  p.stroke(path);
}
function outline(points: number[], close = false) {
  const path = new Path2D();
  path.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) path.lineTo(points[i]!, points[i + 1]!);
  if (close) path.closePath();
  return path;
}
function shape(rings: number[][]): Stroke {
  const path = new Path2D();
  for (const row of rings) path.addPath(outline(row, true));
  return { path, bounds: bounds(rings[0]!) };
}
function hatching(p: Pen, feature: Stroke, kind: string) {
  const { l, t, r, b } = feature.bounds;
  p.save();
  p.clip(feature.path, "evenodd");
  p.lineCap = "butt";
  if (kind === "parking") {
    const w = r - l,
      d = b - t;
    if (w < d) {
      p.translate(l, t);
      p.rotate(Math.PI * 0.5);
      p.translate(0, -w);
    } else p.translate(l, t);
    const bays = new Path2D();
    for (let v = 1; v < Math.min(w, d); v += 13.2)
      for (let u = 1; u < Math.max(w, d); u += 2.62) {
        bays.moveTo(u, v);
        bays.lineTo(u, v + 4.9);
      }
    stroke(p, bays, 0.119, "#f6efce");
  }
  if (kind === "tennis" || kind === "pitch") {
    p.strokeStyle = "#eee7cf";
    p.lineWidth = 0.198;
    p.strokeRect(l + 2, t + 2, r - l - 4, b - t - 4);
    p.strokeRect(l + 2, t + 2, r - l - 4, (b - t - 4) * 0.5);
  }
  if (kind === "trackfield") {
    for (let i = 0; i < 5; i++) {
      const track = new Path2D();
      track.roundRect(l + 1 + i, t + 1 + i, r - l - 2 - 2 * i, b - t - 2 - 2 * i, [23 - i]);
      if (i === 4) {
        p.fillStyle = "#71945c";
        p.fill(track);
      }
      stroke(p, track, 0.132, "#e8d4ae");
    }
  }
  p.restore();
}

export function regionalSurface(plan: Region, trees: Trunk[], small: boolean) {
  const boundary = outline(plan.boundary, true);
  const areas = plan.areas.map(([kind, p]) => ({ ...shape(p), kind }));
  const sites = plan.buildings.map(([, kind, , p]) => ({ ...shape(p), kind }));
  const main = plan.roads
    .filter(([kind, layer]) => kind !== "trees" && layer >= 0)
    .map(([kind, layer, line]) => ({
      kind,
      layer,
      width: roadWidth[kind]!,
      bounds: bounds(line),
      path: outline(line),
    }))
    .sort((a, b) => a.layer - b.layer || a.width - b.width);
  const estates = new Set([
    "home",
    "block",
    "terrace",
    "shed",
    "roof",
    "school",
    "tower",
    "flats",
    "parking",
    "court",
  ]);
  function paint(canvas: HTMLCanvasElement, at?: Point) {
    // Upload the overview once. Rasterise the thousands of tiny translucent
    // tree footprints consistently across cold, warm and GPU-busy visits.
    // The moving walk tile reuses the already-created nearPlan context.
    const p = canvas.getContext("2d", { willReadFrequently: !at })!;
    const span = at ? 84 : 3000;
    const x = at?.x ?? 0,
      z = at?.z ?? 0;
    const visible = ({ bounds: q }: Stroke) =>
      Math.max(q.l - x, x - q.r, q.t - z, z - q.b) < span * 0.5 + 15;
    const roads = at ? main.filter(visible) : main;
    const lots = at ? sites.filter(visible) : sites;
    p.save();
    p.setTransform(
      canvas.width / span,
      0,
      0,
      canvas.height / span,
      canvas.width * 0.5,
      canvas.height * 0.5,
    );
    p.translate(-x, -z);
    p.lineCap = "round";
    p.lineJoin = "round";
    // Cut out exactly the existing ring. The 12 m half-width and flares of
    // the painted campus plan are preserved by the outer cut below.
    const mask = new Path2D();
    mask.rect(-1500, -1500, 3000, 3000);
    mask.addPath(boundary);
    p.clip(mask, "evenodd");
    p.fillStyle = "#779254";
    p.fillRect(-1500, -1500, 3000, 3000);
    for (const q of areas) {
      if (at && !visible(q)) continue;
      p.fillStyle = surfaces[q.kind] ?? "#99a17e";
      p.fill(q.path, "evenodd");
      if (q.kind === "water") stroke(p, q.path, 0.83, "#8da078");
      if (["parking", "pitch", "tennis", "trackfield"].includes(q.kind)) hatching(p, q, q.kind);
    }
    for (const q of lots) {
      const home = estates.has(q.kind);
      stroke(p, q.path, home ? 3.1 : 9.01, home ? "#b0ab95" : "#c5bcaa");
      p.fillStyle = "#88897c";
      p.fill(q.path, "evenodd");
    }
    for (const r of roads) {
      const foot = r.kind === "path" || r.kind === "track";
      stroke(
        p,
        r.path,
        r.width + (foot ? 0.42 : r.kind === "street" ? 3.63 : 2.46),
        r.kind === "rail" ? "#857c69" : foot ? "#ad997c" : "#bfb8aa",
      );
      if (!foot) stroke(p, r.path, r.width + 0.64, "#888b85");
    }
    for (const r of roads)
      stroke(
        p,
        r.path,
        r.width,
        r.kind === "path"
          ? "#ce9c83"
          : r.kind === "rail"
            ? "#47444a"
            : r.kind === "track"
              ? "#aa997c"
              : "#545c6b",
      );
    p.lineCap = "butt";
    for (const r of roads) {
      if (r.kind === "rail") {
        stroke(p, r.path, 1.731, "#aeb1ad");
        stroke(p, r.path, 1.341, "#4d4f52");
        if (at) {
          p.setLineDash([0.145, 0.62]);
          stroke(p, r.path, 2.34, "#776a59");
          p.setLineDash([]);
        }
      } else if (r.width >= 6.4) {
        p.setLineDash(r.kind === "street" ? [2.17, 5.81] : [3.31, 4.6]);
        stroke(p, r.path, at ? 0.155 : 0.287, "#e9e4d0");
        p.setLineDash([]);
      }
    }
    for (const tree of trees) {
      if (at && Math.max(Math.abs(x - tree.x), Math.abs(z - tree.z)) > 50) continue;
      p.fillStyle = "#1e30251c";
      for (const r of [0.41, 0.32, 0.196]) {
        p.beginPath();
        p.arc(tree.x, tree.z, tree.w * r, 0, Math.PI * 2);
        p.fill();
      }
    }
    if (at) {
      // Restore only the outside lanes on the moving close-up patch.
      // The campus texture already drawn underneath owns the ring itself.
      p.restore();
    } else {
      p.globalCompositeOperation = "destination-out";
      p.lineCap = "round";
      stroke(p, boundary, 26.4, "#000");
      p.restore();
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = small ? 2048 : 3072;
  paint(canvas);
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy = small ? 2 : 4;
  return { texture, paint };
}
