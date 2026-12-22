import { expect, test } from "bun:test";
import { districtStream, type DistrictTasks } from "../src/district-stream";

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test("a pending road does not block another band, duplicate itself or follow a move", async () => {
  const pending = Promise.withResolvers<void>();
  const calls: number[] = [];
  const stream = districtStream(() => {});
  const tasks: DistrictTasks = new Map();
  tasks.set(7, () => {
    calls.push(7);
    return pending.promise;
  });
  stream.walk(tasks);
  tasks.set(4, async () => {
    calls.push(4);
  });
  stream.walk(tasks);
  stream.walk(tasks);
  expect(calls).toEqual([7, 4]);
  await settle();
  tasks.clear();
  expect(stream.walk(tasks)).toBe(false);
  pending.resolve();
  await settle();
});

test("a failed task backs off alone, retries after 4.5 s and resets on reconnect", async () => {
  let now = 0;
  const failures: (number | string)[] = [];
  const stream = districtStream(
    (key) => failures.push(key),
    () => now,
  );
  const tasks: DistrictTasks = new Map();
  tasks.set(7, async () => {
    throw Error("offline");
  });
  stream.walk(tasks);
  await settle();
  let built = 0;
  tasks.set("bridge", async () => {
    built++;
  });
  now = 4499;
  expect(stream.walk(tasks)).toBe(true);
  await settle();
  expect(built).toBe(1);
  expect(failures).toEqual([7]);
  tasks.delete("bridge");
  now = 4500;
  stream.walk(tasks);
  await settle();
  expect(failures).toEqual([7, 7]);
  stream.reconnect();
  stream.walk(tasks);
  await settle();
  expect(failures).toEqual([7, 7, 7]);
});
