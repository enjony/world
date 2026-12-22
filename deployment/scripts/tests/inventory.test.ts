import { expect, test } from "bun:test";
import { readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { buildPlan, root } from "../inventory";
import { frontends } from "../../../nginx-routing/production.json";

test("all services are registered once and selected only by exact name", () => {
  const folders = readdirSync(join(root, "services"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name);
  const plan = buildPlan();
  expect(plan.map((s) => s.name).sort()).toEqual(folders.sort());
  expect(new Set(plan.map((s) => s.port)).size).toBe(plan.length);
  expect(new Set(plan.map((s) => s.hostname)).size).toBe(plan.length);
  for (const s of plan) expect(buildPlan(s.name)).toEqual([s]);
  expect(() => buildPlan("../world-xmu")).toThrow("Unknown service");
});

test("each service has a local build, matching unit and enabled proxy to its own port", async () => {
  const routing = join(root, "nginx-routing");
  for (const service of buildPlan()) {
    const pkg = await Bun.file(join(service.directory, "package.json")).json();
    expect(pkg.name).toBe(service.name);
    expect(pkg.scripts.build).toBeTruthy();
    expect(pkg.scripts["build:dev"]).toBeTruthy();
    expect(await Bun.file(join(service.directory, "bun.lock")).exists()).toBe(true);
    const filename = join(routing, "nginx/sites-available", service.hostname);
    expect(realpathSync(join(routing, "nginx/sites-enabled", service.hostname))).toBe(
      realpathSync(filename),
    );
    const site = await Bun.file(filename).text();
    expect(site).toContain("server_name " + service.hostname + ";");
    expect(site).toContain("proxy_pass http://127.0.0.1:" + service.port + ";");
    expect(site).toContain("return 308 " + service.origin + "$request_uri;");
    const unit = await Bun.file(join(routing, "systemd", service.unit)).text();
    expect(unit).toContain("Environment=HOST=127.0.0.1\n");
    expect(unit).toContain("Environment=PORT=" + service.port + "\n");
    expect(unit).toContain("_DATA_DIRECTORY=" + service.data + "\n");
    expect(unit).toContain("WorkingDirectory=/srv/world/services/" + service.name + "\n");
    expect(
      await Bun.file(join(service.directory, "source-code/backend-service/index.ts")).exists(),
    ).toBe(true);
  }
});

test("production keeps static and anonymous telemetry traffic outside the Bun API", async () => {
  const [service] = buildPlan("world-xmu");
  expect(service!.mode).toBe("api");
  const config = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  expect(config).toContain("root " + service!.staticRoot + ";");
  expect(config.match(/proxy_pass http:\/\/127\.0\.0\.1:/g)).toHaveLength(3);
  expect(config).toMatch(/location \^~ \/api\/ \{\s+proxy_pass http:\/\/127\.0\.0\.1:3022;/);
  expect(config).toContain('"POST:https://world-xmu.leikunx.com" 1;');
  expect(config).toContain("proxy_pass https://analytics.leikunx.com;");
  expect(config).toContain("proxy_pass_request_headers off;");
  expect(config).toContain("proxy_ssl_verify on;");
  expect(config).toContain("client_max_body_size 2k;");
  expect(config.match(/location = \/a535fc15ff8fc233661c047ea66cac62\.txt/g)).toHaveLength(2);
});

test("one static issue board exposes the public list and details, without game save or write routes", async () => {
  const [site] = frontends;
  expect(site).toEqual({
    hostname: "world-issues.leikunx.com",
    service: "world-xmu",
    entry: "issues.html",
    mode: "read-only",
    api: "/api/issues",
  });
  const [service] = buildPlan(site!.service);
  const source = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  const board = source.split("server_name " + site!.hostname + ";")[2]!;
  expect(board).toContain("root " + service!.staticRoot + ";");
  const entry = board.split("location = / {")[1]!.split("\n    }")[0]!;
  expect(entry).toContain("types { }");
  expect(entry).toContain("default_type text/html;");
  expect(entry).toContain("try_files /issues.html$xmu_suffix /issues.html =404;");
  expect(board).toContain("add_header Vary $xmu_vary;");
  expect(board).toContain("add_header Content-Encoding $xmu_encoding;");
  expect(board).toContain("location = /issues.html { return 308 /$is_args$args; }");
  expect(board).toContain("location ~ ^/api/issues(/[1-9][0-9]*)?$");
  expect(board).toContain("if ($request_method !~ ^(GET|HEAD)$) { return 405; }");
  expect(board).not.toContain("/api/save");
  expect(board).not.toContain("location ^~ /api/");
  expect(board).not.toContain("_telemetry");
  const write = source.split("location ^~ /api/issues {")[1]!.split("}")[0]!;
  expect(write).toContain("limit_req zone=xmu_issue_create burst=3 nodelay;");
  for (const scope of [write, board]) {
    expect(scope).toContain('proxy_set_header Cookie "";');
    expect(scope).toContain('proxy_set_header Authorization "";');
    expect(scope).toContain("access_log off;");
  }
  expect(source).toContain('"POST:/api/issues" $binary_remote_addr;');
});

test("pages and icons negotiate sidecars and only content-addressed model URLs are immutable", async () => {
  const [service] = buildPlan("world-xmu");
  const config = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  expect(config).toContain("add_header Vary $xmu_vary;");
  expect(config).toContain("add_header Content-Encoding $xmu_encoding;");
  expect(config).toContain("add_header Cache-Control $xmu_cache;");
  expect(config).toContain(
    String.raw`~^/(index\.html|campus\.html|issues\.html|favicon\.svg)(\.(br|gz))?$ Accept-Encoding;`,
  );
  for (const [route, type, file] of [
    ["/", "text/html", "/index.html"],
    ["/campus", "text/html", "/campus.html"],
    ["/favicon.svg", "image/svg+xml", "$uri"],
  ]) {
    const block = config.split("location = " + route + " {")[1]?.split("\n    }")[0];
    expect(block).toContain("types { }");
    expect(block).toContain("default_type " + type + ";");
    expect(block).toContain("try_files " + file + "$xmu_suffix " + file + " =404;");
  }
  const map = config.split("map $uri $xmu_cache {")[1]!.split("\n}")[0]!;
  expect(map).toContain('default "no-cache";');
  const rules = Array.from(
    map.matchAll(/^\s*"?~(\^\S+\$)"? "public, max-age=31536000, immutable";/gm),
    ([, pattern]) => new RegExp(pattern!),
  );
  const cached = (file: string) => rules.some((rule) => rule.test("/assets/" + file));
  // Evaluate all immutable rules so a broader match cannot override the
  // model and image restrictions. Packed pieces have no HTTP sidecars.
  expect(rules.length).toBe(map.match(/immutable";/g)?.length ?? 0);
  for (const ending of ["", ".br", ".gz"]) {
    expect(cached("transit-0_b-xY80.js" + ending)).toBe(true);
    expect(cached("transit-map-0_b-xY80.css" + ending)).toBe(true);
    expect(cached("transit-0123456789abcdef.bin" + ending)).toBe(ending === "");
    for (const file of [
      "transit.bin",
      "transit-0123456789abcde.bin",
      "transit-0123456789ABCDEF.bin",
      "transit.glb",
      "transit-1234567.glb",
      "transit-0_b-xY80.glb",
      "campus-site.glb",
      "watersports.glb",
      "siming-v3.bin",
    ])
      expect(cached(file + ending)).toBe(false);
  }
  for (const name of [
    "campus-site",
    "campus-overview",
    "campus-white",
    "siming-gate",
    "siming-detail",
    "hero",
    "egret",
    "watersports",
    "transit",
    "luxun",
    "chen-jiageng",
  ])
    expect(cached(name + "-0123456789abcdef.bin")).toBe(true);
  for (const prefix of ["materials/tree-v1", "seedream-library"]) {
    expect(cached(prefix + "-0123456789abcdef.part")).toBe(true);
    expect(cached(prefix + "-0123456789abcdef.part.gz")).toBe(false);
    expect(cached(prefix + ".part")).toBe(false);
    expect(cached(prefix + ".webp")).toBe(false);
  }
  expect(config).toContain("location = /assets/osm-siming.json {");
  expect(config).toContain("gzip_static always;");
  expect(config).toContain("gunzip on;");
  for (const name of [
    "hero.bin",
    "hero-0123456789abcdef.bin.br",
    "egret.bin",
    "egret.glb",
    "egret-0123456789abcde.bin",
    "egret-0123456789ABCDEF.bin",
    "egret-0123456789abcdef.bin.gz",
    "siming-v1.bin",
    "siming-v2.bin.br",
    "siming-v3.bin.gz",
    "hero-v1.bin",
    "hero-v1.bin.br",
    "campus-site-v2.bin.gz",
    "hero-0123456789abcdef.bin.old",
    "other-0123456789abcdef.bin",
    "hero-01234567.bin",
  ])
    expect(cached(name)).toBe(false);
});
