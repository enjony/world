// Replay the service's real browser tests against precompressed workstation output.
// The separate live probe runs only when explicitly selected.
import { existsSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";

const [name = "world-xmu", mode = "all", count = "3", baseline, ...extra] = Bun.argv.slice(2);
const suites = ["desktop", "cold", "streaming"];
if (
  extra.length ||
  !/^world-[a-z0-9-]+$/.test(name) ||
  ![...suites, "all", "campus", "walk", "live"].includes(mode) ||
  !/^[1-9]\d?$/.test(count)
)
  throw Error(
    "From repo root: bun .agents/skills/create-new-world-service/scripts/bench.ts world-xmu [all|desktop|cold|streaming|campus|walk|live] [1..99] [previous-dist/client]",
  );
const service = resolve("services", name);
if (!existsSync("nginx-routing/production.json") || !existsSync(resolve(service, "package.json")))
  throw Error("Run from world root with an existing service name.");
const tests = resolve(service, "source-code/frontend-web-ux/tests");
if (mode === "live") {
  if (baseline !== undefined || Number(count) > 5)
    throw Error("Use 1–5 live runs without a local comparison directory.");
  const file = resolve(tests, "live-load.mjs");
  if (!existsSync(file)) throw Error("Adapt this service's browser test in " + file);
  process.exit(
    await Bun.spawn(["node", file, count], { cwd: service, stdout: "inherit", stderr: "inherit" })
      .exited,
  );
}
const output = resolve(service, "dist/client");
if (!existsSync(resolve(output, "index.html")))
  throw Error("No built client. Run bun run build --service " + name + " on the workstation.");
const builds = [{ label: "current", root: realpathSync(output) }];
if (baseline !== undefined) {
  if (!existsSync(resolve(baseline, "index.html")) || !existsSync(resolve(baseline, "assets")))
    throw Error("Expected the previous build's dist/client directory.");
  const root = realpathSync(baseline);
  if (root === builds[0]!.root) throw Error("Use a separate baseline directory.");
  builds.unshift({ label: "previous", root });
}
const probes = mode === "all" ? suites : [mode];
const script = (suite: string) =>
  resolve(tests, suite === "streaming" ? "streaming.mjs" : suite + "-load.mjs");
for (const suite of probes)
  if (!existsSync(script(suite)))
    throw Error(
      "Adapt this service's game controls and performance assertions in " + script(suite),
    );

async function sample(root: string, suite: string) {
  let compressed = 0;
  // Preserve the browser URL. A service can share its entry shell or
  // provide dedicated files for the viewer and its older deep links.
  const shell = (first: string, second: string) =>
    [first, second].find((file) => existsSync(resolve(root, file))) ?? "index.html";
  const entries = new Map([
    ["/", "index.html"],
    ["/sky-view", shell("sky-view.html", "campus.html")],
    ["/campus", shell("campus.html", "sky-view.html")],
  ]);
  const missing = () => new Response(null, { status: 404 });
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      if (req.method !== "GET" && req.method !== "HEAD") return missing();
      const path = new URL(req.url).pathname;
      if (path.startsWith("/api/")) return missing();
      const file = resolve(root, entries.get(path) ?? "." + path);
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
  try {
    const args = suite === "desktop" ? ["chrome"] : suite === "cold" ? ["1"] : [];
    const test = Bun.spawn(["node", script(suite), server.url.href, ...args], {
      cwd: service,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [code, stdout, stderr] = await Promise.all([
      test.exited,
      new Response(test.stdout).text(),
      new Response(test.stderr).text(),
    ]);
    if (!code && !compressed)
      throw Error("No compressed assets were served. Check dist/client/assets.");
    return { code, log: stdout.trim(), error: stderr.trim() };
  } finally {
    await server.stop(true);
  }
}

for (const suite of probes) {
  const rows = [];
  for (let run = 1; run <= (suite === "streaming" ? 1 : Number(count)); run++) {
    // Alternate the first build in each pair to reduce warm-up and load bias.
    for (const { label, root } of run % 2 ? builds : [...builds].reverse()) {
      const { code, log, error } = await sample(root, suite);
      if (code) process.exitCode = 1;
      const context = [suite, label, run].join(" ");
      const assertion = error.match(/^AssertionError[^\n]*/m)?.[0];
      if (suite === "campus" || suite === "walk") {
        if (error) console.error(context, error);
        if (process.env.WORLD_BENCH_VERBOSE === "1") console.log(context, log);
        if (!log.startsWith("[")) throw Error(context + " missing metrics");
        const readings = JSON.parse(log);
        if (!Array.isArray(readings) || !readings.length) throw Error(context + " empty report");
        for (const r of readings) {
          if (![r.ready, r.entered, r.p95, r.max, r.initial].every(Number.isFinite))
            throw Error(context + " incomplete metrics");
          rows.push({ build: label, run, result: code ? "FAIL" : "pass", ...r });
        }
        continue;
      }
      if (code && (!assertion || suite === "streaming" || !log.startsWith("{"))) {
        console.error(context, "failed", error, log);
        continue;
      }
      if (suite === "streaming") {
        console.log(label, log);
        continue;
      }
      if (code) console.error(context, assertion);
      if (process.env.WORLD_BENCH_VERBOSE === "1") console.log(context, log, error);
      // The cold tests write metrics before their assertions. Keep failed
      // trials in the table and propagate the failure to the caller.
      const {
        ready,
        entered,
        initial,
        p95,
        max,
        swapFrameMs,
        peakSpeed,
        speed,
        materialTime,
        saves,
      } = JSON.parse(log);
      if (![ready, entered, p95].every(Number.isFinite)) throw Error(context + " missing metrics");
      rows.push({
        suite,
        build: label,
        run,
        result: code ? "FAIL" : "pass",
        readyMs: ready,
        enteredMs: entered,
        p95Ms: p95,
        maxMs: max,
        swapFrameMs: swapFrameMs ?? "—",
        ...(suite === "cold"
          ? { initialBytes: initial, saveRequests: saves.length }
          : { materialsMs: materialTime }),
        speed: peakSpeed ?? speed,
      });
    }
  }
  if (rows.length) console.table(rows);
}
