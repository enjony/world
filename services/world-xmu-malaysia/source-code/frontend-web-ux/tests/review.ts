import { resolve, join } from "node:path";
import { parseArgs } from "node:util";

export const defaultCache = resolve(
  import.meta.dir,
  "../../../../../.codex/goals/world-xmu-malaysia",
);

export async function interpreter(cache: string, python?: string) {
  if (python) return python;
  const local = join(cache, ".venv/bin/python");
  return (await Bun.file(local).exists()) ? local : "python3";
}

export async function writeReview(
  cache: string,
  report: string,
  python: string,
  measurements?: string,
  status?: number,
) {
  const args = [python, "-B", join(import.meta.dir, "grid_review.py"), cache, report];
  if (measurements) args.push("--measurements", resolve(measurements));
  if (status !== undefined) args.push("--status", String(status));
  const child = Bun.spawn(args, { stdout: "inherit", stderr: "inherit" });
  if (await child.exited) throw Error("Could not verify and package the grid captures");
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      cache: { type: "string" },
      report: { type: "string" },
      python: { type: "string" },
      measurements: { type: "string" },
      "verify-only": { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help || !values.report) {
    console.log(
      "bun run test:review --report <test:grid directory> [--cache <tile cache>] [--python <path>] [--measurements <site IDs>] [--verify-only]",
    );
    console.log(
      [
        "test:grid automatically writes a private review.html beside results.json, reference.png and render.png.",
        "This command rebuilds it from those files and the 140 pinned PNGs in <cache>/19 with Python, Pillow and NumPy.",
        "Use --measurements to add matching geometry.png and materials.json site IDs to the navigation controls.",
        "The HTML file alone opens offline. Keep it private because it embeds the university map.",
        "Chrome tests all 492 pairs, native and aggregate sorting, failed cells, site filters, keyboard navigation, overlay and clipping.",
        "Use --verify-only to check the existing HTML against results and mosaics without Python or the tile cache.",
      ].join("\n"),
    );
    if (!values.help) process.exitCode = 1;
  } else {
    const report = resolve(values.report),
      cache = resolve(values.cache ?? defaultCache);
    if (!values["verify-only"])
      await writeReview(
        cache,
        report,
        await interpreter(cache, values.python),
        values.measurements,
      );
    const { verifyReview } = await import("./verify-review");
    await verifyReview(report);
  }
}
