import { expect, test } from "bun:test";
import { brotliCompressSync, constants } from "node:zlib";
import { heroTransfer, packHero, unpackHero } from "../src/pages/home/hero-transfer";

const loadHero = () =>
  Bun.file(new URL("../public/assets/hero.glb", import.meta.url)).arrayBuffer();

test("the compact hero restores the complete source GLB including skin, outfits and poses", async () => {
  const source = await loadHero();
  const packed = packHero(source.slice(0));
  expect(heroTransfer).toBe("hero-v2.bin");
  const compressed = brotliCompressSync(Buffer.from(packed), {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  });
  expect(compressed.length).toBeLessThan(105000);
  expect(Buffer.from(unpackHero(packed)).equals(Buffer.from(source))).toBe(true);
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
