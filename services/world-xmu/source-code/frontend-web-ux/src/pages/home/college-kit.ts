import { walks } from "./walk-surfaces";
import { stepProfile } from "./college-steps";
import * as T from "three";
import { Campus, disk } from "./campus";
import type { CollegeFrame } from "./college-scenes";
import { terrainHeight } from "./relief";
import { arcade, granite, sill } from "./living-kit";

export const stone = "#d6c5ae",
  trim = "#f1e8d6",
  umber = "#6d4534",
  jade = "#325260";
const leaf = "#943e32";
const triangle = new T.Shape();
triangle.moveTo(-0.5, 0);
triangle.lineTo(0.5, 0);
triangle.lineTo(0, 1);
triangle.closePath();
const slope = new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false });

// All wings of a building share a level foundation. Offsetting or rotating
// a façade with Campus.place can then keep the same floor and roof heights.
export function placeCollege(c: Campus, frame: CollegeFrame, foundation: CollegeFrame = frame) {
  c.place(...frame);
  c.base = terrainHeight(foundation[0], foundation[1]);
}

export function gable(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  face = stone,
) {
  c.add(slope, x, y, z - 0.45, w, h, 0.46, face);
  const angle = Math.atan2(h, w / 2);
  for (const side of [-1, 1]) {
    c.box(
      x + (side * w) / 4,
      y + h / 2 + 0.056,
      z - 0.16,
      Math.hypot(w / 2, h) + 0.32,
      0.29,
      0.71,
      trim,
      0,
      -side * angle,
    );
    c.box(x + side * (w / 2 - 0.12), y + 0.04, z, 0.59, 0.46, 0.56, trim);
  }
  const radius = Math.min(h * 0.216, 0.64);
  c.add(disk, x, y + h * 0.42, z + 0.04, radius, 0.16, radius, "#b29c80", 0, 0, Math.PI / 2);
  c.add(
    disk,
    x,
    y + h * 0.42,
    z + 0.13,
    radius * 0.75,
    0.1,
    radius * 0.75,
    umber,
    0,
    0,
    Math.PI / 2,
  );
}

export function doors(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  wood = false,
) {
  const jamb = wood ? "#66422d" : "#495a5d";
  c.box(x, y + h / 2, z, w, h, 0.19, "#1c2d31");
  for (const side of [-1, 1]) {
    const dx = x + (side * w) / 4;
    c.box(
      dx,
      y + h * 0.4,
      z + 0.115,
      w / 2 - 0.114,
      h * 0.797,
      0.084,
      wood ? "#7d4230" : "#31515b",
    );
    for (const v of [0.5, 0.81]) c.box(dx, y + h * v, z + 0.176, w / 2, 0.109, 0.115, jamb);
    c.box(x + (side * w) / 2, y + h / 2, z + 0.13, 0.188, h, 0.16, jamb);
    c.box(x + side * 0.13, y + h * 0.4, z + 0.234, 0.049, 0.67, 0.068, "#c4a164");
    if (wood) {
      c.box(dx, y + h * 0.235, z + 0.173, w * 0.34, h * 0.315, 0.064, umber);
      c.box(dx, y + h * 0.658, z + 0.174, w * 0.39, h * 0.253, 0.064, jade);
      c.box(dx, y + h * 0.658, z + 0.21, 0.062, h * 0.26, 0.055, jamb);
    }
  }
  c.box(x, y + h / 2, z + 0.142, 0.106, h, 0.117, jamb);
  c.box(x, y + h, z + 0.096, w + 0.32, 0.19, 0.23, jamb);
}

function ground(c: Campus, x: number, z: number) {
  const p = c.project(x, z);
  return terrainHeight(p.x, p.z);
}

// Door thresholds stay level. Extend each support below the lowest point of
// its footprint, including the downhill edge, instead of letting it float.
export function plinth(
  c: Campus,
  x: number,
  z: number,
  w: number,
  d: number,
  top: number,
  color: string,
) {
  const bottom = Math.min(0, top) - 0.18;
  c.support(x, (top + bottom) / 2, z, w, top - bottom, d, color);
}

// Only the open platforms in front of doors carry feet. Raised planters
// and the base of a sculpture also use plinth(), but are not landings.
export function entrancePlinth(
  c: Campus,
  x: number,
  z: number,
  w: number,
  d: number,
  top: number,
  color: string,
) {
  plinth(c, x, z, w, d, top, color);
  walks(c).landing(c, x, z, w, d, c.base! + top);
}

// Paving follows the walking mesh even on the steep path below Huang Yihong.
// Keep the construction frame unchanged while the vertex heights follow the hill.
export function pave(
  c: Campus,
  x: number,
  z: number,
  w: number,
  d: number,
  color: string,
  joints = false,
) {
  const n = Math.ceil(w / 1.43),
    m = Math.ceil(d / 1.43);
  const surface = new T.PlaneGeometry(w, d, n, m).rotateX(-Math.PI / 2);
  const points = surface.getAttribute("position");
  const origin = c.base ?? ground(c, x, z);
  for (let i = 0; i < points.count; i++) {
    const y = ground(c, x + points.getX(i), z + points.getZ(i));
    points.setY(i, y - origin + 0.057);
  }
  surface.computeVertexNormals();
  c.add(surface, x, 0, z, 1, 1, 1, color);
  if (joints && c.high) {
    for (let i = 0; i < points.count; i++) {
      const u = i % (n + 1),
        v = Math.floor(i / (n + 1));
      for (const side of [false, true]) {
        if (side ? !u || u === n || v === m : !v || v === m || u === n) continue;
        const j = i + (side ? n + 1 : 1);
        const delta = points.getY(j) - points.getY(i);
        const run = side ? d / m : w / n,
          angle = Math.atan2(delta, run);
        const len = Math.hypot(run, delta);
        c.box(
          x + (points.getX(i) + points.getX(j)) / 2,
          (points.getY(i) + points.getY(j)) / 2 + 0.006,
          z + (points.getZ(i) + points.getZ(j)) / 2,
          side ? 0.027 : len,
          0.011,
          side ? len : 0.027,
          "#988e7d",
          0,
          side ? 0 : angle,
          side ? -angle : 0,
        );
      }
    }
  }
}

export function steps(
  c: Campus,
  x: number,
  z: number,
  width: number,
  count: number,
  stoneColor = "#a39c8c",
  maxRise = 0.175,
) {
  const { top, courses, rise, depth, first, run, flare } = stepProfile(
    count,
    (d) => ground(c, x, z + d) - c.base!,
    maxRise,
  );
  walks(c).flight(c, x, z + depth(courses - 1), width, run, courses, c.base! + top, rise, 0, {
    first,
    flare,
  });
  for (let i = 0; i < courses; i++) {
    const h = top - i * rise,
      d = depth(i);
    const w = width + 2 * flare * i;
    plinth(c, x, z + d / 2, w, d, h, stoneColor);
    c.box(x, h - 0.022, z + d, w + 0.09, 0.05, 0.11, "#d9cebd");
  }
}

export function shutter(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  arched: boolean,
) {
  c.box(x, y, z, w, h, 0.13, umber);
  for (const side of [-1, 1]) {
    const u = x + side * w * 0.25;
    c.box(u, y + h * 0.344, z + 0.091, w * 0.42, h * 0.21, 0.121, jade);
    c.box(u, y - h * 0.127, z + 0.123, w * 0.439, h * 0.693, 0.11, leaf);
    if (c.high)
      for (let j = 0; j < 5; j++)
        c.box(
          u,
          y + h * (j * 0.103 - 0.34),
          z + 0.187,
          w * 0.36,
          0.041,
          0.063,
          "#bd6042",
          0,
          0,
          -0.19,
        );
  }
  c.box(x, y - h / 2, z + 0.1, w + 0.39, 0.159, 0.42, trim);
  if (arched) arcade(c, x, y - h / 2, z + 0.596, w + 0.28, h + 0.152, stone, false, 0.74);
  else c.box(x, y + h / 2, z + 0.11, w + 0.26, 0.169, 0.33, trim);
}

// A deeper middle span and two narrower side bays. The doorway remains
// behind the arcades, so the column reveals cast separate shadows.
export function tripleArch(c: Campus, z: number, span: number, top: number, paint = stone) {
  const centre = span * 0.399,
    side = (span - centre) / 2;
  for (const s of [-1, 0, 1]) {
    const x = (s * (centre + side)) / 2,
      w = s ? side : centre;
    arcade(c, x, 0.6, z, w, top - 0.6, paint, false, 0.79);
    c.box(x, top - 0.08, z - 0.127, w, 0.25, 0.72, paint);
    c.box(x, top - 0.14, z + 0.224, 0.358, 0.56, 0.192, "#a99275");
    c.box(x, top + 0.15, z + 0.23, 0.45, 0.13, 0.24, granite);
  }
  for (const s of [-1, 1])
    for (const u of [centre / 2, span / 2]) {
      c.box(s * u, 2.07, z - 0.309, 0.496, 3.58, 0.85, paint);
      c.box(s * u, 0.8, z - 0.317, 0.66, 0.65, 1.04, "#b9ab95");
      c.box(s * u, 3.61, z - 0.321, 0.692, 0.159, 1.02, sill);
      c.solid(s * u, z - 0.31, 0.48, 0.84, 3.8);
    }
}

// One texture per full inscription keeps the long vertical names legible
// without allocating a separate 512 px square canvas for each character.
export function inscription(
  c: Campus,
  text: string,
  x: number,
  y: number,
  z: number,
  size: number,
  ink: string,
) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96 * text.length;
  const ctx = canvas.getContext("2d")!;
  ctx.font = 'bold 84px "Songti SC", "Noto Serif CJK SC", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = ink;
  for (const [i, glyph] of Array.from(text).entries()) ctx.fillText(glyph, 48, i * 96 + 51);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(
    new T.PlaneGeometry(size, size * text.length),
    new T.MeshBasicMaterial({ map, alphaTest: 0.34 }),
  );
  const at = c.project(x, z);
  sign.position.set(at.x, y + (c.base ?? terrainHeight(at.x, at.z)), at.z);
  sign.rotation.y = c.axis;
  c.scene.add(sign);
}
