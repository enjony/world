/**
 * The city-sandbox-astra / Blender audit establishes the projected footprint.
 * Sculta builds metric, closed solids and re-exports them as local Y-up GLBs.
 * Keep the uncompressed sources and solids offline. The game only needs the
 * checked roof rings plus eave height, not a duplicate mesh of every facade.
 */
import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

type Point = [number, number];
type Record3D = [style: number, halfMetres: number, name: string, rings: Point[][]];
type City = { city: string; source: string; meshes: number; reserved: number; records: Record3D[] };
type Solid = { index: number; id: string; row: Record3D };
const centre = (ring: Point[]) =>
  ring.reduce(([x, z], [u, v]): Point => [x + u / ring.length, z + v / ring.length], [
    0, 0,
  ] as Point);
const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
const area = (path: Point[]) =>
  Math.abs(
    path.reduce((sum, [x, z], j) => {
      const [u, v] = path[(j + 1) % path.length]!;
      return sum + x * v - u * z;
    }, 0),
  ) * 0.5;

export function expression(item: Solid, x: number, z: number) {
  const ring = (path: Point[]) =>
    "[" +
    path.map(([u, v]) => "(" + (u - x).toFixed(3) + "," + (z - v).toFixed(3) + ")").join(",") +
    "]";
  const [, height, , [shell, ...holes]] = item.row;
  return (
    item.id +
    "=extrude2d(" +
    ring(shell!) +
    ",0," +
    height / 2 +
    (holes.length ? ",holes=[" + holes.map(ring).join(",") + "]" : "") +
    ")"
  );
}

export async function construct(dir: string, out: string, limit = Infinity) {
  const data: City = await Bun.file(resolve(dir, "web-blocks.json")).json();
  const prepared = await Bun.file(resolve(dir, "blocks.json")).json();
  if (
    data.city !== "suzhou" ||
    data.source !== prepared.meta.source_sha256 ||
    data.records.length !== prepared.buildings.length
  )
    throw Error("Unexpected survey revision");
  const groups = new Map<string, Solid[]>();
  for (const [index, row] of data.records.entries()) {
    if (index >= limit) break;
    const [u, v] = centre(row[3][0]!);
    const key = [Math.round(u / 2048), Math.round(v / 2048)].join(",");
    let group = groups.get(key);
    if (!group) groups.set(key, (group = []));
    group.push({ index, row, id: (prepared.buildings[index].id as string).replaceAll("-", "_") });
  }
  await mkdir(out, { recursive: true });
  const engine = await loadSculta(),
    io = new NodeIO();
  let count = 0,
    volume = 0,
    holes = 0;
  const files: { name: string; x: number; z: number; count: number; sha256: string }[] = [];
  const errors: { id: string; reason: string }[] = [];
  async function build(items: Solid[], x: number, z: number, tag: string): Promise<void> {
    const scene = engine.createSession();
    const code = 'units("m")\n' + items.map((s) => expression(s, x, z)).join("\n") + "\n";
    let glb: Uint8Array | undefined;
    let reason = "";
    let batchVolume = 0,
      batchHoles = 0;
    try {
      const r = scene.eval(code, { strict: true, unit: "m" });
      if (!r.ok || r.boolean_approximate) throw Error(r.text.slice(0, 380));
      for (const item of items) {
        const b = r.parts[item.id]!;
        const [shell, ...yards] = item.row[3];
        const expected =
          (area(shell!) - yards.reduce((n, h) => n + area(h), 0)) * item.row[1] * 0.5;
        if (
          !b.watertight ||
          b.non_manifold_edges ||
          b.nan_verts ||
          b.boundary_edges ||
          b.degenerate_faces ||
          !b.consistent_winding ||
          b.genus !== yards.length ||
          Math.abs(b.volume - expected) > Math.max(0.006, expected * 0.00001)
        )
          throw Error(
            "Invalid solid " +
              item.id +
              " " +
              JSON.stringify(b).slice(0, 420) +
              " expected " +
              expected,
          );
        batchHoles += b.genus;
        batchVolume += b.volume;
      }
      glb = scene.exportSceneBytes("glb").slice();
    } catch (e) {
      reason = String(e);
    } finally {
      scene.free();
    }
    if (!glb) {
      if (items.length === 1) {
        errors.push({ id: items[0]!.id, reason });
        console.warn("REVIEW", items[0]!.id, reason.slice(0, 250));
        return;
      }
      const m = items.length >> 1;
      await build(items.slice(0, m), x, z, tag + "a");
      await build(items.slice(m), x, z, tag + "b");
      return;
    }
    const doc = await io.readBinary(glb);
    const parts = new Map(
      doc
        .getRoot()
        .listNodes()
        .map((n) => [n.getName(), n]),
    );
    if (parts.size !== items.length) throw Error("Missing solids " + tag);
    for (const item of items) {
      const mesh = parts.get(item.id)?.getMesh()?.listPrimitives()[0];
      const attr = mesh?.getAttribute("POSITION");
      if (!attr) throw Error("Missing mesh " + item.id);
      // Repeated shapes may share a mesh with different affine transforms.
      const matrix = parts.get(item.id)!.getWorldMatrix();
      const vertices = Array.from({ length: attr.getCount() }, (_, i) => {
        const [u, y, v] = attr.getElement(i, [0, 0, 0]);
        const axis = (j: number) =>
          u! * matrix[j]! + y! * matrix[j + 4]! + v! * matrix[j + 8]! + matrix[j + 12]!;
        return [axis(0), axis(1), axis(2)] as const;
      });
      const h = Math.max(...vertices.map((p) => p[1]));
      const indices = mesh?.getIndices();
      if (!indices) throw Error("Missing indices " + item.id);
      const points = new Map<string, Point>(),
        sides = new Map<string, string[]>();
      const key = (index: number) => {
        const [u, y, v] = vertices[indices.getScalar(index)]!;
        if (Math.abs(y - h) > 0.001) return "";
        const pt: Point = [Math.round((x + u!) * 1000) / 1000, Math.round((z + v!) * 1000) / 1000];
        const id = pt.join(",");
        points.set(id, pt);
        return id;
      };
      // Interior triangulation edges occur twice with opposite winding.
      // Keep only exterior cycles. Sculta can drop collinear vertices.
      const edge = (a: string, b: string) => {
        const back = sides.get(b);
        if (back?.includes(a)) {
          back.splice(back.indexOf(a), 1);
          if (!back.length) sides.delete(b);
        } else {
          const next = sides.get(a) ?? [];
          next.push(b);
          sides.set(a, next);
        }
      };
      for (let i = 0; i < indices.getCount(); i += 3) {
        const a = key(i),
          b = key(i + 1),
          c = key(i + 2);
        if (a && b && c) {
          edge(a, b);
          edge(b, c);
          edge(c, a);
        }
      }
      const row = item.row;
      if (Math.abs(h - row[1] * 0.5) > 0.001) throw Error("Unexpected eave " + item.id);
      const rings: Point[][] = [];
      while (sides.size) {
        let a = sides.keys().next().value!;
        const first = a,
          ring: Point[] = [];
        do {
          ring.push(points.get(a)!);
          const next = sides.get(a);
          if (next?.length !== 1) throw Error("Invalid outline " + item.id);
          sides.delete(a);
          a = next[0]!;
        } while (a !== first);
        rings.push(ring);
      }
      rings.sort((a, b) => area(b) - area(a));
      if (rings.length !== row[3].length) throw Error("Lost courtyard " + item.id);
      data.records[item.index] = [row[0], Math.round(h * 2), row[2], rings];
    }
    const name = "cell-" + tag;
    await writeFile(resolve(out, name + ".sculta"), code);
    await writeFile(resolve(out, name + ".glb"), glb);
    files.push({ name, x, z, count: items.length, sha256: hash(glb) });
    count += items.length;
    volume += batchVolume;
    holes += batchHoles;
    if (count % 2500 < items.length)
      console.log("Sculta", count, "solids", holes, "courtyards", errors.length, "to review");
  }
  for (const [key, group] of groups) {
    const [u, v] = key.split(",").map(Number);
    for (let i = 0; i < group.length; i += 48)
      await build(
        group.slice(i, i + 48),
        u! * 2048,
        v! * 2048,
        key.replace(",", "_") + "_" + i / 48,
      );
  }
  const index = {
    city: data.city,
    source: data.source,
    engine: "sculta-3d 0.4.7",
    count,
    holes,
    volume,
    errors,
    files,
  };
  await writeFile(resolve(out, "index.json"), JSON.stringify(index, null, 2));
  if (errors.length) throw Error("Review " + errors.length + " footprints");
  if (count === data.records.length) {
    await writeFile(
      resolve(out, "city.json"),
      JSON.stringify({ ...data, sculta: { count, holes, volume } }),
    );
  }
  console.log({ count, holes, volume, files: files.length });
}
if (import.meta.main) {
  const [dir, out, limit] = Bun.argv.slice(2);
  if (!dir || !out) throw Error("whitebox.ts ASTRA_DIR OUTPUT_DIR");
  await construct(dir, out, limit ? Number(limit) : Infinity);
}
