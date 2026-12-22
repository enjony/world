import { expect, test } from "bun:test";
import * as T from "three";
import { Resources } from "@libraries/city-runtime/resources";
import { stock } from "../src/stock";

const files = {
  building_k: [
    ["a", 1],
    ["b", 1],
    ["c", 1],
  ],
  building_d: "d",
  building_skyscraper_a: "west-a",
  building_skyscraper_c: "west-c",
} as const;
const nearby = { x: 68, z: 5, yaw: 0, pitch: 0 };
const near = { ...nearby, x: 72 };
const island = { ...nearby, x: -637, z: -846.15 };
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

function fixture(holdDecoder = false) {
  const requests: {
    file: string;
    priority: string;
    cache?: string;
    signal: AbortSignal;
    finish: (status?: number) => void;
  }[] = [];
  let enabled = true;
  const queue = new Resources(
    () => enabled,
    (file, options) =>
      new Promise<Response>((resolve, reject) => {
        const signal = options.signal!;
        signal.addEventListener("abort", () => reject(Error("suspended")), { once: true });
        requests.push({
          file,
          priority: (options as RequestInit & { priority: string }).priority,
          cache: options.cache,
          signal,
          finish: (status = 200) => resolve(new Response(file, { status })),
        });
      }),
  );
  const decoder = Promise.withResolvers<void>();
  if (!holdDecoder) decoder.resolve();
  const mounted: number[] = [];
  const models = stock(
    new T.MeshBasicMaterial(),
    (count) => mounted.push(count),
    async () => {
      await decoder.promise;
      return {
        async asset(name: string, background = false) {
          if (name !== "building_k") throw Error("unexpected model " + name);
          await queue.read(files.building_k, background);
          return new T.Group().add(new T.Mesh(new T.BoxGeometry()));
        },
      };
    },
    queue,
  );
  // The surveyed site centre is 87.45 m from the approach, then 83.45 m
  // from the next position. The actual foreground boundary is 86 m.
  models.add([1554824432, 16.25, "type", [146, -2.3, 157.6, -6.4, 164.9, 13.6, 153.3, 17.8]]);
  return {
    requests,
    mounted,
    decoder,
    async move(p: typeof nearby, online = true) {
      models.nearbyModels(p, files, [], online);
      if (online) models.focus(enabled);
      await settle();
    },
    prefetch(allowed: boolean) {
      enabled = allowed;
      queue.pump();
    },
  };
}

test("leaving after promotion suspends the full model and reconnect cannot wake it on the island", async () => {
  const { requests, move, prefetch, mounted } = fixture();
  await move(nearby);
  expect(requests.map((r) => r.priority)).toEqual(["low", "low"]);
  await move(near);
  expect(requests.map((r) => r.priority)).toEqual(["low", "low", "high"]);
  prefetch(false);
  expect(requests.every((r) => !r.signal.aborted)).toBe(true);
  await move(island, false);
  expect(requests.every((r) => r.signal.aborted)).toBe(true);
  prefetch(true);
  await move(island);
  expect(requests).toHaveLength(3);
  prefetch(false);
  await move(near);
  expect(requests.slice(3).map((r) => [r.file, r.priority])).toEqual([
    ["a", "high"],
    ["b", "high"],
    ["c", "high"],
  ]);
  for (const r of requests.slice(3)) r.finish();
  await move(near);
  expect(mounted).toEqual([1]);
});

test("a delayed decoder cannot issue a stale foreground request after travel", async () => {
  const { requests, move, decoder } = fixture(true);
  await move(near);
  await move(island);
  decoder.resolve();
  await settle();
  expect(requests).toHaveLength(0);
  await move(nearby);
  expect(requests.map((r) => r.priority)).toEqual(["low", "low"]);
});

test("walking back out of range restores the two-slot cap and Data Saver pause", async () => {
  const { requests, move, prefetch, mounted } = fixture();
  await move(near);
  expect(requests.map((r) => r.priority)).toEqual(["high", "high", "high"]);
  await move(nearby);
  expect(requests.map((r) => r.signal.aborted)).toEqual([false, false, true]);
  prefetch(false);
  await move(nearby);
  expect(requests).toHaveLength(3);
  expect(requests.every((r) => r.signal.aborted)).toBe(true);
  prefetch(true);
  expect(requests.slice(3).map((r) => r.priority)).toEqual(["low", "low"]);
  requests[3]!.finish();
  await settle();
  expect(requests[5]).toMatchObject({ file: "c", priority: "low" });
  requests[4]!.finish();
  requests[5]!.finish();
  await settle();
  expect(mounted).toEqual([1]);
});

test("a delayed decoder honours an approach made while prefetch is disabled", async () => {
  const { requests, move, decoder, prefetch } = fixture(true);
  await move(nearby);
  prefetch(false);
  await move(near);
  decoder.resolve();
  await settle();
  expect(requests.map((r) => r.priority)).toEqual(["high", "high", "high"]);
});

for (const timing of ["before", "after"] as const) {
  test(`a preload failing ${timing} promotion retries only the missing chunk on demand`, async () => {
    const { requests, move, prefetch, mounted } = fixture();
    await move(nearby);
    requests[0]!.finish();
    await settle();
    expect(requests.map((r) => r.file)).toEqual(["a", "b", "c"]);
    if (timing === "after") await move(near);
    requests[1]!.finish(503);
    await settle();
    if (timing === "before") {
      await move(nearby);
      expect(requests).toHaveLength(3);
    }
    await move(near);
    expect(requests.map((r) => r.file)).toEqual(["a", "b", "c", "b"]);
    expect(requests[3]).toMatchObject({ priority: "high", cache: "reload" });
    prefetch(false);
    expect(requests[2]!.signal.aborted).toBe(false);
    requests[2]!.finish();
    requests[3]!.finish();
    await settle();
    await move(near);
    expect(mounted).toEqual([1]);
    expect(requests).toHaveLength(4);
  });
}
