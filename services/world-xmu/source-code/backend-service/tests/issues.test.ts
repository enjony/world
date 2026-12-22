import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApp } from "../app";
import { openSaves } from "../store";
import { openIssues } from "../issues";
import type { Issue, IssuePage } from "../issue-types";

const requestBody = () => ({
  receipt: crypto.randomUUID(),
  category: "scene",
  scene: "白城校门",
  message: "下天桥时会卡住",
});
async function isolated(run: (app: ReturnType<typeof createApp>, dir: string) => Promise<void>) {
  const dir = mkdtempSync(join(tmpdir(), "world-feedback-"));
  const saves = openSaves(dir),
    issues = openIssues(dir);
  try {
    await run(createApp(saves, null, issues), dir);
  } finally {
    issues.close();
    saves.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
const url = "https://world-xmu.leikunx.com/api/issues";
const submit = "https://world-xmu.leikunx.com/api/submit_issue";
function post(data: unknown, extra: Record<string, string> = {}) {
  return new Request(submit, {
    method: "POST",
    body: JSON.stringify(data),
    headers: {
      "content-type": "application/json; charset=utf-8",
      origin: "https://world-xmu.leikunx.com",
      "sec-fetch-site": "same-origin",
      ...extra,
    },
  });
}

test("submit is write-only and neither the list nor details accept a report", () =>
  isolated(async (app) => {
    for (const path of [url, url + "/1"]) {
      const result = await app(new Request(path, post(requestBody())));
      expect(result.status).toBe(405);
      expect(result.headers.get("Allow")).toBe("GET, HEAD");
    }
    for (const method of ["GET", "HEAD", "PUT"]) {
      const result = await app(new Request(submit, { method }));
      expect(result.status).toBe(405);
      expect(result.headers.get("Allow")).toBe("POST");
    }
    expect((await app(new Request(submit + "/1", post(requestBody())))).status).toBe(404);
    expect((await app(new Request(submit + "?q=abc", post(requestBody())))).status).toBe(400);
    expect(await (await app(new Request(url))).json()).toMatchObject({ items: [] });
  }));

test("a report survives restart, retries are idempotent and no private key is returned", () =>
  isolated(async (app, dir) => {
    const report = requestBody();
    const pair = await Promise.all([app(post(report)), app(post(report))]);
    expect(pair.map((r) => r.status).sort()).toEqual([200, 201]);
    for (const result of pair) {
      expect(result.headers.get("set-cookie")).toBeNull();
      expect(result.headers.get("cache-control")).toBe("no-store");
      expect(result.headers.get("location")).toBe("/api/issues/1");
      const { issue } = (await result.json()) as { issue: Issue };
      expect(Object.keys(issue).sort()).toEqual([
        "category",
        "createdAt",
        "id",
        "imageCount",
        "message",
        "name",
        "scene",
        "status",
        "updatedAt",
      ]);
      expect(issue).toMatchObject({
        id: 1,
        message: report.message,
        imageCount: 0,
        name: "",
        category: report.category,
        scene: report.scene,
        status: "open",
      });
    }
    expect((await app(post({ ...report, scene: "" }))).status).toBe(409);
    const reopened = openIssues(dir);
    try {
      expect(reopened.get(1)?.message).toBe(report.message);
      expect(reopened.list("", "", "", 100, 10).items).toHaveLength(1);
    } finally {
      reopened.close();
    }
    const head = await app(new Request(url, { method: "HEAD" }));
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
    const read = await app(new Request(url + "/1"));
    expect(await read.text()).not.toContain(report.receipt);
    expect((await app(new Request(url + "/2"))).status).toBe(404);
    expect((await app(new Request(url + "/1", { method: "DELETE" }))).status).toBe(405);
    expect((await app(new Request(url, { method: "PUT" }))).status).toBe(405);
  }));

test("only text feedback is accepted, with bounded input and no cross-site browser writes", () =>
  isolated(async (app) => {
    const report = requestBody();
    for (const change of [
      { category: "toString" },
      { category: ["idea"] },
      { scene: "x\ny" },
      { scene: "x".repeat(49) },
      { message: " \n " },
      { message: 4 },
      { message: null },
      { message: "a".repeat(601) },
      { message: "x\u0000y" },
      { message: "a@b.test" },
      { message: "号码 13800000000" },
      { receipt: "profile" },
      { owner: 123 },
      { coordinates: [0, 0] },
      { status: "resolved" },
    ])
      expect((await app(post({ ...report, ...change }))).status).toBe(400);
    expect((await app(post(report, { "content-type": "text/plain" }))).status).toBe(415);
    expect((await app(post(report, { origin: "https://invalid.example" }))).status).toBe(403);
    expect((await app(post(report, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await app(post({ message: "a".repeat(8200) }))).status).toBe(413);
    expect(
      (
        await app(
          new Request(submit, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{",
          }),
        )
      ).status,
    ).toBe(400);
    for (const query of [
      "?q=" + "a".repeat(81),
      "?limit=0",
      "?cursor=-1",
      "?limit=51",
      "?limit=1&limit=2",
      "?status=hidden",
      "?category=all",
      "?page=1",
    ])
      expect((await app(new Request(url + query))).status).toBe(400);
    expect(await (await app(new Request(url))).json()).toMatchObject({ items: [] });
  }));

test("same-port local previews accept a report, other local tabs cannot post", () =>
  isolated(async (app) => {
    const target = "http://127.0.0.1:5298";
    const send = (origin: string) =>
      app(new Request(target + "/api/submit_issue", post(requestBody(), { origin })));
    expect((await send("http://127.0.0.1:5299")).status).toBe(403);
    expect((await send(target)).status).toBe(201);
  }));

test("cursor and literal search cover visible reports once, including after status changes", () =>
  isolated(async (app, dir) => {
    for (let i = 0; i < 25; i++)
      expect(
        (
          await app(
            post({
              ...requestBody(),
              category: i % 2 ? "idea" : "controls",
              scene: i % 2 ? "" : "海滨",
              message: "问题_" + i + " 50% FPS",
            }),
          )
        ).status,
      ).toBe(201);
    const list = async (q = "") => (await app(new Request(url + q))).json() as Promise<IssuePage>;
    const first = await list();
    expect(first.items.map((i) => i.id)).toEqual(Array.from({ length: 20 }, (_, i) => 25 - i));
    expect(first.nextCursor).toBe(6);
    await app(post(requestBody()));
    const rest = await list("?cursor=" + first.nextCursor);
    expect(rest.items.map((i) => i.id)).toEqual([5, 4, 3, 2, 1]);
    expect(rest.nextCursor).toBeNull();
    const db = new Database(join(dir, "issues.sqlite"), { readwrite: true });
    try {
      db.run("UPDATE issues SET status='resolved' WHERE id=3");
      db.run("UPDATE issues SET status='progress' WHERE id=4");
      db.run("UPDATE issues SET hidden=1 WHERE id=1");
    } finally {
      db.close();
    }
    expect((await list()).counts).toEqual({ open: 23, progress: 1, resolved: 1 });
    expect((await list("?category=controls&q=海滨")).counts).toEqual({
      open: 11,
      progress: 0,
      resolved: 1,
    });
    expect(
      (await list("?q=" + encodeURIComponent("50% fps") + "&status=resolved")).items.map(
        (i) => i.id,
      ),
    ).toEqual([3]);
    expect((await list("?q=26")).items[0]!.scene).toBe("白城校门");
    expect((await list("?q=4")).items.length).toBeGreaterThan(1);
    const exact = await list("?q=%234");
    expect(exact.items.map((i) => i.id)).toEqual([4]);
    expect(exact.counts).toEqual({ open: 0, progress: 1, resolved: 0 });
    expect(exact.nextCursor).toBeNull();
    expect((await list("?q=%234&status=open")).items).toEqual([]);
    expect((await list("?q=%234&status=open")).counts).toEqual(exact.counts);
    expect((await list("?q=%234&cursor=4")).items).toEqual([]);
    for (const query of ["?q=%231", "?q=%234&category=controls", "?q=%230"]) {
      expect(await list(query)).toEqual({
        items: [],
        counts: { open: 0, progress: 0, resolved: 0 },
        nextCursor: null,
      });
    }
    expect((await list("?q=" + encodeURIComponent("100%"))).items).toEqual([]);
    expect((await app(new Request(url + "/1"))).status).toBe(404);
  }));

const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z6AEAAMjASI3cE92AAAAAElFTkSuQmCC",
  "base64",
);
function upload(report: Record<string, string>, photos: Blob[], change?: (form: FormData) => void) {
  const form = new FormData();
  for (const [k, v] of Object.entries(report)) form.append(k, v);
  photos.forEach((photo) => form.append("images", photo, "private-original.jpg"));
  change?.(form);
  return new Request(submit, {
    method: "POST",
    body: form,
    headers: { origin: "https://world-xmu.leikunx.com" },
  });
}

test("credit and ordered photos survive restart and retries, and hiding removes access to both sizes", () =>
  isolated(async (app, dir) => {
    const report = { ...requestBody(), name: "  海边小鱼  " };
    const a = await new Bun.Image(pixel).resize(640, 360).jpeg().blob();
    const b = await new Bun.Image(pixel).resize(40, 90).webp().blob();
    const photos = [new Blob([a, "private trailer"], { type: "image/jpeg" }), b];
    const responses = await Promise.all([app(upload(report, photos)), app(upload(report, photos))]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 201]);
    for (const res of responses) {
      const raw = await res.text();
      expect(raw).not.toContain("private");
      expect(raw).not.toContain(report.receipt);
      expect(JSON.parse(raw).issue).toMatchObject({ id: 1, name: "海边小鱼", imageCount: 2 });
    }
    expect((await app(upload(report, [b, a]))).status).toBe(409);
    expect((await app(upload({ ...report, name: "另一位" }, photos))).status).toBe(409);
    expect((await app(post(report))).status).toBe(409);
    const query = await app(new Request(url + "?q=" + encodeURIComponent("小鱼")));
    expect(await query.json()).toMatchObject({
      counts: { open: 1 },
      items: [{ id: 1, name: "海边小鱼", imageCount: 2 }],
    });
    const reopened = openIssues(dir);
    try {
      expect(reopened.get(1)).toMatchObject({ name: "海边小鱼", imageCount: 2 });
      expect(reopened.image(1, 2, true)).toBeDefined();
    } finally {
      reopened.close();
    }
    const paths = ["/1/images/1", "/1/images/1/thumb", "/1/images/2", "/1/images/2/thumb"];
    for (const [i, path] of paths.entries()) {
      const result = await app(new Request(url + path));
      expect(result.status).toBe(200);
      expect(result.headers.get("content-type")).toBe("image/jpeg");
      expect(result.headers.get("cache-control")).toBe("no-store");
      expect(result.headers.get("x-content-type-options")).toBe("nosniff");
      const bytes = await result.bytes();
      expect(Buffer.from(bytes).includes("private")).toBe(false);
      const shape = await new Bun.Image(bytes).metadata();
      expect(shape).toEqual({
        width: [640, 240, 40, 40][i]!,
        height: [360, 135, 90, 90][i]!,
        format: "jpeg",
      });
      const head = await app(new Request(url + path, { method: "HEAD" }));
      expect(head.headers.get("content-length")).toBe(String(bytes.length));
      expect(await head.text()).toBe("");
      expect((await app(new Request(url + path, { method: "PUT" }))).status).toBe(405);
    }
    for (const path of ["/1/images/0", "/1/images/3", "/1/images/1/more", "/2/images/1"])
      expect((await app(new Request(url + path))).status).toBe(404);
    const db = new Database(join(dir, "issues.sqlite"));
    db.run("UPDATE issues SET hidden=1 WHERE id=1");
    db.close();
    for (const path of paths) expect((await app(new Request(url + path))).status).toBe(404);
    expect((await app(upload(report, photos))).status).toBe(409);
  }));

test("invalid names, malformed or oversized images cannot create partial reports", () =>
  isolated(async (app) => {
    const report = requestBody();
    for (const name of [
      null,
      7,
      "1".repeat(33),
      "a\nb",
      "a\u202eb",
      "电话13800000000",
      "me@site.test",
    ])
      expect((await app(post({ ...report, name }))).status).toBe(400);
    const png = new Blob([pixel], { type: "image/png" });
    const wide = await new Bun.Image(pixel).resize(2049, 3).png().blob();
    for (const photos of [
      [png, new Blob(["not a photo"], { type: "image/png" })],
      [wide],
      [new Blob([])],
      Array(7).fill(png),
    ]) {
      expect((await app(upload(report, photos))).status).toBe(400);
    }
    expect((await app(upload(report, [new Blob([new Uint8Array(769 * 1024)])]))).status).toBe(413);
    for (const change of [
      (f: FormData) => f.append("images", "no"),
      (f: FormData) => f.append("message", "重复"),
      (f: FormData) => f.append("file", png),
    ])
      expect((await app(upload(report, [png], change))).status).toBe(400);
    const foreign = upload(report, [png]);
    foreign.headers.set("origin", "https://invalid.example");
    expect((await app(foreign)).status).toBe(403);
    expect(await (await app(new Request(url))).json()).toMatchObject({ items: [] });
    expect((await app(upload(report, Array(6).fill(png)))).status).toBe(201);
    expect(await (await app(new Request(url + "/1"))).json()).toMatchObject({
      issue: { name: "", imageCount: 6 },
    });
    expect((await app(post({ ...requestBody(), name: "平湖" }))).status).toBe(201);
  }));

test("old feedback is preserved across the additive attribution migration", () => {
  const dir = mkdtempSync(join(tmpdir(), "world-feedback-upgrade-"));
  try {
    const db = new Database(join(dir, "issues.sqlite"), { create: true });
    db.run(
      "CREATE TABLE issues (id INTEGER PRIMARY KEY AUTOINCREMENT,receipt TEXT UNIQUE,category TEXT,message TEXT,scene TEXT,status TEXT DEFAULT 'open',created_at INTEGER,updated_at INTEGER,hidden INTEGER DEFAULT 0)",
    );
    db.run(
      "INSERT INTO issues (receipt,category,message,scene) VALUES ('prior','idea','旧建议','南门')",
    );
    db.close();
    for (let i = 0; i < 2; i++) {
      const migrated = openIssues(dir);
      try {
        expect(migrated.get(1)).toMatchObject({ message: "旧建议", name: "", imageCount: 0 });
      } finally {
        migrated.close();
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
