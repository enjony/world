import { mapFile, mapFiles } from "../frontend-web-ux/maps";
import { compressAssets } from "@libraries/development-automation";
import { build } from "vite";
import { resolve } from "node:path";
import { siteOrigin } from "../frontend-web-ux/src/shared/site";
import {
  packSiming,
  simingTransfer,
  unpackSiming,
} from "../frontend-web-ux/src/pages/home/siming-transfer";
import { configFile, output, root } from "./config";

const client = resolve(output, "client");
const web = resolve(root, "source-code/frontend-web-ux");
await build({
  configFile,
  build: {
    outDir: client,
    rollupOptions: {
      input: {
        main: resolve(web, "index.html"),
        campus: resolve(web, "campus.html"),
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
const original = await Bun.file(resolve(assets, "siming.glb")).arrayBuffer();
const packed = packSiming(original.slice(0));
if (!Buffer.from(original).equals(Buffer.from(unpackSiming(packed.slice(0)))))
  throw new Error("Siming transfer did not restore the original GLB exactly");
await Bun.write(resolve(assets, simingTransfer), packed);
await compressAssets(assets);

// Supply both the complete projected ODbL extract and the game adaptation.
for (const name of mapFiles) await Bun.write(resolve(assets, name), mapFile(name));
