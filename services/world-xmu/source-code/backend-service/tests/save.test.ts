import { test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApp } from "../app";
import { openSaves } from "../store";
import { Game } from "../../frontend-web-ux/src/pages/home/game";

test("saved game is durable, browser-specific, validated, and revision checked", async () => {
  const dir = mkdtempSync(join(tmpdir(), "xmu-save-"));
  let store = openSaves(dir);
  const url = "http://localhost/api/save";
  try {
    const call = (cookie = "", data?: unknown) =>
      createApp(store)(
        new Request(url, {
          method: data ? "PUT" : "GET",
          headers: { cookie, "content-type": "application/json" },
          body: JSON.stringify(data),
        }),
      );
    const initial = await call();
    const cookie = initial.headers.get("set-cookie")!.split(";")[0]!;
    expect(await initial.json()).toEqual({ revision: 0, state: null });
    const game = new Game();
    game.interact();
    for (let i = 0; i < 125; i++) game.tick(1 / 60, 0, 1, false, false);
    const state = game.snapshot();
    expect(state.visited).toEqual([0]);
    expect((await call(cookie, { revision: 0, state: { ...state, visited: [99] } })).status).toBe(
      400,
    );
    expect((await call("", { state, revision: 0 })).status).toBe(401);
    expect((await call(cookie, { state, revision: 0, padding: "z".repeat(8192) })).status).toBe(
      413,
    );
    expect((await call(cookie, { state, revision: 0 })).status).toBe(200);
    expect((await call(cookie, { state, revision: 0 })).status).toBe(409);
    expect((await call(cookie, { state, revision: 1 })).status).toBe(200);
    store.close();
    store = openSaves(dir);
    expect(await (await call(cookie)).json()).toEqual({ revision: 2, state });
    expect(await (await call()).json()).toEqual({ revision: 0, state: null });
    const restored = new Game();
    restored.restore(state);
    expect(restored.snapshot()).toEqual(state);
    expect(restored.speed).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
