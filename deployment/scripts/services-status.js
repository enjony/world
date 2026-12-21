import { parseArgs } from "node:util";
import { buildPlan } from "./inventory";

const { values } = parseArgs({
  options: { public: { type: "boolean" }, json: { type: "boolean" }, service: { type: "string" } },
});

const rows = await Promise.all(
  buildPlan(values.service).map(async (s) => {
    const origin = values.public ? s.origin : "http://127.0.0.1:" + s.port;
    const url = origin + s.health;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error" });
      const body = await response.json();
      const ok = response.ok && body.service === s.name && body.status === "ok";
      return { name: s.name, url, ok, result: ok ? "ready" : "unexpected health response" };
    } catch (error) {
      return { name: s.name, url, ok: false, result: error.message };
    }
  }),
);
if (values.json) console.log(JSON.stringify(rows, null, 2));
else console.table(rows);
if (rows.some((s) => !s.ok)) process.exitCode = 1;
