import * as T from "three";
import { west, east, total, station, width } from "./crossing";
import type { Point } from "../geography";

// Remove only the rectangular open cuts. A stencil or transparent paint on the
// road would still hide the car below the pavement in reflections and shadows.
// Split boundary triangles against the four vertical half planes, preserving
// winding and the original surface attribute. Skip non-intersecting tiles.
type Vertex = { x: number; y: number; z: number; r: number; g: number; b: number; kind: number };
type Plane = (v: Vertex) => number;
function opening(start: number, end: number) {
  const a = station(start),
    b = station(end),
    w = width(start) + 0.17;
  const dx = Math.sin(a.yaw),
    dz = -Math.cos(a.yaw);
  const forward = (v: Vertex) => (v.x - a.x) * dx + (v.z - a.z) * dz;
  const lateral = (v: Vertex) => (v.z - a.z) * dx - (v.x - a.x) * dz;
  const planes: Plane[] = [
    forward,
    (v) => end - start - forward(v),
    (v) => w + lateral(v),
    (v) => w - lateral(v),
  ];
  return { planes, minX: a.x - w, maxX: b.x + w, minZ: b.z - w, maxZ: a.z + w };
}
const openings = [opening(0, west + 0.15), opening(east - 0.15, total)];

function split(ring: Vertex[], plane: Plane) {
  const outer: Vertex[] = [],
    inner: Vertex[] = [];
  let a = ring.at(-1)!,
    da = plane(a);
  for (const b of ring) {
    const db = plane(b);
    if (da < 0 !== db < 0) {
      const t = da / (da - db);
      const v = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t,
        kind: a.kind,
      };
      inner.push(v);
      outer.push(v);
    }
    (db < 0 ? outer : inner).push(b);
    a = b;
    da = db;
  }
  return { inner, outer };
}
export function excavate(geo: T.BufferGeometry, origin: Point, size: number) {
  const [x, z] = origin;
  for (const cut of openings) {
    if (x > cut.maxX || z > cut.maxZ || x + size < cut.minX || z + size < cut.minZ) continue;
    const pos = geo.getAttribute("position"),
      color = geo.getAttribute("color"),
      surface = geo.getAttribute("finish"),
      old = geo.index!;
    const index: number[] = [],
      points = Array.from(pos.array),
      rgb = Array.from(color.array),
      layers = Array.from(surface.array);
    function add(polygon: Vertex[]) {
      if (polygon.length < 3) return;
      const n = points.length / 3;
      for (const v of polygon) {
        points.push(v.x, v.y, v.z);
        rgb.push(v.r, v.g, v.b);
        layers.push(v.kind);
      }
      for (let i = 2; i < polygon.length; i++) index.push(n, n + i - 1, n + i);
    }
    for (let i = 0; i < old.count; i += 3) {
      const a = old.getX(i),
        b = old.getX(i + 1),
        c = old.getX(i + 2);
      if (
        Math.max(pos.getX(a), pos.getX(b), pos.getX(c)) < cut.minX ||
        Math.min(pos.getX(a), pos.getX(b), pos.getX(c)) > cut.maxX ||
        Math.max(pos.getZ(a), pos.getZ(b), pos.getZ(c)) < cut.minZ ||
        Math.min(pos.getZ(a), pos.getZ(b), pos.getZ(c)) > cut.maxZ
      ) {
        index.push(a, b, c);
        continue;
      }
      let inside = [a, b, c].map((j) => ({
        x: pos.getX(j),
        y: pos.getY(j),
        z: pos.getZ(j),
        r: color.getX(j),
        g: color.getY(j),
        b: color.getZ(j),
        kind: surface.getX(j),
      }));
      for (const plane of cut.planes) {
        const { inner, outer } = split(inside, plane);
        add(outer);
        inside = inner;
        if (inside.length < 3) break;
      }
    }
    geo.setIndex(index);
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geo.setAttribute("finish", new T.Uint8BufferAttribute(layers, 1));
    geo.deleteAttribute("normal");
    geo.computeVertexNormals();
  }
}
