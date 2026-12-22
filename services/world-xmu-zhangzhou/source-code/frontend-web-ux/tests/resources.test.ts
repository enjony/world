import { readRuns } from "../src/runs";
import { expect, test } from "bun:test";
import { Resources, type Source } from "../src/resources";
import { unpack, swatches, finishNames } from "../src/finishes";
import { decode } from "../src/land";

test("low-priority reads pause, deduplicate and yield to explicit actions", async () => {
  const trace: string[] = [];
  const pending = new Map<string, () => void>();
  let allowed = true;
  const queue = new Resources(
    () => allowed,
    async (url: string, init: RequestInit) => {
      trace.push(url);
      return await new Promise<Response>((resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("paused")));
        pending.set(url, () => resolve(new Response(Uint8Array.of(Number(url)))));
      });
    },
  );
  const set: Source = [
    ["1", 1],
    ["2", 1],
    ["3", 1],
    ["4", 1],
  ];
  const first = queue.read(set, true);
  expect(trace).toEqual(["1", "2"]);
  const priority = queue.read([
    ["1", 1],
    ["8", 1],
  ]);
  expect(trace).toEqual(["1", "2", "8"]);
  allowed = false;
  queue.pump();
  pending.get("1")!();
  pending.get("8")!();
  expect([...new Uint8Array(await priority)]).toEqual([1, 8]);
  expect(trace).toEqual(["1", "2", "8"]);
  allowed = true;
  queue.pump();
  expect(trace).toEqual(["1", "2", "8", "2", "3"]);
  pending.get("2")!();
  pending.get("3")!();
  await queue.read([["3", 1]]);
  expect(trace.at(-1)).toBe("4");
  pending.get("4")!();
  expect([...new Uint8Array(await first)]).toEqual([1, 2, 3, 4]);
  expect([...new Uint8Array(await queue.read(set))]).toEqual([1, 2, 3, 4]);
  expect(trace).toHaveLength(6);
});
test("failed requests and truncated parts are retriable", async () => {
  let attempts = 0;
  const queue = new Resources(
    () => false,
    async () => {
      attempts++;
      return attempts === 1
        ? new Response("", { status: 503 })
        : new Response(attempts === 2 ? "a" : "ab");
    },
  );
  const source: Source = [["campus", 2]];
  await expect(queue.read(source)).rejects.toThrow("资源载入失败");
  await expect(queue.read(source)).rejects.toThrow("资源不完整");
  expect(new TextDecoder().decode(await queue.read(source))).toBe("ab");
  expect(attempts).toBe(3);
});
test("encoded materials are versioned and reject incomplete or unknown codes", () => {
  expect(finishNames).toHaveLength(swatches.length);
  const row = (size: number, ...tokens: number[]) =>
    Uint8Array.of(87, 90, 90, 50, size & 255, size >> 8, 0, 0, 6, ...tokens).buffer;
  expect([...unpack(row(2, 64 + 3), 2).slice(0, 2)]).toEqual([3, 3]);
  expect(() => unpack(row(2, 2), 2)).toThrow();
  expect(() => unpack(row(2, 127), 2)).toThrow();
  expect(() => unpack(row(2, 130), 2)).toThrow();
  expect(() => unpack(row(2, 65), 4)).toThrow();
  expect(() => unpack(row(4, 192), 4)).toThrow();
  expect(() => unpack(row(4, 192, 128, 128, 128, 128, 0), 4)).toThrow();
  expect(() => readRuns(row(4, 192, 0), 4, 5, 31)).toThrow();
  expect(() => decode(Uint16Array.of(0xfffe).buffer)).toThrow();
  expect(() => decode(Uint16Array.of(0xfff1).buffer)).toThrow();
  // Shortest escaped length, then a multi-byte length and a final short run.
  const cells = unpack(row(138, 193, 0, 192, 128, 1, 64 + 5), 138);
  expect(cells).toHaveLength(4096);
  expect([...cells.slice(0, 5)]).toEqual([1, 1, 1, 1, 0]);
  expect([...cells.slice(135, 139)]).toEqual([0, 5, 5, 0]);
});
