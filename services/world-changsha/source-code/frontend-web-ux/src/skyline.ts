import { westApproach as road } from "./waterfront";
import { Batch, frame, tone } from "./mesh";
import { sample, type Vec } from "./geography";
import { Flags } from "./finishes";
import { stripRoad } from "./terrain";
import * as T from "three";
// The city silhouette uses the separately tagged towers, never adding
// podium height twice. The detailed footprint takes over in the loaded band.
import peaks from "../../../data/survey/peaks.json" with { type: "json" };
import type { Block } from "./district-data";
import { batchBlock } from "./blocks";
import hill from "../../../data/survey/yuelu.json" with { type: "json" };
import outlines from "../../../data/survey/outlines.json" with { type: "json" };

export function skyline(material: T.Material) {
  const b = new Batch();
  for (const row of peaks as Block[]) {
    const [id, h, , p] = row;
    const glass = id === 527545451 || id === 527545453;
    const wall = glass ? 0x718f9a : 0x76828b;
    b.surface = 11;
    batchBlock(b, row, wall, 0x535f63);
    // A short rooftop setback and maintenance core belong inside each
    // silhouette. IFS has continuous full-height fins on the main faces.
    if (glass) {
      const x = (p[0]! + p[4]!) / 2,
        z = (p[1]! + p[5]!) / 2;
      const w = Math.hypot(p[2]! - p[0]!, p[3]! - p[1]!),
        d = Math.hypot(p[4]! - p[2]!, p[5]! - p[3]!);
      const a = Math.atan2(p[3]! - p[1]!, p[2]! - p[0]!);
      const { box } = frame(b, x, z, a);
      b.surface = 0;
      for (const sign of [-1, 1]) {
        for (let j = -6; j <= 6; j++)
          box((j * w) / 13, h * 0.5, sign * d * 0.501, 0.54, h, 0.55, 0xafb9bc);
        for (let j = -5; j <= 5; j++)
          box(sign * w * 0.5, h * 0.5, (j * d) / 11, 0.61, h, 0.71, 0xb9c1c3);
      }
      for (let j = 0; j < 4; j++) box(0, h - 2 - j * 4, 0, w + 0.38, 1.71, d + 0.38, 0xbec8cb);
      for (let j = 1; j < 4; j++) box(0, (h * j) / 4, 0, w + 0.44, 3.1, d + 0.44, 0x556473);
    }
  }
  const city = b.finish("城东天际线", material);
  city.castShadow = false;
  return city;
}

// Above the river haze the upper slopes remain visible past the downtown
// fog distance. Grid values are elevations over the local game reference.
export function mountain() {
  const b = new Batch();
  function point(i: number, j: number): Vec {
    const z = hill.z + j * hill.step,
      x = hill.x - i * hill.step;
    const h = hill.rows[j]![i]!;
    // Taper the first few cells under the west plateau, outside the
    // traversable zone. Exclude buildings and canopy from street grades.
    const edge = Math.min(1, i / 5, (hill.rows.length - 1 - j) / 4, j / 4);
    return [x, Math.max(0, h) * edge - 3 * (1 - edge), z];
  }
  for (let j = 1; j < hill.rows.length; j++)
    for (let i = 1; i < hill.rows[j]!.length; i++) {
      const p = point(i - 1, j - 1),
        q = point(i - 1, j),
        r = point(i, j),
        s = point(i, j - 1);
      const color = tone(r[1] > 125 ? 0x4a7147 : 0x496242, 0.87 + sample(j * 151 + i) * 0.217);
      b.tri(p, r, q, color);
      b.tri(p, s, r, color);
    }
  const mat = new T.MeshLambertMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    float depth=length(vViewPosition);
    float air=exp(-.000000167*depth*depth);
    outgoingLight=mix(vec3(.727,.805,.844),outgoingLight,air);
    #include <opaque_fragment>`,
    );
  };
  const ridge = b.finish("岳麓山 · Copernicus GLO-30", mat);
  ridge.castShadow = ridge.receiveShadow = false;
  return ridge;
}

// One silhouette per distant building. Remove the whole matching strip
// as soon as the actual survey and its collision surfaces arrive.
export function horizon(parent: T.Group, material: T.Material) {
  const meshes = outlines.map((rows, i) => {
    if (!rows.length) return;
    const b = new Batch();
    b.surface = 11;
    for (const [x, z, w, d, h] of rows as [number, number, number, number, number][]) {
      const tint = h > 37 ? 0x738b98 : 0xb0aba4;
      b.box(x, h / 2, z, w, h, d, tone(tint, 0.83 + sample(x * 1337 + z) * 0.32));
    }
    const mesh = b.finish("沿江城市轮廓 " + i, material);
    mesh.castShadow = false;
    parent.add(mesh);
    return mesh;
  });
  return (i: number) => {
    const mesh = meshes[i];
    if (mesh) {
      parent.remove(mesh);
      mesh.geometry.dispose();
      meshes[i] = undefined;
    }
  };
}

export function westRoad(b: Batch) {
  b.surface = Flags;
  stripRoad(b, road, 24, 0.009, 0xb1ab9b);
  b.surface = 0;
  stripRoad(b, road, 17, 0.015, 0x68696a);
  for (const dir of [-1, 1]) stripRoad(b, road, 0.148, 0.032, 0xe8ae51, dir * 0.12);
}
