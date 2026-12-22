import {
  simingTransfer,
  districtTransfer,
} from "../frontend-web-ux/src/pages/home/siming-transfer";
import { heroTransfer, egretTransfer } from "../frontend-web-ux/src/pages/home/hero-transfer";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { gameTitle, siteOrigin } from "../frontend-web-ux/src/shared/site";
import { output } from "./config";

const client = resolve(output, "client");
const read = (name: string) => Bun.file(resolve(client, name)).text();
const { origin } = new URL(process.env.WORLD_XMU_ORIGIN || siteOrigin);
const html = await read("index.html");
const missing = await read("404.html");
const board = await read("issues.html");
assert(board.includes('<link rel="canonical" href="https://world-issues.leikunx.com/"'));
assert(board.includes("<title>玩家反馈 · 厦大漫游</title>"));
assert.doesNotMatch(board, /\/src\/|\.(glb|bin)\b|\/api\/save|_telemetry/);
assert.equal([...board.matchAll(/<script\b[^>]*src="\/assets\/[^"]+\.js"/g)].length, 1);
for (const match of board.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) {
  assert(await Bun.file(resolve(client, match[1]!)).exists(), "Missing " + match[1]);
}

for (const page of [html, missing]) {
  assert(page.includes('<html lang="zh-CN">'));
  assert(page.includes('<link rel="canonical" href="' + origin + '/"'));
  assert(page.includes('<meta property="og:url" content="' + origin + '/"'));
  assert.doesNotMatch(page, /\/src\/|<!--app-|page-state|id="(?:world|hud|save)"|\.(?:glb|bin)\b/);
  for (const match of page.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    if (match[1] === "/") continue;
    const { pathname } = new URL(match[1]!, origin);
    assert(await Bun.file(resolve(client, "." + pathname)).exists(), "Missing " + match[1]);
  }
}
assert(html.includes("<title>" + gameTitle + "</title>"));
assert(html.includes('<meta property="og:title" content="' + gameTitle + '"'));
assert(html.includes('id="startup" role="status"'));
const data = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert(data, "Missing structured data");
const details = JSON.parse(data[1]!);
assert.equal(details["@type"], "VideoGame");
assert.equal(details.name, gameTitle);
assert.equal(details.inLanguage, "zh-CN");
assert.equal(details.url, origin + "/");
assert.equal(details.description, html.match(/<meta name="description" content="([^"]+)"/)?.[1]);

const entries = [...html.matchAll(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/g)];
assert.equal(entries.length, 1, "Expected one static module entry");
assert(
  missing.includes("noindex") && missing.includes("<title>页面未找到 · " + gameTitle + "</title>"),
);
assert(missing.includes('href="/"') && !missing.includes("<script"));
assert((await read("robots.txt")).includes("Sitemap: " + origin + "/sitemap.xml"));
assert((await read("sitemap.xml")).includes("<loc>" + origin + "/</loc>"));
for (const name of ["campus.html", "assets/campus-site.glb", "assets/watersports.glb"])
  assert(await Bun.file(resolve(client, name)).exists(), "Missing " + name);
for (const name of [simingTransfer, districtTransfer, heroTransfer, egretTransfer]) {
  for (const encoding of ["", ".br", ".gz"]) {
    const file = Bun.file(resolve(client, "assets", name + encoding));
    assert((await file.exists()) && file.size > 0, "Missing model " + name + encoding);
  }
}
console.log("Verified static game entry, metadata, assets and 404 page");
