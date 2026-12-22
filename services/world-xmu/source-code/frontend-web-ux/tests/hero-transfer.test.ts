import { expect, test } from "bun:test";
import { expandModel } from "../src/shared/expand-model";
import { packHero } from "../../development-automation/hero";
import { heroChannels, unpackHero } from "../src/pages/home/hero-transfer";

const loadHero = () =>
  Bun.file(new URL("../public/assets/hero.glb", import.meta.url)).arrayBuffer();

test("the compact hero restores the complete source GLB including skin, outfits and poses", async () => {
  const source = await loadHero();
  const packed = packHero(source.slice(0));
  const frame = Bun.zstdCompressSync(new Uint8Array(packed), { level: 19 });
  expect(frame.byteLength).toBeLessThan(82_000);
  const decoded = expandModel({
    buffer: new Uint8Array(frame).buffer,
    raw: source.byteLength,
    encoding: "hero",
  });
  expect(Buffer.from(decoded).equals(Buffer.from(source))).toBe(true);
});

test("a primitive with an incompatible normal remains lossless", async () => {
  const source = await loadHero();
  const header = new DataView(source).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(source, 20, header)));
  const primitive = glb.meshes[0].primitives[0];
  const normal = glb.accessors[primitive.attributes.NORMAL];
  const view = glb.bufferViews[normal.bufferView];
  const start = 28 + header + (view.byteOffset ?? 0) + (normal.byteOffset ?? 0);
  const vector = new Float32Array(source, start, 3);
  const x = 1 / Math.PI;
  vector.set([x, Math.sqrt(1 - x * x), -0]);
  const packed = packHero(source.slice(0));
  expect(
    Buffer.from(packed, start, normal.count * 12).equals(
      Buffer.from(source, start, normal.count * 12),
    ),
  ).toBe(true);
  expect(Buffer.from(unpackHero(packed)).equals(Buffer.from(source))).toBe(true);
});

test("a late precision mismatch keeps only affected normal accessors uncompressed", async () => {
  const source = await loadHero();
  const { primitives } = heroChannels(source);
  const affected = new Set([0, Math.floor(primitives.length / 2), primitives.length - 1]);
  for (const i of affected) {
    const { byteOffset, byteLength } = primitives[i]!.normals;
    const x = 1 / Math.PI;
    new Float32Array(source, byteOffset + byteLength - 12, 3).set([x, Math.sqrt(1 - x * x), -0]);
  }
  const packed = packHero(source.slice(0));
  for (const [i, { normals }] of primitives.entries()) {
    const { byteOffset, byteLength } = normals;
    const before = Buffer.from(source, byteOffset, byteLength);
    expect(Buffer.from(packed, byteOffset, byteLength).equals(before)).toBe(affected.has(i));
  }
  expect(Buffer.from(unpackHero(packed)).equals(Buffer.from(source))).toBe(true);
});
