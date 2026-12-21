import { resolve } from "node:path";
import { output } from "./config";
import assert from "node:assert/strict";
const client = resolve(output, "client");
const html = await Bun.file(resolve(client, "index.html")).text();
for (const expected of ['id="world"', 'id="page-state"', "厦门大学", "鹭岛漫游", 'id="save"']) {
  assert(html.includes(expected), "Missing " + expected);
}
assert(!html.includes("/src/") && !html.includes("<!--app-"));
for (const match of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
  const { pathname } = new URL(match[1]!, "http://localhost");
  assert(await Bun.file(resolve(client, "." + pathname)).exists(), "Missing " + match[1]);
}
for (const name of ["campus.html", "assets/campus-site.glb", "assets/watersports.glb"])
  assert(await Bun.file(resolve(client, name)).exists(), "Missing " + name);
assert((await Bun.file(resolve(client, "404.html")).text()).includes("noindex"));
console.log("Verified prerendered HTML, static assets and 404 page");
