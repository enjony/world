import { build } from "vite";
import { compressAssets } from "@libraries/development-automation";
import { resolve } from "node:path";
import { client, options, pageHTML, site } from "./config";
import { pages } from "../frontend-web-ux/src/pages";

await build(options);
// Reuse Vite's exact hashed entry and module graph for all three heads.
const template = await Bun.file(resolve(client, "index.html")).text();
for (const name of ["walk", "whitebox", "sandbox"] as const) {
  const filename = name === "walk" ? "index" : name;
  await Bun.write(resolve(client, filename + ".html"), pageHTML(template, name));
}
await Bun.write(
  resolve(client, "robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
);
await Bun.write(
  resolve(client, "sitemap.xml"),
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    Object.values(pages)
      .map(({ path }) => "<url><loc>" + site + path + "</loc></url>")
      .join("") +
    "</urlset>",
);
await compressAssets(resolve(client, "assets"));

await import("./verify-build");
