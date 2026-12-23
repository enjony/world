import { Group, Mesh, MeshStandardMaterial, Scene, type BufferGeometry } from "three";
import { library } from "../frontend-web-ux/library";
import { extendCampus } from "../frontend-web-ux/extension";
import sites from "../frontend-web-ux/sites.json";

type Point = [number, number];
type Mask = Set<number>;
const stride = 65536;
// Coordinates relative to the library anchor, in native z19 pixels.
function project(x: number, z: number, h = 16): Point {
  return [
    4 * ((66333.42591941124 * x) / 99100 - (72016.22133340154 * z) / 110600),
    4 * ((39511.103516287694 * x) / 99100 + (43416.041235740784 * z) / 110600) - 3 * (h - 16),
  ];
}
export function fill(poly: Point[], mask: Mask) {
  const ys = poly.map((p) => p[1]);
  for (let y = Math.ceil(Math.min(...ys) - 0.5); y + 0.5 < Math.max(...ys); y++) {
    const xs: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i],
        [x2, y2] = poly[(i + 1) % poly.length];
      if (y1 > y + 0.5 !== y2 > y + 0.5) xs.push(x1 + ((x2 - x1) * (y + 0.5 - y1)) / (y2 - y1));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2)
      for (let x = Math.ceil(xs[i] - 0.5); x + 0.5 < xs[i + 1]; x++) mask.add(y * stride + x);
  }
}
export function overlap(a: Mask, b: Mask) {
  let common = 0;
  for (const k of a) if (b.has(k)) common++;
  return common / (a.size + b.size - common);
}
// Invert the map plane transform at constant height. These are diagnostics,
// never applied to either mask before scoring.
export function centerOffset(mask: Mask, target: Mask) {
  function centroid(points: Mask) {
    let x = 0,
      y = 0;
    for (const k of points) {
      const row = Math.round(k / stride);
      x += k - row * stride;
      y += row;
    }
    return [x / points.size, y / points.size];
  }
  if (!mask.size || !target.size) return null;
  const [u, v] = centroid(mask),
    [p, q] = centroid(target);
  const [a, c] = project(1, 0),
    [b, d] = project(0, 1);
  return {
    x: ((p - u) * d - (q - v) * b) / (a * d - b * c),
    z: ((q - v) * a - (p - u) * c) / (a * d - b * c),
  };
}
if (import.meta.main) {
  const [source, out] = process.argv.slice(2);
  const refs = JSON.parse(await Bun.file(source).text()).result.filter(
    (r: any) => r.bound.points[0].x > 118.28 && r.bound.points[0].x < 118.34,
  );
  const masks = new Map<(typeof sites)[number], Mask>();
  function collect(site: (typeof sites)[number], g: BufferGeometry) {
    if (site.id < 0) return; // Supplemental sites have no bound API polygon.
    if (!masks.has(site)) masks.set(site, new Set());
    const p = g.attributes.position;
    const points = Array.from({ length: p.count }, (_, i) =>
      project(p.getX(i), p.getZ(i), p.getY(i)),
    );
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3)
      fill(
        [0, 1, 2].map((j) => points[g.index?.getX(i + j) ?? i + j]),
        masks.get(site)!,
      );
  }
  extendCampus(new Group(), () => new MeshStandardMaterial(), collect);
  const core = new Group();
  const bay = await Bun.file(
    new URL("../../models/library-bay.glb", import.meta.url),
  ).arrayBuffer();
  await library(core, new Scene(), Buffer.from(bay).toString("base64"));
  for (const [name, id] of [
    ["XA02_Dewang", 383086],
    ["Wenxuan", 384270],
    ["Kunluan", 383091],
    ["Xuewu", 383093],
  ] as const) {
    const site = sites.find((t) => t.id === id)!;
    core.getObjectByName(name)!.traverse((m) => {
      if (m instanceof Mesh) {
        const world = m.geometry.clone().applyMatrix4(m.matrixWorld);
        collect(site, world);
        world.dispose();
      }
    });
  }
  const all = Array.from(masks, ([site, mask]) => {
    const ref = refs[sites.indexOf(site)];
    if (ref.id !== site.id || ref.name !== site.name)
      throw Error("Reference order mismatch " + site.name);
    const target: Mask = new Set();
    fill(
      ref.bound.points.map(({ x, y }: any) =>
        project((x - 118.31119366) * 99100 - 85, (24.60570749 - y) * 110600 + 65),
      ),
      target,
    );
    return {
      id: site.id,
      kind: site.kind,
      name: site.name,
      iou: overlap(mask, target),
      areaRatio: mask.size / target.size,
      offset: centerOffset(mask, target),
    };
  }).sort((a, b) => a.iou - b.iou);
  const rows = all.filter((t) => t.kind !== "existing");
  const libraryRow = all.filter((t) => t.kind === "existing");
  const result = {
    count: rows.length,
    mean: rows.reduce((s, r) => s + r.iou, 0) / rows.length,
    passed: rows.filter((r) => r.iou >= 0.9).length,
  };
  console.log(result, rows.slice(0, 3));
  await Bun.write(out, JSON.stringify({ ...result, rows, libraryRow }, null, 2));
}
