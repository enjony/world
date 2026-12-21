import { parseArgs } from "node:util";
import { buildPlan, root } from "./inventory";
import { requireLocalBuild } from "./local-build";

const { values } = parseArgs({
  options: { plan: { type: "boolean" }, verify: { type: "boolean" }, service: { type: "string" } },
});
const plan = buildPlan(values.service);
const task = values.verify ? "build:dev" : "build";
if (values.plan) {
  console.log(
    JSON.stringify(
      plan.map(({ name, directory, origin }) => ({ name, directory, origin, task })),
      null,
      2,
    ),
  );
} else {
  requireLocalBuild(root);
  for (const service of plan) {
    console.log(service.name, task, service.origin);
    const child = Bun.spawn([process.execPath, "run", task], {
      cwd: service.directory,
      env: { ...process.env, [service.originVariable]: service.origin },
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
    });
    const code = await child.exited;
    if (code !== 0) process.exit(code);
  }
}
