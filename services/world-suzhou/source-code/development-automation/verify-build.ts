import { surveyFiles } from "./region-assets";
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { readdir, readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import ts from "typescript";
import { prepare, split } from "./assets";
import { client, root, site } from "./config";

type ModelTable = Record<string, [string, number][]>;
const encoded = /\.(?:js|css|glb|bin)$/;
const shell = ["index.html", "white.html", "favicon.svg", "robots.txt", "sitemap.xml"];

// Inspect the table the browser actually imports, including chunk order and byte
// lengths. Vite may simplify object keys and write numbers such as 96e3. Never
// evaluate compiled client code in the verification process.
function readModels(code: string, names: Set<string>): ModelTable[] {
  if (!code.includes("/assets/")) return [];
  const ast = ts.createSourceFile(
    "client.js",
    code,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.JS,
  );
  const tables: ModelTable[] = [];
  function visit(node: ts.Node) {
    if (
      !ts.isObjectLiteralExpression(node) ||
      !node.properties.some(
        (p) =>
          ts.isPropertyAssignment(p) &&
          (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
          names.has(p.name.text) &&
          ts.isArrayLiteralExpression(p.initializer),
      )
    ) {
      ts.forEachChild(node, visit);
      return;
    }
    const entries: ModelTable = {};
    for (const p of node.properties) {
      ok(
        ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)),
        "Invalid model entry",
      );
      const key = p.name.text;
      ok(names.has(key) && !Object.hasOwn(entries, key), "Unexpected or duplicate model " + key);
      ok(ts.isArrayLiteralExpression(p.initializer), "Invalid chunk list for " + key);
      entries[key] = p.initializer.elements.map((part) => {
        ok(
          ts.isArrayLiteralExpression(part) && part.elements.length === 2,
          "Invalid chunk for " + key,
        );
        const [url, length] = part.elements;
        ok(
          url && ts.isStringLiteral(url) && length && ts.isNumericLiteral(length),
          "Invalid part for " + key,
        );
        return [url.text, Number(length.text)];
      });
    }
    tables.push(entries);
  }
  visit(ast);
  return tables;
}

export async function verifyBuild(directory = client, models?: ReadonlyMap<string, Uint8Array>) {
  const contents = new Map<string, Buffer>();
  let largest = 0,
    compressed = 0;
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    ok(entry.isFile(), "Unexpected output " + entry.name);
    const file = resolve(entry.parentPath, entry.name);
    const name = relative(directory, file).replaceAll("\\", "/");
    const bytes = await readFile(file);
    ok(
      bytes.length > 0 && bytes.length < 100_000,
      "Size violation " + name + " (" + bytes.length + ")",
    );
    largest = Math.max(largest, bytes.length);
    contents.set(name, bytes);
  }

  function read(path: string) {
    const file = contents.get(path);
    ok(file, "Missing " + path);
    return file;
  }
  const assets = new Set<string>();
  for (const [name, bytes] of contents) {
    const plain = name.replace(/\.(?:br|gz)$/, "");
    if (plain !== name) {
      ok(encoded.test(plain), "Unexpected encoding " + name);
      const unpacked = name.endsWith(".br") ? brotliDecompressSync(bytes) : gunzipSync(bytes);
      ok(unpacked.equals(read(plain)), "Invalid compressed contents " + name);
      compressed++;
      continue;
    }
    if (shell.includes(name)) continue;
    ok(
      /^assets\/[\w-]+-[\w-]{8}\.(?:css|js|glb|bin|webp|png|svg|woff2)$/.test(name),
      "Unexpected or unversioned " + name,
    );
    assets.add(name);
    if (encoded.test(name)) {
      read(name + ".br");
      read(name + ".gz");
    }
  }
  for (const name of shell) read(name);
  ok(read("index.html").includes('href="' + site + '/"'), "Invalid canonical link");
  ok(read("robots.txt").includes(site + "/sitemap.xml"), "Invalid sitemap link");
  ok(read("sitemap.xml").includes(site + "/"), "Invalid site origin");

  // Follow both static imports and lazy routes, rejecting unreachable chunks.
  const pending = new Set<string>();
  for (const page of ["index.html", "white.html"]) {
    const html = read(page).toString();
    ok(
      /苏州|姑苏/.test(html) && !html.includes("%ORIGIN%") && !html.includes("/src/"),
      "Invalid " + page,
    );
    for (const [, path] of html.matchAll(/(?:src|href)=["']\/([^"'?#]*)/g)) {
      if (path && !["map", "map.html", "sky-view"].includes(path)) {
        read(path);
        if (path.startsWith("assets/")) pending.add(path);
      }
    }
  }
  const table: ModelTable = {};
  const originals = models ?? (await prepare(root));
  for (const [key, data] of originals) {
    table[key] = split(key, data).map(({ filename, chunk }) => ["/" + filename, chunk.byteLength]);
  }
  const found: ModelTable[] = [];
  const surveyRefs = new Set<string>();
  const keys = new Set(originals.keys());
  const scanner = new Bun.Transpiler({ loader: "js" });
  for (const path of pending) {
    ok(assets.delete(path), "Missing or unexpected resource " + path);
    if (!/\.(css|js)$/.test(path)) continue;
    const text = read(path).toString();
    if (path.endsWith(".js")) {
      found.push(...readModels(text, keys));
      for (const [, reference] of text.matchAll(
        /["'](\/assets\/sz-(?:blocks|overview|horizon)-[\w-]+\.bin)["']/g,
      ))
        surveyRefs.add(reference!);
      for (const { path: dep } of scanner.scanImports(text)) {
        ok(dep.startsWith("./") || dep.startsWith("/assets/"), "Unexpected client import " + dep);
        pending.add(dep.startsWith("./") ? "assets/" + dep.slice(2) : dep.slice(1));
      }
    }
    for (const [, url] of text.matchAll(
      /["'(]\/?(assets\/[\w.-]+\.(?:js|css|webp|png|svg|woff2))["')]/g,
    ))
      pending.add(url!);
  }
  strictEqual(found.length, 1, "Expected a single runtime model table");
  deepStrictEqual(found[0], table, "Wrong runtime model table");
  for (const [key, parts] of Object.entries(table)) {
    const result = Buffer.concat(
      parts.map(([path]) => {
        const name = path.slice(1);
        ok(assets.delete(name), "Missing or duplicate model part " + name);
        return read(name);
      }),
    );
    ok(result.equals(originals.get(key)!), "Reconstruction mismatch " + key);
  }
  if (!models) {
    for (const layer of ["blocks", "overview", "horizon"] as const) {
      const { source, index } = surveyFiles(root, layer);
      const raw = Buffer.concat(
        index.map(([, [url, length]]) => {
          ok(
            surveyRefs.delete(url) && assets.delete(url.slice(1)),
            "Unreferenced survey part " + url,
          );
          const bytes = read(url.slice(1));
          strictEqual(length, bytes.length);
          return bytes;
        }),
      );
      ok(raw.equals(source), "Survey reconstruction mismatch " + layer);
    }
    strictEqual(surveyRefs.size, 0);
  }
  deepStrictEqual([...assets], [], "Unreferenced assets");
  return { files: contents.size, models: originals.size, compressed, largest };
}

if (import.meta.main) console.log("Suzhou build", await verifyBuild());
