import { expect, test } from "bun:test";
import { Resources, type Source } from "../src/resources";

function heldRequests() {
  let enabled = true;
  const requests: { url: string; priority: string; finish: () => void; signal: AbortSignal }[] = [];
  const queue = new Resources(
    () => enabled,
    (url, init) =>
      new Promise<Response>((ok, no) => {
        const signal = init.signal!;
        signal.addEventListener("abort", () => no(new Error("paused")), { once: true });
        requests.push({
          url,
          priority: (init as RequestInit & { priority: string }).priority,
          finish: () => ok(new Response(url)),
          signal,
        });
      }),
  );
  return {
    queue,
    requests,
    setAllowed(value: boolean) {
      enabled = value;
      queue.pump();
    },
  };
}

test("nearby chunks pause and resume in order, while a selected chunk reuses its in-flight request", async () => {
  const { queue, requests, setAllowed } = heldRequests();
  const files: Source = [
    ["a", 1],
    ["b", 1],
    ["c", 1],
    ["d", 1],
  ];
  const preload = queue.read(files, true);
  expect(requests.map(({ url, priority }) => [url, priority])).toEqual([
    ["a", "low"],
    ["b", "low"],
  ]);
  const demand = queue.read([
    ["b", 1],
    ["d", 1],
  ]);
  expect(requests.map(({ url, priority }) => [url, priority])).toEqual([
    ["a", "low"],
    ["b", "low"],
    ["d", "high"],
  ]);
  setAllowed(false);
  expect(requests.map((r) => r.signal.aborted)).toEqual([true, false, false]);
  requests[2]!.finish();
  requests[1]!.finish();
  expect(new TextDecoder().decode(await demand)).toBe("bd");
  expect(requests.length).toBe(3);
  setAllowed(true);
  expect(requests.map((r) => r.url)).toEqual(["a", "b", "d", "a", "c"]);
  requests[4]!.finish();
  requests[3]!.finish();
  expect(new TextDecoder().decode(await preload)).toBe("abcd");
  expect(new TextDecoder().decode(await queue.read(files))).toBe("abcd");
  expect(requests.length).toBe(5);
});

test("explicit action takes precedence when a paused queue becomes eligible", async () => {
  let enabled = false;
  const requests: string[] = [];
  let finish!: () => void;
  const queue = new Resources(
    () => enabled,
    async (url) => {
      requests.push(url);
      if (url === "first")
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      return new Response(url);
    },
  );
  const background = queue.read("later", true);
  expect(requests).toEqual([]);
  enabled = true;
  const demand = queue.read("first");
  expect(requests).toEqual(["first"]);
  finish();
  await Promise.all([demand, background]);
  expect(requests).toEqual(["first", "later"]);
});

test("failed, short and wrong-but-equal-length parts are evicted before retry", async () => {
  const modes: (string | undefined)[] = [];
  const bad = [
    new Response(null, { status: 503 }),
    new Response(Uint8Array.of(1)),
    new Response(Uint8Array.of(2, 1)),
  ];
  const queue = new Resources(
    () => false,
    async (_url, opts) => {
      modes.push(opts.cache);
      return bad.shift() ?? new Response(Uint8Array.of(1, 2));
    },
  );
  const file: Source = [["/assets/test-a12871fe.bin", 2]];
  await expect(queue.read(file)).rejects.toThrow("503");
  await expect(queue.read(file)).rejects.toThrow("资源不完整");
  await expect(queue.read(file)).rejects.toThrow("资源校验失败");
  expect([...new Uint8Array(await queue.read(file))]).toEqual([1, 2]);
  expect(await queue.read(file)).toBe(await queue.read(file));
  expect(modes).toEqual([undefined, "reload", "reload", "reload"]);
});

test("a stalled foreground response releases the queue even before headers arrive", async () => {
  const requests: string[] = [];
  let stalled!: AbortSignal;
  const queue = new Resources(
    () => true,
    async (url, init) => {
      requests.push(url);
      if (url === "required") {
        stalled = init.signal!;
        return new Promise<Response>(() => {});
      }
      return new Response(url);
    },
    40,
  );
  const foreground = queue.read("required");
  const nearby = queue.read("nearby", true);
  expect(requests).toEqual(["required"]);
  await expect(foreground).rejects.toThrow("超时");
  expect(stalled.aborted).toBe(true);
  expect(new TextDecoder().decode(await nearby)).toBe("nearby");
  expect(requests).toEqual(["required", "nearby"]);
});

test("a partial body times out once and a manual retry uses only fresh bytes for that part", async () => {
  const requests: [string, string | undefined][] = [];
  let cancelled = 0;
  const queue = new Resources(
    () => true,
    async (url, init) => {
      requests.push([url, init.cache]);
      if (url === "a") return new Response("a");
      if (init.cache === "reload") return new Response("bc");
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Uint8Array.of(0xff));
          },
          cancel() {
            cancelled++;
          },
        }),
      );
    },
    40,
  );
  const parts: Source = [
    ["a", 1],
    ["bc", 2],
  ];
  await expect(queue.read(parts)).rejects.toThrow("超时");
  expect(cancelled).toBe(1);
  expect(new TextDecoder().decode(await queue.read(parts))).toBe("abc");
  expect(requests).toEqual([
    ["a", undefined],
    ["bc", undefined],
    ["bc", "reload"],
  ]);
});

test("slow progress renews the idle window for every nonempty chunk", async () => {
  let n = 0;
  const queue = new Resources(
    () => false,
    async () =>
      new Response(
        new ReadableStream({
          async pull(controller) {
            await Bun.sleep(20);
            controller.enqueue(Uint8Array.of(++n));
            if (n === 8) controller.close();
          },
        }),
      ),
    100,
  );
  expect([...new Uint8Array(await queue.read([["slow", 8]]))]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test("suspending a partial prefetch does not expire its reader or mark its retry stale", async () => {
  let enabled = true;
  const modes: (string | undefined)[] = [];
  const queue = new Resources(
    () => enabled,
    async (_, init) => {
      modes.push(init.cache);
      if (modes.length > 1) return new Response("new");
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Uint8Array.of(0xff));
          },
        }),
      );
    },
    40,
  );
  const nearby = queue.read("nearby", true);
  await new Promise<void>((resolve) => setImmediate(resolve));
  enabled = false;
  queue.pump();
  await Bun.sleep(70);
  expect(modes).toEqual([undefined]);
  const visit = queue.read("nearby");
  for (const result of await Promise.all([nearby, visit]))
    expect(new TextDecoder().decode(result)).toBe("new");
  expect(modes).toEqual([undefined, undefined]);
});

test("invalid manifests leave no hidden jobs in the queue", async () => {
  const urls: string[] = [];
  const queue = new Resources(
    () => true,
    async (url) => {
      urls.push(url);
      return new Response(url);
    },
  );
  const bad: Source[] = [
    [],
    [
      ["x", 1],
      ["x", 1],
    ],
    [
      ["x", 1],
      ["y", 0],
    ],
    [["z", 100000]],
    [["y", -2]],
  ];
  for (const file of bad) await expect(queue.read(file)).rejects.toThrow();
  await queue.read([["a", 1]]);
  await expect(queue.read([["a", 7]])).rejects.toThrow("length mismatch");
  expect(urls).toEqual(["a"]);
});

test("leaving the area pauses background work across connectivity changes, but a visit promotes it", async () => {
  const { queue, requests, setAllowed } = heldRequests();
  const files: Source = [
    ["a", 1],
    ["b", 1],
    ["c", 1],
  ];
  const reading = queue.read(files, true);
  requests[0]!.finish();
  await queue.read([["a", 1]], true);
  queue.prioritize([files], "paused");
  expect(requests.filter((r) => r.signal.aborted).map((r) => r.url)).toEqual(["b", "c"]);
  setAllowed(false);
  setAllowed(true);
  await Promise.resolve();
  expect(requests).toHaveLength(3);
  queue.prioritize([files], "high");
  expect(requests.slice(3).map((r) => [r.url, r.priority])).toEqual([
    ["b", "high"],
    ["c", "high"],
  ]);
  for (const r of requests.slice(3)) r.finish();
  expect(new TextDecoder().decode(await reading)).toBe("abc");
});

test("travel filters old and late preloads while preserving shared and explicit requests", async () => {
  const { queue, requests, setAllowed } = heldRequests();
  const old = queue.read("old", true);
  const shared = queue.read("shared", true);
  queue.prefetchOnly(["shared"]);
  const late = queue.read("late", true);
  await Promise.resolve();
  expect(requests[0]!.signal.aborted).toBe(true);
  expect(requests[1]!.signal.aborted).toBe(false);
  const explicit = queue.read("old");
  setAllowed(false);
  setAllowed(true);
  expect(requests.map((r) => r.url)).toEqual(["old", "shared", "old"]);
  expect(requests[2]!.signal.aborted).toBe(false);
  expect(requests[2]!.priority).toBe("high");
  requests[2]!.finish();
  await explicit;
  expect(requests[3]!.url).toBe("shared");
  requests[3]!.finish();
  await Promise.all([old, shared, explicit]);
  queue.prefetchOnly(["shared", "late"]);
  expect(requests[4]!.url).toBe("late");
  requests[4]!.finish();
  await late;
});

test("a failed preload cannot leave its siblings at low priority after a direct return", async () => {
  const { queue, requests } = heldRequests();
  const files: Source = [
    ["a", 2],
    ["b", 1],
    ["c", 1],
  ];
  const preload = queue.read(files, true);
  requests[0]!.finish();
  await expect(preload).rejects.toThrow("资源不完整");
  queue.prioritize([files], "paused");
  await Promise.resolve();
  expect(requests.filter((r) => !r.signal.aborted).map((r) => r.url)).toEqual(["a"]);
  queue.prioritize([files], "high");
  const pending = requests.slice(3);
  expect(pending.map((r) => [r.url, r.priority])).toEqual([
    ["b", "high"],
    ["c", "high"],
  ]);
  for (const job of pending) job.finish();
  const retained = await queue.read([
    ["b", 1],
    ["c", 1],
  ]);
  expect(new TextDecoder().decode(retained)).toBe("bc");
});

test("a direct model also observes the strict file budget and can retry", async () => {
  let calls = 0;
  const queue = new Resources(
    () => true,
    async () => new Response(new Uint8Array(100_000 - calls++)),
  );
  await expect(queue.read("model.glb")).rejects.toThrow("资源不完整");
  expect((await queue.read("model.glb")).byteLength).toBe(99_999);
});

test("a selected district promotes all remaining pieces and never exceeds six active downloads", async () => {
  const { queue, requests } = heldRequests();
  const plan = Array.from("abcdefg", (url) => [url, 1] as const);
  const preload = queue.read(plan, true);
  expect(requests.length).toBe(2);
  const current = queue.read(plan);
  expect(requests.length).toBe(6);
  expect(requests.slice(2).every((r) => r.priority === "high")).toBe(true);
  requests[3]!.finish();
  await queue.read([plan[3]!]);
  expect(requests.length).toBe(7);
  expect(requests.at(-1)!.priority).toBe("high");
  for (const index of [6, 5, 0, 2, 4, 1]) requests[index]!.finish();
  for (const bytes of await Promise.all([preload, current, queue.read(plan)])) {
    expect(new TextDecoder().decode(bytes)).toBe("abcdefg");
  }
  expect(requests.length).toBe(7);
});

test("a split UTF-8 survey is joined as bytes before decoding", async () => {
  const line = '[135,42.50,"长沙街巷",[1,-1,2,-2,3,-3]]\r\n';
  const data = new TextEncoder().encode(line);
  const cut = data.indexOf(0xe9) + 1;
  expect(cut).toBeGreaterThan(1);
  const parts = [data.slice(0, cut), data.slice(cut)];
  const queue = new Resources(
    () => true,
    async (url) => new Response(parts[Number(url)]!),
  );
  const output = await queue.read(parts.map((bytes, i) => [String(i), bytes.byteLength]));
  expect(new TextDecoder("utf8", { fatal: true }).decode(output)).toEqual(line);
});

test("abandoning a visit cancels only its unshared chunks, releases slots and permits another visit", async () => {
  const { queue, requests } = heldRequests();
  const files = Array.from("abcdefg", (url) => [url, 1] as const);
  const trip = new AbortController();
  const rejected = queue.read(files, false, trip.signal);
  expect(requests.length).toBe(6);
  const walked = queue.read([files[1]!]);
  const another = new AbortController();
  const shared = queue.read([files[2]!], false, another.signal);
  const waiting = queue.read("near", true);
  trip.abort(Error("return"));
  await expect(rejected).rejects.toThrow("return");
  expect(requests.filter((r) => r.signal.aborted).map((r) => r.url)).toEqual(["a", "d", "e", "f"]);
  expect(requests.length).toBe(6);
  requests[1]!.finish();
  requests[2]!.finish();
  await Promise.all([walked, shared]);
  expect(requests.map((r) => r.url)).toEqual(["a", "b", "c", "d", "e", "f", "near"]);
  requests[6]!.finish();
  await waiting;
  const retry = queue.read(files);
  expect(requests.slice(7).map((r) => r.url)).toEqual(["a", "d", "e", "f", "g"]);
  for (const r of requests.slice(7)) r.finish();
  expect(new TextDecoder().decode(await retry)).toBe("abcdefg");
});

test("a cancelled visit restores nearby priority and preserves the original reader", async () => {
  const { queue, requests, setAllowed } = heldRequests();
  setAllowed(false);
  const nearby = queue.read("near", true);
  const trip = new AbortController();
  const selected = queue.read("near", false, trip.signal);
  expect(requests[0]!.priority).toBe("high");
  trip.abort(Error("cancel"));
  await expect(selected).rejects.toThrow("cancel");
  expect(requests[0]!.signal.aborted).toBe(true);
  await expect(queue.read("other", false, trip.signal)).rejects.toThrow("cancel");
  expect(requests).toHaveLength(1);
  setAllowed(true);
  expect(requests[1]!.priority).toBe("low");
  requests[1]!.finish();
  expect(new TextDecoder().decode(await nearby)).toBe("near");
});

test("two map choices in the same event reuse the pending survey", async () => {
  const { queue, requests } = heldRequests();
  const a = new AbortController(),
    b = new AbortController();
  const previous = queue.read("old", false, a.signal);
  a.abort(Error("replaced"));
  const current = queue.read("old", false, b.signal);
  await expect(previous).rejects.toThrow("replaced");
  expect(requests).toHaveLength(1);
  expect(requests[0]!.signal.aborted).toBe(false);
  requests[0]!.finish();
  expect(new TextDecoder().decode(await current)).toEqual("old");
});
