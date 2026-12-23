import { afterAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import sharp from "sharp";
import { createApp } from "../index";

const data = await mkdtemp(resolve(tmpdir(), "xmum-reports-"));
const app = await createApp(undefined, undefined, data);
afterAll(() => rm(data, { recursive: true, force: true }));
const origin = "https://world-xmu-malaysia.leikunx.com";
const path = "/api/submit_issue";
const sample = () => ({
  receipt: crypto.randomUUID(),
  category: "scene",
  message: "校门台阶",
  scene: "校门广场 · 角度",
  name: "访客",
});
function post(values: object, headers: Record<string, string> = {}) {
  const multipart = values instanceof FormData;
  return app(
    new Request(origin + path, {
      method: "POST",
      headers: { origin, ...(multipart ? {} : { "Content-Type": "application/json" }), ...headers },
      body: multipart ? values : JSON.stringify(values),
    }),
  );
}
function inspect(receipt: string) {
  const db = new DatabaseSync(resolve(data, "feedback.sqlite"), { readOnly: true });
  try {
    return db
      .prepare(
        "SELECT f.*, i.position, i.jpeg FROM feedback f LEFT JOIN feedback_images i ON i.issue_id=f.id WHERE receipt=? ORDER BY i.position",
      )
      .all(receipt);
  } finally {
    db.close();
  }
}
test("feedback is opt-in, accepts only the site's own submissions and has no public read path", async () => {
  for (const method of ["HEAD", "GET", "DELETE"]) {
    const response = await app(new Request(origin + path, { method }));
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
  }
  expect((await app(new Request(origin + "/api/issues"))).status).toBe(404);
  expect((await post(sample(), { origin: "https://world-xmu.leikunx.com" })).status).toBe(403);
  expect((await post(sample(), { "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect((await post(sample(), { "Content-Length": "1048577" })).status).toBe(413);
  for (const changes of [
    { receipt: "" },
    { message: "a" },
    { message: " " },
    { message: "a".repeat(801) },
    { message: "!!!" },
    { scene: "x".repeat(181) },
    { name: "x".repeat(33) },
    { category: "unknown" },
    { message: 3 },
    { save: "not a field" },
    { name: "x\nname" },
  ]) {
    expect((await post({ ...sample(), ...changes })).status).toBe(400);
  }
});
test("reports survive reopen with a stable receipt without exposing fields, saves or names", async () => {
  const payload = { ...sample(), scene: "", name: "" };
  const received = await post(payload);
  expect(received.status).toBe(201);
  expect(received.headers.get("Cache-Control")).toBe("no-store");
  const result = await received.json();
  expect(result).toEqual({ issue: { id: expect.any(Number) } });
  const reopened = await createApp(undefined, undefined, data);
  // As received from the TLS proxy over the local HTTP socket.
  const replay = await reopened(
    new Request(origin.replace("https:", "http:") + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
  expect(replay.status).toBe(200);
  expect(await replay.json()).toEqual(result);
  expect((await post({ ...payload, message: "different position" })).status).toBe(409);
  const rows = inspect(payload.receipt);
  expect(rows.length).toBe(1);
  expect(rows[0]).toMatchObject({
    scene: "",
    name: "",
    message: payload.message,
    category: "scene",
    revision: "local",
    jpeg: null,
  });
});
test("store only verified image pixels along with the matching report", async () => {
  const report = sample();
  const picture = await sharp({
    create: { width: 120, height: 80, channels: 3, background: "#19443d" },
  })
    .jpeg()
    .toBuffer();
  const form = (count = 1, bytes: Buffer = picture) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(report)) data.set(key, value);
    for (let i = 0; i < count; i++)
      data.append(
        "images",
        new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
        "private-name.jpg",
      );
    return data;
  };
  for (const bad of [
    form(4),
    form(1, Buffer.from("invalid")),
    form(1, Buffer.alloc(256 * 1024 + 1)),
  ])
    expect((await post(bad)).status).toBe(400);
  const duplicate = form();
  duplicate.append("scene", "other location");
  expect((await post(duplicate)).status).toBe(400);
  const response = await post(form(3));
  expect(response.status).toBe(201);
  expect((await post(form(3))).status).toBe(200);
  expect((await post(form(2))).status).toBe(409);
  const rows = inspect(report.receipt);
  expect(rows).toHaveLength(3);
  expect(rows.map((r) => r.position)).toEqual([0, 1, 2]);
  expect(await sharp(rows[0]!.jpeg as Uint8Array).metadata()).toMatchObject({
    format: "jpeg",
    width: 120,
    height: 80,
  });
});
