import { warmBrowser } from "./warm-browser";
import { wearsArmor } from "../src/pages/home/outfits";
import { packHero } from "../../development-automation/hero";
import { unpackHero } from "../src/pages/home/hero-transfer";
import { expect, spyOn, test } from "bun:test";
import { download, MissingTransfer } from "../src/shared/download";
import { packGeometry } from "../src/shared/geometry-transfer";
import { downloadParts, partBytes } from "../src/shared/parts";
import { warmPause } from "../src/shared/warm";
import { readModel } from "../src/shared/read-model";
import { directView, modelBytes } from "../src/pages/home/model-transfer";
import { packSiming, simingTransfer } from "../src/pages/home/siming-transfer";

function model() {
  const data = new Uint8Array(24);
  data.set(new TextEncoder().encode("glTF"));
  const header = new DataView(data.buffer);
  header.setUint32(4, 2, true);
  header.setUint32(8, data.length, true);
  header.setUint32(12, 4, true);
  data.set(new TextEncoder().encode("JSON{}  "), 16);
  return data;
}

function replaceProperty(target: object, key: string, value: unknown) {
  const original = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, value });
  return () => {
    if (original) Object.defineProperty(target, key, original);
    else Reflect.deleteProperty(target, key);
  };
}

// A fresh module snapshots the fixture's release catalog and starts with
// an empty cache, including when Bun repeats a test in the same process.
function freshTransfers(): Promise<typeof import("../src/pages/home/model-transfer")> {
  const path = "../src/pages/home/model-transfer.ts?" + crypto.randomUUID();
  return import(path);
}

test("gate and direct visits warm only the selected suit and share it with the player", async () => {
  const location = { search: "" };
  const restoreLocation = replaceProperty(globalThis, "location", location);
  const reads: string[] = [];
  const restoreFetch = replaceProperty(globalThis, "fetch", async (file: string) => {
    reads.push(file);
    return new Response(model());
  });
  try {
    for (const search of ["", "?gate=danan"]) {
      location.search = search;
      for (const outfit of [undefined, 3, 0, 1, 2]) {
        reads.length = 0;
        const { warmModels, heroFile, campusFile, modelBytes } = await freshTransfers();
        const armor = outfit === undefined || outfit === 3;
        const file = armor ? "egret.glb" : "hero.glb";
        expect(heroFile(armor)).toBe(file);
        warmModels(wearsArmor(outfit));
        const expected = ["/assets/siming.glb", "/assets/" + file].sort();
        expect(reads.slice().sort()).toEqual(expected);
        await Promise.all([modelBytes(campusFile), modelBytes(file)]);
        expect(reads.slice().sort()).toEqual(expected);
      }
    }
  } finally {
    restoreFetch();
    restoreLocation();
  }
});

test("claiming a paused approach uses all network slots before either initial response arrives", async () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  const restore = replaceProperty(globalThis, "document", page);
  const files = Array.from({ length: 10 }, (_, i) => i + ".bin");
  try {
    for (const protocol of ["http/1.1", "h2", "h3"]) {
      page.hidden = false;
      const hold = Promise.withResolvers<void>();
      const pause = warmPause();
      const reads: string[] = [];
      const result = downloadParts(
        { bytes: files.length * partBytes, files },
        {
          protocol,
          speculative: pause,
          async request(file, options) {
            reads.push(file + " " + options.priority);
            await hold.promise;
            return new Response(new Uint8Array(partBytes));
          },
        },
      );
      try {
        expect(reads).toEqual(["0.bin low", "1.bin low"]);
        pause.select(false);
        page.hidden = true;
        pause.claim("high");
        await Bun.sleep(0);
        expect(reads).toHaveLength(protocol === "http/1.1" ? 5 : 8);
      } finally {
        hold.resolve();
      }
      await result;
      expect(reads).toEqual(files.map((file, i) => file + (i < 2 ? " low" : " high")));
    }
  } finally {
    restore();
  }
});

test("turning away drains in-flight reads, makes room for the next approach and keeps earlier bytes", async () => {
  const source = await Bun.file(
    new URL("../public/assets/chen-jiageng.glb", import.meta.url),
  ).arrayBuffer();
  const packed = Bun.zstdCompressSync(new Uint8Array(packGeometry(source.slice(0))));
  const fixture = (name: string) => ({
    bytes: packed.byteLength,
    raw: source.byteLength,
    files: Array.from({ length: Math.ceil(packed.byteLength / partBytes) }, (_, i) => name + i),
  });
  const a = fixture("a"),
    b = fixture("b");
  const page = Object.assign(new EventTarget(), { hidden: false });
  const restorePage = replaceProperty(globalThis, "document", page);
  const restoreWindow = replaceProperty(globalThis, "window", new EventTarget());
  const restoreCatalog = replaceProperty(globalThis, "__MODEL_PATHS__", {
    "/assets/a.bin": a,
    "/assets/b.bin": b,
  });
  const first = Promise.withResolvers<void>(),
    second = Promise.withResolvers<void>();
  const reads: string[] = [];
  let aborted = 0;
  const restoreFetch = replaceProperty(
    globalThis,
    "fetch",
    async (file: string, options: RequestInit) => {
      reads.push(file + " " + options.priority);
      options.signal?.addEventListener("abort", () => aborted++);
      await (file.startsWith("a") ? first.promise : second.promise);
      const offset = Number(file.slice(1)) * partBytes;
      return new Response(packed.slice(offset, offset + partBytes));
    },
  );
  try {
    const transfer = await freshTransfers();
    transfer.warmNearby("a.glb");
    transfer.warmNearby("b.glb");
    expect(reads).toEqual(["a0 low", "a1 low"]);
    first.resolve();
    await Bun.sleep(0);
    expect(reads).toEqual(["a0 low", "a1 low", "b0 low", "b1 low"]);
    page.hidden = true;
    second.resolve();
    await Bun.sleep(0);
    transfer.warmNearby();
    page.hidden = false;
    page.dispatchEvent(new Event("visibilitychange"));
    await Bun.sleep(0);
    expect(reads).toHaveLength(4);
    const claimed = transfer.modelBytes("a.glb");
    transfer.warmNearby();
    expect(Buffer.from(await claimed).equals(Buffer.from(source))).toBe(true);
    expect(reads.slice(4)).toEqual(a.files.slice(2).map((file) => file + " high"));
    transfer.warmNearby("b.glb");
    await Bun.sleep(0);
    expect(Buffer.from(await transfer.modelBytes("b.glb")).equals(Buffer.from(source))).toBe(true);
    expect(reads.slice(a.files.length + 2)).toEqual(b.files.slice(2).map((file) => file + " low"));
    expect(aborted).toBe(0);
  } finally {
    first.resolve();
    second.resolve();
    restoreFetch();
    restoreCatalog();
    restoreWindow();
    restorePage();
  }
});

test("an evicted approach drains without cancelling or poisoning a later visit", async () => {
  const catalog = Object.fromEntries(
    ["a", "b", "c"].map((name) => [
      "/assets/" + name + ".bin",
      { bytes: 3 * partBytes, files: [name + 0, name + 1, name + 2] },
    ]),
  );
  const restoreCatalog = replaceProperty(globalThis, "__MODEL_PATHS__", catalog);
  const restorePage = replaceProperty(globalThis, "document", new EventTarget());
  const gate = Promise.withResolvers<void>();
  const reads: string[] = [];
  let cancelled = 0;
  const restoreFetch = replaceProperty(
    globalThis,
    "fetch",
    async (file: string, options: RequestInit) => {
      reads.push(file);
      options.signal?.addEventListener("abort", () => cancelled++);
      await gate.promise;
      return new Response(new Uint8Array(partBytes));
    },
  );
  try {
    const { warmNearby } = await freshTransfers();
    warmNearby("a.glb");
    warmNearby("b.glb");
    warmNearby("c.glb");
    expect(reads).toEqual(["a0", "a1"]);
    gate.resolve();
    await Bun.sleep(0);
    expect(reads).toEqual(["a0", "a1", "c0", "c1", "c2"]);
    warmNearby("a.glb");
    await Bun.sleep(0);
    expect(reads.slice(5)).toEqual(["a0", "a1", "a2"]);
    expect(cancelled).toBe(0);
  } finally {
    gate.resolve();
    restoreFetch();
    restorePage();
    restoreCatalog();
  }
});

test("a retired speculative URL cannot wake more optional readers", async () => {
  const restore = replaceProperty(globalThis, "document", new EventTarget());
  const reads: string[] = [];
  try {
    await expect(
      downloadParts(
        { bytes: 4 * partBytes, files: ["retired.bin", "slow.bin", "unused.bin", "last.bin"] },
        {
          speculative: warmPause(),
          async request(file) {
            reads.push(file);
            if (file === "retired.bin") return new Response(null, { status: 404 });
            return new Response(new Uint8Array(partBytes));
          },
        },
      ),
    ).rejects.toBeInstanceOf(MissingTransfer);
    expect(reads).toEqual(["retired.bin", "slow.bin"]);
  } finally {
    restore();
  }
});

test("an optional retry checks the current view and connection after backoff", async () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  const network = { saveData: false };
  const restorePage = replaceProperty(globalThis, "document", page);
  const restoreNetwork = replaceProperty(navigator, "connection", network);
  try {
    for (const reason of ["hidden", "away", "metered", "retired", "claimed", "still nearby"]) {
      page.hidden = network.saveData = false;
      const pause = warmPause();
      const failure = new Error("network interrupted");
      let calls = 0;
      const transfer = downloadParts(
        { files: ["first.bin"], bytes: 1 },
        {
          speculative: pause,
          async request() {
            if (++calls === 1) throw failure;
            return new Response(new Uint8Array([42]));
          },
        },
      );
      await Bun.sleep(5);
      if (reason === "hidden") page.hidden = true;
      if (reason === "away" || reason === "claimed") pause.select(false);
      if (reason === "metered") network.saveData = true;
      if (reason === "retired") pause.retire();
      if (reason === "claimed") pause.claim("high");
      if (reason === "claimed" || reason === "still nearby") {
        expect(new Uint8Array(await transfer)).toEqual(new Uint8Array([42]));
        expect(calls).toBe(2);
      } else {
        await expect(transfer).rejects.toBe(failure);
        expect(calls).toBe(1);
      }
    }
  } finally {
    restoreNetwork();
    restorePage();
  }
});

test("a suspended model keeps good parts and waits before retrying a failed one", async () => {
  const resume = Promise.withResolvers<void>();
  const requests: string[] = [];
  const pending = downloadParts(
    { bytes: partBytes + 1, files: ["a.bin", "b.bin"] },
    {
      awaitSelection: () => resume.promise,
      request: async (file, { cache }) => {
        requests.push(file + " " + cache);
        if (file === "a.bin") return new Response(new Uint8Array(partBytes).fill(7));
        if (cache === "default") return new Response(null, { status: 503 });
        return new Response(new Uint8Array([9]));
      },
    },
  );
  try {
    await Bun.sleep(400);
    expect(requests).toEqual(["a.bin default", "b.bin default"]);
  } finally {
    resume.resolve();
  }
  const bytes = new Uint8Array(await pending);
  expect(bytes[0]).toBe(7);
  expect(bytes[partBytes]).toBe(9);
  expect(requests).toEqual(["a.bin default", "b.bin default", "b.bin reload"]);
});

test("required parts wait for reconnect and retry only the failed piece", async () => {
  const events = new EventTarget();
  const restoreWindow = replaceProperty(globalThis, "window", events);
  const restoreOnline = replaceProperty(navigator, "onLine", false);
  const calls: string[] = [];
  try {
    const pending = downloadParts(
      { bytes: partBytes + 1, files: ["a.bin", "b.bin"] },
      {
        request: async (file, { cache }) => {
          calls.push(file + " " + cache);
          if (file === "a.bin") return new Response(new Uint8Array(partBytes).fill(7));
          if (navigator.onLine === false) throw new Error("offline");
          return new Response(new Uint8Array([9]));
        },
      },
    );
    // A normal retry would have already started after 250 ms.
    await Bun.sleep(300);
    expect(calls).toEqual(["a.bin default", "b.bin default"]);
    restoreOnline();
    events.dispatchEvent(new Event("online"));
    const bytes = new Uint8Array(await pending);
    expect(bytes[0]).toBe(7);
    expect(bytes[partBytes]).toBe(9);
    expect(calls).toEqual(["a.bin default", "b.bin default", "b.bin reload"]);
  } finally {
    restoreOnline();
    restoreWindow();
  }
});

test("offline waits are cancellable and offline fallbacks never wait", async () => {
  const events = new EventTarget();
  const restoreWindow = replaceProperty(globalThis, "window", events);
  const restoreOnline = replaceProperty(navigator, "onLine", false);
  const removed = spyOn(events, "removeEventListener");
  const controller = new AbortController();
  const failure = new Error("offline");
  let attempts = 0;
  const request = async () => {
    attempts++;
    throw failure;
  };
  try {
    const pending = download("hero.bin", { signal: controller.signal, request });
    await Bun.sleep(0);
    const reason = new Error("cancelled");
    controller.abort(reason);
    await expect(pending).rejects.toBe(reason);
    expect(removed.mock.calls[0]?.[0]).toBe("online");
    await expect(download("overview.bin", { offlineFallback: true, request })).rejects.toBe(
      failure,
    );
    expect(attempts).toBe(2);
  } finally {
    removed.mockRestore();
    restoreOnline();
    restoreWindow();
  }
});

test("a retired speculative transfer does not replay the missing URL", async () => {
  const error = new MissingTransfer("retired.bin");
  const request = spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 404 }));
  try {
    await expect(
      readModel({ bytes: 1, raw: 24, files: ["retired.bin"] }, "geometry", {
        background: false,
        preload: Promise.reject(error),
      }),
    ).rejects.toBe(error);
    expect(request).not.toHaveBeenCalled();
  } finally {
    request.mockRestore();
  }
});

test("only a selected district starts its worker before the last piece and frees it on pause", async () => {
  const files = ["one.bin", "two.bin", "three.bin"];
  const parts = { files, bytes: partBytes * files.length, raw: 3 * 1024 * 1024 };
  const browser = warmBrowser();
  let done = 0;
  let fail = false;
  const opened: number[] = [];
  const decoded: number[] = [];
  const closed: number[] = [];
  let last = Promise.withResolvers<void>();
  class Decoder {
    onmessage!: (event: { data: unknown }) => void;
    constructor() {
      opened.push(done);
      queueMicrotask(() => this.onmessage({ data: "ready" }));
    }
    postMessage(model: { buffer: ArrayBuffer }) {
      expect(model.buffer.byteLength).toBe(parts.bytes);
      decoded.push(done);
      this.onmessage({ data: new ArrayBuffer(parts.raw) });
    }
    terminate() {
      closed.push(done);
    }
  }
  const restoreWorker = replaceProperty(globalThis, "Worker", Decoder);
  const restoreFetch = replaceProperty(globalThis, "fetch", async (file: string) => {
    if (file === files.at(-1)) {
      await last.promise;
      if (fail) return new Response(null, { status: 404 });
    }
    return new Response(new Uint8Array(partBytes));
  });
  function run(pause = () => {}, committed = false) {
    done = 0;
    last = Promise.withResolvers<void>();
    return readModel(parts, "siming", {
      background: !committed,
      awaitSelection: committed ? undefined : () => {},
      progress(n) {
        done = n;
        if (n === 2) {
          pause();
          last.resolve();
        }
      },
    });
  }
  try {
    await run();
    expect(opened).toEqual([1]);
    expect(decoded).toEqual([3]);
    expect(closed).toEqual([3]);
    await run(() => {
      browser.saveData(true);
      browser.saveData(false);
    });
    expect(opened).toEqual([1, 1, 3]);
    expect(decoded).toEqual([3, 3]);
    expect(closed).toEqual([3, 2, 3]);
    fail = true;
    await expect(run()).rejects.toBeInstanceOf(MissingTransfer);
    expect(closed).toEqual([3, 2, 3, 2]);
    for (const hidden of [true, false]) {
      browser.page.hidden = hidden;
      browser.saveData(!hidden);
      await expect(run()).rejects.toBeInstanceOf(MissingTransfer);
    }
    expect(opened).toHaveLength(4);
    expect(decoded).toHaveLength(2);
    // A visible save outside the gate needs the district even on Data Saver.
    fail = false;
    await run(undefined, true);
    expect(opened.at(-1)).toBe(1);
    expect(decoded).toEqual([3, 3, 3]);
    expect(closed.at(-1)).toBe(3);
  } finally {
    restoreFetch();
    restoreWorker();
    browser.restore();
  }
});

test("a ready decoder that dies before the final piece falls back without refetching", async () => {
  const original = await Bun.file(
    new URL("../public/assets/siming.glb", import.meta.url),
  ).arrayBuffer();
  const packed = Bun.zstdCompressSync(new Uint8Array(packSiming(original.slice(0))));
  const files = Array.from({ length: Math.ceil(packed.length / partBytes) }, (_, i) => String(i));
  const last = Promise.withResolvers<void>();
  const browser = warmBrowser();
  const closed: number[] = [];
  let reads = 0;
  let posts = 0;
  let done = 0;
  class Crashed {
    onmessage!: (event: { data: unknown }) => void;
    onmessageerror!: () => void;
    constructor() {
      queueMicrotask(() => {
        this.onmessage({ data: "ready" });
        this.onmessageerror();
        last.resolve();
      });
    }
    postMessage() {
      posts++;
      this.onmessageerror();
    }
    terminate() {
      closed.push(done);
    }
  }
  const restoreWorker = replaceProperty(globalThis, "Worker", Crashed);
  const restoreFetch = replaceProperty(globalThis, "fetch", async (file: string) => {
    reads++;
    if (file === files.at(-1)) await last.promise;
    const offset = Number(file) * partBytes;
    return new Response(packed.slice(offset, offset + partBytes));
  });
  const warning = spyOn(console, "warn").mockImplementation(() => {});
  try {
    const bytes = await readModel(
      { bytes: packed.length, raw: original.byteLength, files },
      "siming",
      {
        background: false,
        awaitSelection() {},
        progress(n) {
          done = n;
          if (n === files.length - 1) last.resolve();
        },
      },
    );
    expect(Buffer.from(bytes).equals(Buffer.from(original))).toBe(true);
    expect(posts).toBe(0);
    expect(closed).toHaveLength(1);
    expect(closed[0]).toBeLessThan(files.length);
    expect(warning).toHaveBeenCalledTimes(1);
    expect(reads).toBe(files.length);
  } finally {
    warning.mockRestore();
    restoreFetch();
    restoreWorker();
    browser.restore();
  }
});

test("a worker failure after receiving compressed bytes decodes locally without redownloading", async () => {
  const source = await Bun.file(
    new URL("../public/assets/watersports.glb", import.meta.url),
  ).arrayBuffer();
  const packed = new Uint8Array(Bun.zstdCompressSync(new Uint8Array(packGeometry(source.slice(0)))))
    .buffer;
  const files = Array.from(
    { length: Math.ceil(packed.byteLength / partBytes) },
    (_, i) => i + ".bin",
  );
  let received = 0;
  let stopped = false;
  class FailedWorker {
    onmessage!: (event: { data: unknown }) => void;
    onmessageerror!: () => void;
    constructor() {
      queueMicrotask(() => this.onmessage({ data: "ready" }));
    }
    postMessage(model: { buffer: ArrayBuffer }, transfer: ArrayBuffer[] = []) {
      received = structuredClone(model, { transfer }).buffer.byteLength;
      this.onmessageerror();
    }
    terminate() {
      stopped = true;
    }
  }
  const restoreWorker = replaceProperty(globalThis, "Worker", FailedWorker);
  const request = spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 404 }));
  const warning = spyOn(console, "warn").mockImplementation(() => {});
  try {
    const result = await readModel(
      { bytes: packed.byteLength, raw: source.byteLength, files },
      "geometry",
      {
        background: false,
        preload: Promise.resolve(packed),
      },
    );
    expect(received).toBeGreaterThan(0);
    expect(received).toBe(packed.byteLength);
    expect(stopped).toBe(true);
    expect(warning).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
    expect(Buffer.from(result).equals(Buffer.from(source))).toBe(true);
  } finally {
    warning.mockRestore();
    request.mockRestore();
    restoreWorker();
  }
});

test("a fragmented model keeps downloading past the idle deadline while bytes arrive", async () => {
  const source = model();
  let attempts = 0;
  const bytes = await download("hero.bin", {
    idleMs: 100,
    request: async (_, { signal }) => {
      attempts++;
      return new Response(
        new ReadableStream({
          async start(controller) {
            signal!.addEventListener("abort", () => controller.error(new Error("idle")));
            for (let i = 0; i < source.length; i += 3) {
              await Bun.sleep(20);
              if (signal!.aborted) return;
              controller.enqueue(source.subarray(i, i + 3));
            }
            controller.close();
          },
        }),
      );
    },
  });
  expect(bytes).toEqual(source);
  expect(attempts).toBe(1);
});

test("stalls before headers and partway through the body retry with fresh responses", async () => {
  const calls: string[] = [];
  const source = model();
  const bytes = await download("hero.bin", {
    idleMs: 30,
    request: async (_, { cache, signal }) => {
      calls.push(cache!);
      if (calls.length === 1)
        return new Promise<Response>((_, reject) => {
          signal!.addEventListener("abort", () => reject(new Error("no response")));
        });
      if (calls.length === 2)
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(source.subarray(0, 20));
              signal!.addEventListener("abort", () => controller.error(new Error("body stopped")));
            },
          }),
        );
      return new Response(source);
    },
  });
  expect(bytes).toEqual(source);
  expect(calls).toEqual(["default", "reload", "reload"]);
});

test("a malformed model or truncated body never reaches the parser", async () => {
  const good = model();
  const invalid = good.slice();
  new DataView(invalid.buffer).setUint32(8, 0xffffffff, true);
  const responses = [invalid, good.subarray(0, 21), good];
  const bytes = await download("hero.bin", {
    request: async () => new Response(responses.shift()),
  });
  expect(bytes).toEqual(good);
  expect(responses).toHaveLength(0);
});

test("a retired packed model immediately reports a missing transfer", async () => {
  let attempts = 0;
  await expect(
    download("hero.bin", {
      request: async () => {
        attempts++;
        return new Response(null, { status: 404 });
      },
    }),
  ).rejects.toBeInstanceOf(MissingTransfer);
  expect(attempts).toBe(1);
});

test("overlapping consumers share exactly one Siming fetch and one in-place decode", async () => {
  const original = await Bun.file(
    new URL("../public/assets/siming.glb", import.meta.url),
  ).arrayBuffer();
  const packed = packSiming(original.slice(0));
  const request = spyOn(globalThis, "fetch").mockResolvedValue(new Response(packed));
  try {
    const [a, b] = await Promise.all([modelBytes(simingTransfer), modelBytes(simingTransfer)]);
    expect(request).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(Buffer.from(a).equals(Buffer.from(original))).toBe(true);
  } finally {
    request.mockRestore();
  }
});

test("direct campus views start all building layers before the first photo", () => {
  for (const args of [
    "?gate=south",
    "?place=情人谷水上训练基地&angle=3",
    "?scene=kindergarten&angle=4",
    "?college=law",
  ])
    expect(directView(args)).toBe(true);
  for (const args of ["", "?quality=balanced", "?still=4k", "?utm_source=college"])
    expect(directView(args)).toBe(false);
});

test("same-length corruption of a hashed model retries with a fresh response", async () => {
  const good = model();
  const hash = new Bun.CryptoHasher("sha256").update(good).digest("hex").slice(0, 16);
  const bad = good.slice();
  bad[21] = 0;
  const calls: string[] = [];
  const bytes = await download("/assets/hero-" + hash + ".bin", {
    request: async (_, { cache }) => {
      calls.push(cache!);
      return new Response(calls.length === 1 ? bad : good);
    },
  });
  expect(calls).toEqual(["default", "reload"]);
  expect(bytes).toEqual(good);
});

test("empty or unaligned JSON headers never reach the parser", async () => {
  const good = model();
  const bad = [0, 2].map((size) => {
    const header = good.slice();
    new DataView(header.buffer).setUint32(12, size, true);
    return header;
  });
  const responses = [...bad, good];
  const bytes = await download("hero.glb", {
    request: async () => new Response(responses.shift()),
  });
  expect(bytes).toEqual(good);
  expect(responses).toHaveLength(0);
});

test("the skinned avatar restores every geometry and animation byte", async () => {
  const original = await Bun.file(
    new URL("../public/assets/hero.glb", import.meta.url),
  ).arrayBuffer();
  const packed = packHero(original.slice(0));
  expect(Buffer.from(packed).equals(Buffer.from(original))).toBe(false);
  expect(Bun.zstdCompressSync(new Uint8Array(packed), { level: 19 }).byteLength).toBeLessThan(
    98000,
  );
  const decoded = unpackHero(packed);
  expect(Buffer.from(decoded).equals(Buffer.from(original))).toBe(true);
});
