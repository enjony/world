// Replay the service's real browser tests against precompressed workstation output.
// No cloud access, development server, database, synthetic save API or fixed ports.
import { existsSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";

const [name = "world-xmu", mode = "all", count = "3"] = Bun.argv.slice(2);
const suites = ["desktop", "cold", "streaming"];
if (
  !/^world-[a-z0-9-]+$/.test(name) ||
  ![...suites, "all"].includes(mode) ||
  !/^[1-9]\d?$/.test(count)
)
  throw Error(
    "From repo root: bun .agents/skills/create-new-world-service/scripts/bench.ts world-xmu [all|desktop|cold|streaming] [1..99]",
  );
const service = resolve("services", name);
if (!existsSync("nginx-routing/production.json") || !existsSync(resolve(service, "package.json")))
  throw Error("Run from world root with an existing service name.");
const output = resolve(service, "dist/client");
if (!existsSync(resolve(output, "index.html")))
  throw Error("No built client. Run bun run build --service " + name + " on the workstation.");
const root = realpathSync(output);
const probes = mode === "all" ? suites : [mode];
const tests = resolve(service, "source-code/frontend-web-ux/tests");
const script = (suite: string) =>
  resolve(tests, suite === "streaming" ? "streaming.mjs" : suite + "-load.mjs");
for (const suite of probes)
  if (!existsSync(script(suite)))
    throw Error(
      "Adapt this service's game controls and performance assertions in " + script(suite),
    );

let compressed = 0;
const missing = () => new Response(null, { status: 404 });
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") return missing();
    const path = new URL(req.url).pathname;
    if (path.startsWith("/api/")) return missing();
    const file = resolve(
      root,
      "." + (path === "/" ? "/index.html" : path === "/campus" ? "/campus.html" : path),
    );
    const local = (p: string) =>
      p.startsWith(root + sep) && existsSync(p) && realpathSync(p).startsWith(root + sep);
    if (!local(file) || !(await Bun.file(file).exists())) return missing();
    const accepts =
      req.headers
        .get("accept-encoding")
        ?.split(",")
        .map((s) => s.trim()) ?? [];
    const br = accepts.includes("br") && local(file + ".br");
    const gz = !br && accepts.includes("gzip") && local(file + ".gz");
    const headers = new Headers({
      "Content-Type": Bun.file(file).type,
      "Cache-Control": "no-store",
    });
    if (br || gz) {
      compressed++;
      headers.set("Content-Encoding", br ? "br" : "gzip");
    }
    return new Response(Bun.file(file + (br ? ".br" : gz ? ".gz" : "")), { headers });
  },
});
const origin = server.url.href;
try {
  for (const suite of probes) {
    const args = suite === "desktop" ? ["chrome"] : suite === "cold" ? ["1"] : [];
    const rows = [];
    for (let run = 1; run <= (suite === "streaming" ? 1 : Number(count)); run++) {
      const before = compressed;
      const test = Bun.spawn(["node", script(suite), origin, ...args], {
        cwd: service,
        stdout: "pipe",
        stderr: "inherit",
      });
      const log = (await new Response(test.stdout).text()).trim();
      const code = await test.exited;
      if (code !== 0) {
        console.error(suite, run, "failed", log);
        process.exitCode = 1;
        continue;
      }
      if (compressed === before)
        throw Error("No compressed assets were served. Check dist/client/assets.");
      if (suite === "streaming") console.log(log);
      else {
        const { ready, entered, initial, p95, peakSpeed, speed, materialTime, saves } =
          JSON.parse(log);
        if (![ready, entered, p95].every(Number.isFinite)) throw Error(suite + " missing metrics");
        rows.push({
          suite,
          run,
          readyMs: ready,
          enteredMs: entered,
          p95Ms: p95,
          ...(suite === "cold"
            ? { initialBytes: initial, saveRequests: saves.length }
            : { materialsMs: materialTime }),
          speed: peakSpeed ?? speed,
        });
      }
    }
    if (rows.length) console.table(rows);
  }
} finally {
  await server.stop(true);
}
