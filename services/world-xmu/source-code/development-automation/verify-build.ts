import { resolve } from "node:path";
import { output } from "./config";
import assert from "node:assert/strict";
const client = resolve(output, "client");
const html = await Bun.file(resolve(client, "index.html")).text();
for (const expected of [
  'id="world"',
  'id="page-state"',
  "厦门大学",
  "<title>厦大漫游</title>",
  '<meta property="og:title" content="厦大漫游"',
  '"name":"厦大漫游"',
  "<h1>厦大漫游</h1>",
  "<strong>厦大漫游</strong>",
  'id="save"',
]) {
  assert(html.includes(expected), "Missing " + expected);
}
assert(!html.includes("/src/") && !html.includes("<!--app-"));
for (const match of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
  const { pathname } = new URL(match[1]!, "http://localhost");
  assert(await Bun.file(resolve(client, "." + pathname)).exists(), "Missing " + match[1]);
}
for (const name of ["campus.html", "assets/campus-site.glb", "assets/watersports.glb"])
  assert(await Bun.file(resolve(client, name)).exists(), "Missing " + name);
const missing = await Bun.file(resolve(client, "404.html")).text();
assert(missing.includes("noindex") && missing.includes("<title>页面未找到 · 厦大漫游</title>"));
console.log("Verified prerendered HTML, static assets and 404 page");
