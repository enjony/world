/** Checked Sculta scenes stay on the workstation. Only keyed positions,
 * triangle indices and sRGB tints are needed in a single landmark chunk. */
import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";

export type Geometry = Record<string, { p: number[]; i: number[]; c: number }>;
export const checksum = (data: Uint8Array | string) =>
  createHash("sha256").update(data).digest("hex");
export async function solids(source: string) {
  const sc = (await loadSculta()).createSession();
  try {
    const r = sc.eval(source, { strict: true, unit: "m" });
    if (!r.ok || r.boolean_approximate) throw Error(r.text.slice(-1300));
    for (const [name, p] of Object.entries(r.parts)) {
      if (
        !p.watertight ||
        !p.consistent_winding ||
        p.non_manifold_edges ||
        p.boundary_edges ||
        p.degenerate_faces ||
        p.nan_verts ||
        !(p.volume > 0)
      )
        throw Error("Invalid solid " + name);
    }
    const bytes = sc.exportSceneBytes("glb").slice();
    const scene = await new NodeIO().readBinary(bytes);
    const geometry: Geometry = {};
    for (const node of scene.getRoot().listNodes()) {
      const key = node.getName(),
        solid = r.parts[key];
      const mesh = node.getMesh()?.listPrimitives()[0];
      const attr = mesh?.getAttribute("POSITION"),
        idx = mesh?.getIndices();
      if (
        !solid ||
        !mesh ||
        !attr ||
        !idx ||
        geometry[key] ||
        node.getMesh()!.listPrimitives().length !== 1
      )
        throw Error("Invalid glTF solid " + key);
      const matrix = node.getWorldMatrix(),
        target: number[] = [],
        indices: number[] = [];
      const used = new Map<string, number>();
      const lookup = Array.from({ length: attr.getCount() }, (_, i) => {
        const [x, y, z] = attr.getElement(i, [0, 0, 0]);
        const axis = (j: number) =>
          Math.round(
            1000 * (x! * matrix[j]! + y! * matrix[4 + j]! + z! * matrix[8 + j]! + matrix[12 + j]!),
          );
        const pos = [axis(0), axis(1), axis(2)];
        if (!pos.every(Number.isSafeInteger)) throw Error("Non-finite vertex");
        const id = pos.join(",");
        let index = used.get(id);
        if (index === undefined) {
          index = used.size;
          used.set(id, index);
          target.push(...pos);
        }
        return index;
      });
      const edges = new Map<string, number>();
      let volume = 0;
      for (let j = 0; j < idx.getCount(); j += 3) {
        const face = [0, 1, 2].map((i) => lookup[idx.getScalar(j + i)]!);
        if (new Set(face).size !== 3) throw Error("Collapsed face " + key);
        indices.push(...face);
        for (let e = 0; e < 3; e++) {
          const a = face[e]!,
            b = face[(e + 1) % 3]!;
          const name = Math.min(a, b) + "," + Math.max(a, b);
          edges.set(name, (edges.get(name) ?? 0) + (a > b ? 1 : -1));
        }
        const [a, b, c] = face.map((i) => i * 3) as [number, number, number];
        const coord = (i: number, d: number) => target[i + d]! / 1000;
        const cross = (d: number) =>
          coord(b, (d + 1) % 3) * coord(c, (d + 2) % 3) -
          coord(b, (d + 2) % 3) * coord(c, (d + 1) % 3);
        const length = [0, 1, 2].map((d) => {
          const u = (d + 1) % 3,
            v = (d + 2) % 3;
          return (
            (coord(b, u) - coord(a, u)) * (coord(c, v) - coord(a, v)) -
            (coord(c, u) - coord(a, u)) * (coord(b, v) - coord(a, v))
          );
        });
        if (Math.hypot(...length) < 1e-6) throw Error("Zero area " + key);
        for (let d = 0; d < 3; d++) volume += (coord(a, d) * cross(d)) / 6;
      }
      if (
        [...edges.values()].some((n) => n !== 0) ||
        Math.abs(Math.abs(volume) - solid.volume) > Math.max(0.002, solid.volume * 0.003)
      )
        throw Error("Volume/closure mismatch " + key + " " + volume + " vs " + solid.volume);
      const srgb = (v: number) =>
        Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
      const rgb = mesh.getMaterial()!.getBaseColorFactor();
      const color = (srgb(rgb[0]) << 16) | (srgb(rgb[1]) << 8) | srgb(rgb[2]);
      geometry[key] = { p: target, i: indices, c: color };
    }
    if (Object.keys(geometry).length !== Object.keys(r.parts).length)
      throw Error("Incomplete glTF export");
    return { bytes, geometry };
  } finally {
    sc.free();
  }
}

export async function deliver(key: string, source: string, directory: string) {
  const { bytes, geometry } = await solids(source);
  const json = JSON.stringify(geometry) + "\n";
  if (Buffer.byteLength(json) > 92000)
    throw Error("Split the scene before packaging " + key + " " + json.length);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, key + ".sculta"), source);
  await writeFile(resolve(directory, key + ".glb"), bytes);
  await writeFile(resolve(directory, key + ".json"), json);
  return {
    key,
    parts: Object.keys(geometry).length,
    triangles: Object.values(geometry).reduce((n, d) => n + d.i.length / 3, 0),
    length: json.length,
    source: checksum(source),
    glb: checksum(bytes),
    json: checksum(json),
  };
}
