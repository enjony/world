import { expect, spyOn, test } from "bun:test";
import { Scene } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Game } from "../src/pages/home/game";
import { transit } from "../src/pages/home/transit";
import { packGeometry } from "../src/shared/geometry-transfer";
import { type ModelParts, partBytes } from "../src/shared/parts";
import { warmBrowser } from "./warm-browser";

const source = new URL("../src/pages/home/transit.glb", import.meta.url);

test("a failed development bus request leaves the scene untouched until a manual retry", async () => {
  const load = spyOn(GLTFLoader.prototype, "loadAsync").mockRejectedValue(new Error("offline"));
  try {
    const scene = new Scene();
    await expect(transit(scene, new Game(), false)).rejects.toThrow("offline");
    expect(load.mock.calls).toEqual([[source.href]]);
    expect(scene.children).toHaveLength(0);
  } finally {
    load.mockRestore();
  }
});

test("a packed bus kit preserves the Blender source and uses the requested priority", async () => {
  const original = await Bun.file(source).arrayBuffer();
  const frame = Bun.zstdCompressSync(new Uint8Array(packGeometry(original.slice(0))), {
    level: 19,
  });
  expect(frame.length).toBeLessThanOrEqual(partBytes);
  const digest = new Bun.CryptoHasher("sha256").update(frame).digest("hex").slice(0, 16);
  const url = "/assets/transit-" + digest + ".bin";
  const globals: {
    fetch: (url: RequestInfo | URL, options?: RequestInit) => Promise<Response>;
    __MODEL_PATHS__?: Record<string, ModelParts>;
  } = globalThis;
  const previous = globals.__MODEL_PATHS__;
  const browser = warmBrowser();
  browser.page.hidden = true;
  const fetch = spyOn(globals, "fetch").mockImplementation(
    async () => new Response(new Uint8Array(frame)),
  );
  try {
    globals.__MODEL_PATHS__ = {
      "/assets/transit.bin": { raw: original.byteLength, bytes: frame.length, files: [url] },
    };
    // The transfer module snapshots the catalog at initialization.
    const module = "../src/pages/home/model-transfer.ts?" + crypto.randomUUID();
    const { modelBytes }: typeof import("../src/pages/home/model-transfer") = await import(module);
    for (const background of [false, true]) {
      const [model, shared] = await Promise.all([
        modelBytes("transit.glb", background),
        modelBytes("transit.glb", background),
      ]);
      expect(shared).toBe(model);
      expect(Buffer.from(model).equals(Buffer.from(original))).toBe(true);
    }
    expect(fetch.mock.calls.map(([path, options]) => [path, options?.priority])).toEqual([
      [url, "high"],
      [url, "low"],
    ]);
  } finally {
    if (previous) globals.__MODEL_PATHS__ = previous;
    else delete globals.__MODEL_PATHS__;
    fetch.mockRestore();
    browser.restore();
  }
});
