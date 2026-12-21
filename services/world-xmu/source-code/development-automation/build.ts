import { mapFile, mapFiles } from "../frontend-web-ux/maps";
import { compressAssets } from "@libraries/development-automation";
import { build } from "vite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  packSiming,
  simingTransfer,
  unpackSiming,
} from "../frontend-web-ux/src/pages/home/siming-transfer";
import { configFile, output, root } from "./config";

const client = resolve(output, "client");
const server = resolve(output, "server");
const web = resolve(root, "source-code/frontend-web-ux");
await build({
  configFile,
  build: {
    outDir: client,
    rollupOptions: {
      input: { main: resolve(web, "index.html"), campus: resolve(web, "campus.html") },
    },
  },
});
await build({
  configFile,
  build: {
    ssr: resolve(root, "source-code/frontend-web-ux/src/entry-server.tsx"),
    outDir: server,
    copyPublicDir: false,
  },
});
const renderer = await import(pathToFileURL(resolve(server, "entry-server.js")).href);
const template = (await Bun.file(resolve(client, "index.html")).text()).replace(
  "/assets/siming.glb",
  "/assets/" + simingTransfer,
);
await Bun.write(resolve(server, "template.html"), template);
for (const path of ["/", null]) {
  const page = renderer.render({ path, year: new Date().getFullYear() });
  await Bun.write(
    resolve(client, path ? "index.html" : "404.html"),
    renderer.renderDocument(template, page),
  );
}
const origin = renderer.site.origin;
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
const original = await Bun.file(resolve(assets, "siming.glb")).arrayBuffer();
const packed = packSiming(original.slice(0));
if (!Buffer.from(original).equals(Buffer.from(unpackSiming(packed.slice(0)))))
  throw new Error("Siming transfer did not restore the original GLB exactly");
await Bun.write(resolve(assets, simingTransfer), packed);
await compressAssets(assets);

// Supply both the complete projected ODbL extract and the game adaptation.
for (const name of mapFiles) await Bun.write(resolve(assets, name), mapFile(name));
