import { compressAssets } from "@libraries/development-automation";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build as vite } from "vite";
import { chunks } from "./chunks";
import { resources } from "./parts";
const root = resolve(import.meta.dir, "../..");
const client = resolve(root, "dist/client");
const site = new URL(
  process.env.WORLD_XMU_XIANGAN_ORIGIN ?? "https://world-xmu-xiangan.leikunx.com",
).origin;

export async function build() {
  const { entries, files } = await resources(resolve(root, "models"));
  const urls = Object.fromEntries(
    entries.map((e) => [(e.preview ? "preview/" : "") + e.name, e.urls.map((url) => "/" + url)]),
  );
  const favicon = await readFile(resolve(root, "source-code/frontend-web-ux/public/favicon.svg"));
  // Every route needs the campus. Let the browser start its five parts while
  // the engine modules load. All other resources depend on the route or save.
  const preload = urls["campus.glb"]
    .map((url) => `<link rel="preload" as="fetch" href="${url}" crossorigin>`)
    .join("\n");
  await vite({
    root: resolve(root, "source-code/frontend-web-ux"),
    configFile: false,
    envFile: false,
    appType: "mpa",
    resolve: {
      dedupe: ["three"],
      alias: [{ find: /^three$/, replacement: resolve(root, "node_modules/three/src/Three.js") }],
    },
    define: {
      SCULTA_BAY: JSON.stringify(
        (await readFile(resolve(root, "models/library-bay.glb"))).toString("base64"),
      ),
      XA_ASSETS: JSON.stringify(urls),
    },
    plugins: [
      {
        name: "xiangan-site",
        transformIndexHtml: (html) =>
          html
            .replaceAll("%SITE%", site)
            .replace(
              'href="/favicon.svg"',
              `href="data:image/svg+xml;base64,${favicon.toString("base64")}"`,
            )
            .replace("</head>", preload + "</head>"),
      },
    ],
    build: {
      outDir: client,
      emptyOutDir: true,
      assetsInlineLimit: 0,
      target: "es2022",
      chunkSizeWarningLimit: 99,
      rollupOptions: {
        output: { manualChunks: chunks(), onlyExplicitManualChunks: true },
        onwarn(warning, forward) {
          if (warning.code === "CIRCULAR_CHUNK") throw Error(warning.message);
          forward(warning);
        },
      },
    },
  });
  await mkdir(resolve(client, "assets"), { recursive: true });
  for (const [name, data] of files) await writeFile(resolve(client, name), data);
  await writeFile(resolve(client, "../resources.json"), JSON.stringify(entries, null, 2) + "\n");
  await writeFile(
    resolve(client, "robots.txt"),
    "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
  );
  await writeFile(
    resolve(client, "sitemap.xml"),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ["/", "/sky_view", "/sky_view?mode=sandsandbox"]
        .map((path) => "<url><loc>" + site + path + "</loc></url>")
        .join("") +
      "</urlset>\n",
  );
  await compressAssets(resolve(client, "assets"));
}
if (import.meta.main) await build();
