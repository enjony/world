import { copyFile, mkdir, cp } from "node:fs/promises";
export async function build() {
  await mkdir("dist/client", { recursive: true });
  await copyFile("source-code/frontend-web-ux/index.html", "dist/client/index.html");
  await copyFile("models/campus.glb", "dist/client/campus.glb");
  await copyFile("models/bench.glb", "dist/client/bench.glb");
  await cp("models/materials", "dist/client/materials", { recursive: true });
  const result = await Bun.build({
    entrypoints: ["source-code/frontend-web-ux/campus.ts"],
    outdir: "dist/client",
    define: {
      SCULTA_BAY: JSON.stringify(
        Buffer.from(await Bun.file("models/library-bay.glb").arrayBuffer()).toString("base64"),
      ),
    },
    minify: true,
  });
  if (!result.success) throw new AggregateError(result.logs);
}
if (import.meta.main) await build();
