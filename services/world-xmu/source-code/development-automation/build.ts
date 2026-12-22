import { saveKey } from "../frontend-web-ux/src/pages/home/persistence";
import { tabIcon } from "./tab-icon";
import { startingGround } from "./starting-ground";
import { mapFile, mapFiles } from "../frontend-web-ux/maps";
import { compressAssets } from "@libraries/development-automation";
import { build } from "vite";
import { resolve } from "node:path";
import { siteOrigin } from "../frontend-web-ux/src/shared/site";
import { prepareImages } from "./images";
import { prepareModels } from "./models";
import { configFile, output, root } from "./config";

const client = resolve(output, "client");
const web = resolve(root, "source-code/frontend-web-ux");
const models = await prepareModels(web);
const images = await prepareImages(web);
await build({
  configFile,
  define: {
    __IMAGE_PARTS__: JSON.stringify(images.parts),
    __MODEL_PATHS__: JSON.stringify(models.paths),
    __SITE_PARTS__: JSON.stringify(models.site),
  },
  plugins: [
    {
      name: "opening-terrain",
      enforce: "pre",
      load(id) {
        if (id.endsWith("/pages/home/initial-survey.ts"))
          return "export default " + JSON.stringify(startingGround());
      },
    },
  ],
  build: {
    outDir: client,
    copyPublicDir: false,
    rollupOptions: {
      input: {
        main: resolve(web, "index.html"),
        campus: resolve(web, "campus.html"),
        issues: resolve(web, "issues.html"),
        missing: resolve(web, "404.html"),
      },
    },
  },
});
const { origin, protocol } = new URL(process.env.WORLD_XMU_ORIGIN || siteOrigin);
if (protocol !== "https:" && protocol !== "http:") throw new Error("Invalid WORLD_XMU_ORIGIN");
if (origin !== siteOrigin) {
  // Keep social previews, structured data and discovery files on the same host.
  for (const page of ["index.html", "404.html"]) {
    const file = Bun.file(resolve(client, page));
    await Bun.write(
      file,
      (await file.text()).replaceAll(siteOrigin, () => origin),
    );
  }
}
await Bun.write(
  resolve(client, "robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n",
);
await Bun.write(
  resolve(client, "sitemap.xml"),
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
    origin +
    "/</loc></url></urlset>",
);

const assets = resolve(client, "assets");
// Keep source models and full-size reference images in the workspace.
// The release only needs the smaller, lossless representations.
const source = resolve(web, "public");
for (const file of new Bun.Glob("**/*").scanSync({ cwd: source, onlyFiles: true })) {
  if (file.endsWith(".glb") || images.parts["/" + file]) continue;
  await Bun.write(resolve(client, file), Bun.file(resolve(source, file)));
}

const icon = tabIcon(Buffer.from(await Bun.file(resolve(source, "favicon.ico")).bytes()));
// Start the current view alongside the modules that consume it. An ordinary
// gate visit never preloads the district, dock, sculptures or map renderer.
for (const [page, names] of [
  ["index.html", ["siming-gate"]],
  ["campus.html", ["campus-overview"]],
] as const) {
  const file = Bun.file(resolve(client, page));
  let links = names
    .flatMap((name) => models.paths["/assets/" + name + ".bin"]!.files)
    .map((href) => '<link rel="preload" as="fetch" href="' + href + '" crossorigin />')
    .join("\n    ");
  if (page === "index.html") {
    // Only a new visitor always needs the default suit. With a stored game
    // wait for localSave() to validate the selection, including outfit zero.
    const egret = models.paths["/assets/egret.bin"]!.files;
    links += `
    <script>
      try {
        if (localStorage.getItem(${JSON.stringify(saveKey)}) === null) {
          for (const url of ${JSON.stringify(egret)}) {
            const link = document.createElement("link");
            link.rel = "preload";
            link.as = "fetch";
            link.crossOrigin = "";
            link.href = url;
            document.head.append(link);
          }
        }
      } catch {}
    </script>`;
  }
  let html = (await file.text()).replace(
    /<link [^>]*href="\/assets\/campus-overview\.glb"[^>]*>/,
    "",
  );
  if (icon) html = html.replace(/<link rel="icon"[^>]*>/, icon);
  await Bun.write(file, html.replace("<head>", "<head>\n    " + links));
}
await compressAssets(client);
await compressAssets(assets);
await models.write(client);
await images.write(client);

// Keep the complete ODbL extract directly downloadable. Nginx can expand
// the small gzip file for clients that require an identity representation.
for (const name of mapFiles) {
  const data = mapFile(name);
  if (name === "osm-siming.json") {
    const gzip = Bun.gzipSync(Buffer.from(data), { level: 9 });
    gzip[9] = 3;
    await Bun.write(resolve(assets, name + ".gz"), gzip);
  } else await Bun.write(resolve(assets, name), data);
}
