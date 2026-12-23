import { test, expect, spyOn } from "bun:test";
import { Downloads, economical, type Resource } from "../src/downloads";

function network() {
  const log: {
    url: string;
    priority?: RequestPriority;
    signal: AbortSignal;
    send: (s: string) => void;
  }[] = [];
  const queue = new Downloads(
    (url, options) =>
      new Promise((resolve, reject) => {
        const signal = options.signal!;
        signal.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError")));
        log.push({
          url,
          signal,
          priority: options.priority,
          send: (s) => resolve(new Response(s)),
        });
      }),
  );
  return { log, queue };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
const model: Resource = {
  full: [
    ["a", 1],
    ["b", 1],
    ["c", 1],
    ["d", 1],
  ],
  compact: [["simple", 2]],
};

test("no hints before interactivity, at most two pending and no work while paused", async () => {
  const { log, queue } = network();
  queue.nearby([model, model]);
  expect(log).toHaveLength(0);
  queue.allow(true);
  expect(log.map((r) => r.priority)).toEqual(["low", "low"]);
  log[0]!.send("a");
  await tick();
  expect(log.map((r) => r.url)).toEqual(["a", "b", "c"]);
  queue.allow(false);
  expect(log[1]!.signal.aborted).toBe(true);
  expect(log[2]!.signal.aborted).toBe(true);
  queue.allow(true);
  expect(log.slice(3).map((r) => r.url)).toEqual(["b", "c"]);
  log[3]!.send("b");
  log[4]!.send("c");
  await tick();
  expect(log[5]!.url).toBe("d");
  log[5]!.send("d");
  await tick();
  expect(queue.has(model)).toBe(true);
  expect(new TextDecoder().decode(await queue.read(model))).toEqual("abcd");
  expect(log).toHaveLength(6);
});

test("explicit loads share work, take precedence, survive hidden state and combine in file order", async () => {
  const { log, queue } = network();
  queue.allow(true);
  queue.nearby([model]);
  const a = queue.read(model),
    b = queue.read(model);
  queue.allow(false);
  queue.nearby([]);
  expect(log.map((r) => [r.url, r.priority])).toEqual([
    ["a", "low"],
    ["b", "low"],
    ["c", "high"],
    ["d", "high"],
  ]);
  expect(log.every((r) => !r.signal.aborted)).toBe(true);
  for (const { url, send } of [...log].reverse()) send(url);
  expect(new TextDecoder().decode(await a)).toEqual("abcd");
  expect(await b).toEqual(await a);
  expect(queue.has(model)).toBe(true);
});

test("replacing the destination stops stale downloads and waits for the active request", async () => {
  const { log, queue } = network();
  queue.allow(true);
  queue.nearby([model]);
  const file = queue.read(model, true);
  queue.nearby(["lake"]);
  expect(log.map((r) => r.url)).toEqual(["a", "b", "simple"]);
  expect(log[0]!.signal.aborted).toBe(true);
  log[2]!.send("ok");
  expect((await file).byteLength).toEqual(2);
  expect(log[3]!.url).toBe("lake");
  log[3]!.send("blue");
  await tick();
  expect(queue.has("lake")).toBe(true);
});

test("failed demand or corrupt downloaded length cannot poison the cache", async () => {
  let tries = 0;
  const queue = new Downloads(async () => {
    if (!tries++) return new Response("no", { status: 503 });
    return new Response(tries === 2 ? "long" : "ok");
  });
  await expect(queue.read(model, true)).rejects.toThrow(/503/);
  await expect(queue.read(model, true)).rejects.toThrow(/length/);
  expect((await queue.read(model, true)).byteLength).toBe(2);
  expect((await queue.read(model, true)).byteLength).toBe(2);
  expect(tries).toBe(3);
});

test("failed multipart demand still gives remaining parts priority over nearby files", async () => {
  const { queue, log } = network();
  queue.allow(true);
  const read = queue.read(model);
  queue.nearby(["lake"]);
  log[0]!.send("bad");
  await expect(read).rejects.toThrow(/length/);
  expect(log.map((r) => r.url)).toEqual(["a", "b", "c", "d"]);
  for (const { send, url } of log.slice(1)) send(url);
  await tick();
  expect(log[4]!.url).toBe("lake");
  log[4]!.send("ok");
  await tick();
  expect(queue.has("lake")).toBe(true);
});

test("late completion from a cancelled hint cannot overwrite a newer read", async () => {
  let late!: (response: Response) => void;
  let refreshed = 0;
  const queue = new Downloads(async (_url, options) =>
    options.priority === "low"
      ? new Promise<Response>((resolve) => (late = resolve))
      : new Response("fresh"),
  );
  queue.allow(true);
  queue.nearby(["lake"], () => refreshed++);
  queue.allow(false);
  const read = async () => new TextDecoder().decode(await queue.read("lake"));
  expect(await read()).toBe("fresh");
  late(new Response("stale"));
  await tick();
  expect(await read()).toBe("fresh");
  expect(refreshed).toBe(0);
});

test("honour data saving and constrained connections", () => {
  for (const link of [
    { saveData: true },
    { effectiveType: "slow-2g" },
    { effectiveType: "2g" },
    { effectiveType: "3g" },
    { rtt: 700 },
    { downlink: 1 },
  ])
    expect(economical(link)).toBe(true);
  expect(economical()).toBe(false);
  expect(economical({ effectiveType: "4g", rtt: 100, downlink: 5 })).toBe(false);
});

// SHA-256 prefixes for "ab", "right", "glTF" and "RIFF" in the builder's
// base64url encoding. The first prefix exercises both substitutions.
const first = "/assets/bronze-0--44g_C5M.bin";
const second = "/assets/bronze-1-JwQvTm7K.bin";
const preview = "/assets/bronze-compact-x0-RlDl5.glb";
const built: Resource = {
  full: [
    [first, 2],
    [second, 5],
  ],
  compact: [[preview, 4]],
};
const image = "/assets/grass-pA_z1ZAP.webp";
const grass: Resource = { full: [[image, 4]] };
const text = (buffer: ArrayBuffer) => new TextDecoder().decode(buffer);

test("equal length corruption reloads only the rejected part, even without storage", async () => {
  const requests: [string, RequestCache | undefined][] = [];
  const queue = new Downloads(
    async (url, { cache }) => {
      requests.push([url, cache]);
      return new Response(url === first ? (cache === "reload" ? "ab" : "xx") : "right");
    },
    () => {
      throw Error("storage denied");
    },
  );
  await expect(queue.read(built)).rejects.toThrow(/digest/);
  expect(queue.has(built)).toBe(false);
  expect(requests).toEqual([
    [first, "default"],
    [second, "default"],
  ]);
  const recovered = await Promise.all([queue.read(built), queue.read(built)]);
  expect(recovered.map(text)).toEqual(["abright", "abright"]);
  expect(text(await queue.read(built))).toBe("abright");
  expect(requests).toEqual([
    [first, "default"],
    [second, "default"],
    [first, "reload"],
  ]);
});

test("a failed hint stays out of future batches until explicit demand repairs it", async () => {
  const requests: [RequestPriority | undefined, RequestCache | undefined][] = [];
  const queue = new Downloads(async (_url, { priority, cache }) => {
    requests.push([priority, cache]);
    return new Response(cache === "reload" ? "RIFF" : "bad");
  });
  queue.allow(true);
  queue.nearby([grass]);
  await tick();
  queue.nearby([grass]);
  await tick();
  expect(queue.has(grass)).toBe(false);
  expect(requests).toEqual([["low", "default"]]);
  expect(text(await queue.read(grass))).toBe("RIFF");
  queue.nearby([grass]);
  expect(queue.has(grass)).toBe(true);
  expect(requests).toEqual([
    ["low", "default"],
    ["high", "reload"],
  ]);
});

test("a bad immutable response is bypassed after page restart and then forgotten", async () => {
  const saved = new Map<string, string>();
  let reads = 0;
  const store = () => ({
    getItem: (key: string) => {
      reads++;
      return saved.get(key) ?? null;
    },
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  const modes: (RequestCache | undefined)[] = [];
  const start = () =>
    new Downloads(async (_url, { cache }) => {
      modes.push(cache);
      return new Response(modes.length === 1 ? "xxx" : "RIFF");
    }, store);
  const cold = start();
  expect(reads).toBe(0);
  await expect(cold.read(grass)).rejects.toThrow(/length/);
  expect([...saved.values()]).toEqual([image]);
  const repeat = start();
  repeat.allow(true);
  repeat.nearby([grass]);
  expect(modes).toEqual(["default"]);
  expect(text(await repeat.read(grass))).toBe("RIFF");
  expect(saved.size).toBe(0);
  expect(text(await repeat.read(grass))).toBe("RIFF");
  expect(reads).toBe(2);
  expect(text(await start().read(grass))).toBe("RIFF");
  expect(modes).toEqual(["default", "reload", "default"]);
});

test("decoder failure evicts only its level, and a late failure preserves fresh bytes", async () => {
  const requests: [string, RequestCache | undefined][] = [];
  const queue = new Downloads(async (url, { cache }) => {
    requests.push([url, cache]);
    return new Response(url === preview ? "glTF" : url === first ? "ab" : "right");
  });
  await queue.read(built);
  let release!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve));
  const late = queue.decode(built, true, async () => {
    await hold;
    throw Error("late");
  });
  await expect(
    queue.decode(built, true, () => {
      throw Error("invalid GLB");
    }),
  ).rejects.toThrow("invalid GLB");
  expect(queue.has(built)).toBe(true);
  expect(await queue.decode(built, true, text)).toBe("glTF");
  release();
  await expect(late).rejects.toThrow("late");
  expect(text(await queue.read(built, true))).toBe("glTF");
  expect(requests).toEqual([
    [first, "default"],
    [second, "default"],
    [preview, "default"],
    [preview, "reload"],
  ]);
});

test("cancelled verification cannot reject or replace a later successful read", async () => {
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  let release!: () => void, begin!: () => void;
  const pending = new Promise<void>((resolve) => (begin = resolve));
  const hold = new Promise<void>((resolve) => (release = resolve));
  const spy = spyOn(crypto.subtle, "digest").mockImplementationOnce(async (algorithm, data) => {
    begin();
    await hold;
    return digest(algorithm, data);
  });
  try {
    let saved = 0,
      progress = 0;
    const queue = new Downloads(
      async (_url, { priority }) => new Response(priority === "low" ? "oops" : "RIFF"),
      () => ({
        getItem: () => null,
        setItem: () => {
          saved++;
        },
        removeItem: () => {
          saved++;
        },
      }),
    );
    queue.allow(true);
    queue.nearby([grass], () => progress++);
    await pending;
    queue.allow(false);
    expect(text(await queue.read(grass))).toBe("RIFF");
    release();
    await tick();
    expect(text(await queue.read(grass))).toBe("RIFF");
    expect(saved).toBe(0);
    expect(progress).toBe(0);
  } finally {
    release();
    spy.mockRestore();
  }
});

test("dev and unrelated URLs do not opt into the build digest or recovery store", async () => {
  let reads = 0;
  const queue = new Downloads(
    async () => new Response("body"),
    () => {
      reads++;
      throw Error("no storage");
    },
  );
  expect(text(await queue.read(image))).toBe("body");
  expect(text(await queue.read({ full: [["/assets/index-AAAAAAAA.js", 4]] }))).toBe("body");
  expect(text(await queue.read({ full: [["/other/lake-AAAAAAAA.webp", 4]] }))).toBe("body");
  expect(reads).toBe(0);
});
