import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { Matrix4, Vector3 } from "three";
import survey from "../../data/survey/landmarks.json";
import { wings, type Wing } from "../frontend-web-ux/src/survey";

const root = resolve(import.meta.dir, "../..");
const real = (v: number) => String(+v.toFixed(6));
const point = (...p: number[]) => "(" + p.map(real).join(",") + ")";
const loop = (p: string[]) => "[" + p.join(",") + "]";
const rectangle = (w: number, d: number) =>
  loop([point(-w / 2, -d / 2), point(w / 2, -d / 2), point(w / 2, d / 2), point(-w / 2, d / 2)]);
const tapered = (w: number, d: number, h: number, top: number) =>
  "loft([(0," + rectangle(w, d) + "),(" + real(h) + "," + rectangle(w * top, 0.18) + ")])";

// In this Sculta scene +Y points away from the campus gate. glTF's horizontal Z points to it.
function envelope(p: Wing) {
  const { h, d, w, rise, kind } = p;
  const lines: string[] = [];
  const prefix = p.id.replaceAll("-", "_");
  const add = (name: string, form: string, x = 0, back = 0, z = 0) => {
    const yaw = (p.yaw * 180) / Math.PI;
    const t =
      " | move" + point(x, back, z) + " | rot" + point(0, 0, yaw) + " | move" + point(p.x, -p.z, 0);
    lines.push(
      prefix +
        "_" +
        name +
        " = " +
        form +
        t +
        ' | mat("lime",color=(.945,.932,.895),roughness=.84)',
    );
  };
  const box = (a: number, b: number, c: number) =>
    "box(" + [a, b, c].map(real).join(",") + ",z0=0)";
  if (p.id === "music") {
    // Loft a thin double-curved canopy. The two ends collapse onto real piers,
    // leaving the stage and the view through to the lake open.
    const n = 20,
      sections: string[] = [];
    for (let i = 0; i <= n; i++) {
      const v = (i / n - 0.5) * Math.PI;
      const x = (w / 2 - 0.16) * Math.sin(v),
        f = Math.cos(v);
      const span = 0.52 + (d - 0.52) * f;
      const peak = 0.56 + (h + rise - 0.56) * f;
      const arch = (t: number) => peak - 2.6 * f * t * t;
      const edge = Array.from({ length: 11 }, (_, j) => j / 5 - 1);
      const section = loop([
        ...edge.map((t) => point((t * span) / 2, arch(t) - 0.22)),
        ...edge
          .slice()
          .reverse()
          .map((t) => point((t * span) / 2, arch(t))),
      ]);
      sections.push("(" + real(x) + "," + section + ")");
    }
    add("arch", "loft(" + loop(sections) + ") | rot(90,0,0) | rot(0,0,90)");
    for (const sign of [-1, 1])
      add(sign < 0 ? "left" : "right", box(0.64, 1.15, 0.54), sign * (w / 2 - 0.32));
    add("body", "cyl(1,1,segs=48) | scale" + point(w * 0.423, d * 0.57, h), 0, 0, h / 2);
    add(
      "cafe",
      "cyl(1,1,segs=40) | scale" + point(w * 0.38, d * 0.284, 3.15),
      0,
      -d * 0.232,
      h + 3.15 / 2,
    );
    add("stage", box(17, 2.55, 7.2), 0, 1, h);
    return lines;
  }
  if (kind === "library" || kind === "rear") {
    const center = kind === "library";
    add("body", box(w, d, h * 0.78));
    add("shoulder", box(w * 0.76, d, h * 0.15), 0, 0, h * 0.78);
    add("hall", box(w * 0.5, d, h * 0.07), 0, 0, h * 0.93);
    for (const side of [-1, 1]) {
      const n = side < 0 ? "l" : "r";
      add(n + "Side", tapered(w * 0.2, d + 0.64, rise * 0.51, 0.96), w * 0.338 * side, 0, h * 0.9);
      add(n + "Chest", box(w * 0.115, d + 0.64, h * 0.923), w * 0.188 * side);
    }
    add("eaves", tapered(w * 0.61, d + 1.4, rise * 0.62, 0.72), 0, 0, h);
    add(
      "crown",
      tapered(w * (center ? 0.32 : 0.41), d * 0.83, rise * 0.59, 0.89),
      0,
      0,
      h + rise * 0.41,
    );
  } else if (kind === "gym") {
    add("body", box(w, d, h));
    const top = Array.from({ length: 25 }, (_, j) => {
      const t = j / 24;
      return point((t - 0.5) * (w + 3), rise * (0.58 + 0.42 * Math.cos(4 * Math.PI * (t - 0.25))));
    });
    const section = loop([point(-(w + 3) / 2, 0), point((w + 3) / 2, 0), ...top.reverse()]);
    add(
      "crest",
      "extrude2d(" + section + "," + real(-d / 2 - 2) + "," + real(d / 2 + 2) + ") | rot(90,0,0)",
      0,
      0,
      h,
    );
  } else if (kind === "hall") {
    const a = w / 2,
      b = d / 2;
    const edge = Array.from({ length: 19 }, (_, j) =>
      point(a * 0.54 + a * 0.46 * Math.sin((j * Math.PI) / 18), -b * Math.cos((j * Math.PI) / 18)),
    );
    add(
      "body",
      "extrude2d(" + loop([point(-a, -b), ...edge, point(-a, b)]) + ",0," + real(h) + ")",
    );
    add("cap", tapered(w * 0.91, d * 0.97, rise, 0.56), -w * 0.045, 0, h);
  } else {
    add("body", box(w, d, h));
    if (kind === "tower") {
      for (const side of [-1, 1])
        add(side === 1 ? "right" : "left", box(0.55, d, rise - 0.36), side * (w / 2 - 0.275), 0, h);
      add("cap", box(w + 0.58, d + 0.6, 0.36), 0, 0, h + rise - 0.36);
    } else if (rise) {
      const form =
        kind === "entry"
          ? tapered(d + 0.95, w + 1.2, rise, 0.96) + " | rot(0,0,90)"
          : tapered(w + 0.95, d + 1.2, rise, kind === "teaching" ? 0.99 : 0.66);
      add("roof", form, 0, 0, h);
    }
  }
  return lines;
}

export const selected = survey.map((b) => ({
  ...b,
  parts: b.wings.map((id) => {
    const w = wings.find((w) => w.id === id);
    if (!w) throw new Error("Unknown wing " + id);
    return w;
  }),
}));
export const source = (b: (typeof selected)[number]) =>
  [
    "# XMU 377509 / " + b.id + " / " + (b.map ?? "map illustration only") + " / metres, Z up",
    'units("m")',
    ...b.parts.flatMap(envelope),
    "",
  ].join("\n");

export async function whiteboxes(write = false) {
  const engine = await loadSculta(),
    io = new NodeIO(),
    out = resolve(root, "dist/landmarks/white");
  if (write) await mkdir(out, { recursive: true });
  const records = [];
  // One triangle list for all forty surveyed wings. Keep the transformed
  // world coordinates and the picking ID at each vertex. No authoring
  // dependencies or individual GLBs are needed in the whitebox viewer.
  const triangles: number[] = [],
    owners: number[] = [];
  for (const b of selected) {
    const program = source(b),
      path = resolve(root, "models/landmarks/white/" + b.id + ".sculta");
    const session = engine.createSession();
    try {
      const result = session.eval(program, { strict: true, unit: "m" });
      assert(result.ok && !result.boolean_approximate, b.id + " " + result.text.slice(0, 400));
      for (const [key, shape] of Object.entries(result.parts))
        assert(
          shape.watertight &&
            shape.consistent_winding &&
            shape.volume > 0 &&
            !shape.nan_verts &&
            !shape.boundary_edges &&
            !shape.non_manifold_edges &&
            !shape.degenerate_faces,
          key,
        );
      const bytes = session.exportSceneBytes("glb").slice();
      const doc = await io.readBinary(bytes);
      const nodes = doc.getRoot().listNodes();
      assert.equal(nodes.length, Object.keys(result.parts).length);
      // Sculta shares compatible mesh primitives. Check the actual geometry after instancing.
      const vertices = new Map(
        nodes.map((n) => {
          const m = new Matrix4().fromArray(n.getWorldMatrix());
          const pos = n.getMesh()!.listPrimitives()[0]!.getAttribute("POSITION")!;
          const v = Array.from({ length: pos.getCount() }, (_, i) =>
            new Vector3().fromArray(pos.getElement(i, [])).applyMatrix4(m),
          );
          return [n, v] as const;
        }),
      );
      for (const part of b.parts) {
        const prefix = part.id.replaceAll("-", "_") + "_";
        const body = nodes.find((n) => n.getName() === prefix + "body");
        assert(body, part.id);
        const points = vertices.get(body)!;
        const bounds = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
        for (const v of points) {
          const dx = v.x - part.x,
            dz = v.z - part.z;
          const c = Math.cos(part.yaw),
            s = Math.sin(part.yaw);
          const coords = [dx * c - dz * s, dx * s + dz * c, v.y];
          coords.forEach((v, j) => {
            bounds[j * 2] = Math.min(bounds[j * 2]!, v);
            bounds[j * 2 + 1] = Math.max(bounds[j * 2 + 1]!, v);
          });
        }
        const w = part.w * (part.id === "music" ? 0.846 : 1),
          d = part.d * (part.id === "music" ? 1.14 : 1);
        const expected = [
          -w / 2,
          w / 2,
          -d / 2,
          d / 2,
          0,
          part.h * (part.kind === "library" || part.kind === "rear" ? 0.78 : 1),
        ];
        assert(
          bounds.every((v, i) => Math.abs(v - expected[i]!) < 0.002),
          part.id + " transformed bounding box " + bounds + " vs " + expected,
        );
        const peak = Math.max(
          ...nodes
            .filter((n) => n.getName().slice(0, n.getName().lastIndexOf("_") + 1) === prefix)
            .flatMap((n) => vertices.get(n)!.map((v) => v.y)),
        );
        assert(Math.abs(peak - part.h - part.rise) < 0.002, part.id + " roof height " + peak);
      }
      for (const n of nodes) {
        const name = n.getName();
        const wing = name.slice(0, name.lastIndexOf("_")).replaceAll("_", "-");
        assert(b.wings.includes(wing), name);
        const owner = wings.findIndex((w) => w.id === wing) + 1;
        assert(owner > 0 && owner < 256);
        const points = vertices.get(n)!;
        const primitives = n.getMesh()!.listPrimitives();
        assert.equal(primitives.length, 1);
        const indices = primitives[0]!.getIndices()!;
        for (let i = 0; i < indices.getCount(); i++) {
          const { x, y, z } = points[indices.getScalar(i)]!;
          triangles.push(x, y, z);
          owners.push(owner);
        }
      }
      if (write) {
        await Bun.write(path, program);
        await Bun.write(resolve(out, b.id + ".glb"), bytes);
      } else
        assert.equal(await Bun.file(path).text(), program, b.id + " has stale whitebox source");
      records.push({
        id: b.id,
        wings: b.parts.length,
        solids: nodes.length,
        bytes: bytes.byteLength,
      });
    } finally {
      session.free();
    }
  }
  if (write) await Bun.write(resolve(out, "footprints.json"), JSON.stringify(selected, null, 2));
  const mass = Buffer.concat([
    Buffer.from(Float32Array.from(triangles).buffer),
    Buffer.from(owners),
  ]);
  const asset = resolve(root, "source-code/frontend-web-ux/src/assets/massing.bin");
  if (write) await Bun.write(asset, mass);
  else
    assert(
      mass.equals(await Bun.file(asset).bytes()),
      "Run bun run models:white to update campus massing",
    );
  return records;
}
if (import.meta.main) console.table(await whiteboxes(true));
