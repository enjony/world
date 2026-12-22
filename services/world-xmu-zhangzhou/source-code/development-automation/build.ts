import { build } from "vite";
import { compressAssets } from "@libraries/development-automation";
import { resolve } from "node:path";
import { client, options, site } from "./config";

await build(options);
await Bun.write(
  resolve(client, "robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
);
await Bun.write(
  resolve(client, "sitemap.xml"),
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
    site +
    "/</loc></url><url><loc>" +
    site +
    "/sky-view</loc></url><url><loc>" +
    site +
    "/sky-view?mode=sandbox</loc></url></urlset>",
);
await compressAssets(resolve(client, "assets"));
