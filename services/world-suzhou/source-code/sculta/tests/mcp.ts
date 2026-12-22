import { strict as assert } from "node:assert";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { NodeIO } from "@gltf-transform/core";

// Exercise the real stdio server, including one round trip through its scene history.
const cwd = await mkdtemp(join(tmpdir(), "sculta-suzhou-"));
const bin = resolve(import.meta.dir, "../../../node_modules/sculta-3d/bin/sculta-mcp.mjs");
const rpc = (id: number, method: string, params: object = {}) => ({
  jsonrpc: "2.0",
  id,
  method,
  params,
});
const call = (id: number, name: string, args: object) =>
  rpc(id, "tools/call", { name, arguments: args });
const source = (
  await readFile(resolve(import.meta.dir, "../../../models/riverside.sculta"), "utf8")
)
  .split("\n")
  .filter((line) => /^(units|pier|moon)/.test(line))
  .join("\n");
const input = [
  rpc(1, "initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "world-suzhou", version: "1.0" },
  }),
  { jsonrpc: "2.0", method: "notifications/initialized" },
  rpc(2, "tools/list"),
  call(3, "eval", {
    code: source + " | move(5,0,2)",
    strict: true,
    scene: true,
    out: ["before.glb"],
  }),
  call(4, "tx", { action: "checkpoint", tag: "gate" }),
  call(5, "eval", { code: "trial = box(1,1,1,at=(3,0,1))" }),
  call(6, "tx", { action: "rollback", tag: "gate" }),
  call(7, "inspect", { lint: true }),
  call(8, "export", { scene: true, path: "after.glb" }),
]
  .map((q) => JSON.stringify(q) + "\n")
  .join("");
try {
  const result = Bun.spawnSync(["node", bin], { cwd, stdin: Buffer.from(input), timeout: 15000 });
  assert.equal(result.exitCode, 0, result.stderr.toString());
  const replies = result.stdout
    .toString()
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    replies.map((r) => r.id),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  for (const reply of replies) {
    assert(!reply.error && !reply.result.isError, JSON.stringify(reply));
  }
  assert.deepEqual(replies[1].result.tools.map((t: { name: string }) => t.name).sort(), [
    "eval",
    "export",
    "inspect",
    "tx",
  ]);
  assert.match(replies[4].result.content[0].text, /trial/);
  assert.match(replies[6].result.content[0].text, /0 findings/);
  const file = await readFile(join(cwd, "after.glb"));
  assert.deepEqual(file, await readFile(join(cwd, "before.glb")));
  const doc = await new NodeIO().readBinary(file);
  assert.deepEqual(
    doc
      .getRoot()
      .listNodes()
      .map((n) => n.getName())
      .sort(),
    ["moon", "pier"],
  );
  console.log(
    replies[0].result.serverInfo,
    "eval → checkpoint → edit → rollback → inspect → export OK",
  );
} finally {
  await rm(cwd, { force: true, recursive: true });
}
