import { expect, test } from "bun:test";
import { join } from "node:path";
import { buildPlan, root } from "../inventory";

test("Malaysia serves the walk and map statically and forwards only its API", async () => {
  const [service] = buildPlan("world-xmu-malaysia");
  expect(service).toMatchObject({
    mode: "api",
    hostname: "world-xmu-malaysia.leikunx.com",
    originVariable: "WORLD_XMU_MALAYSIA_ORIGIN",
    staticRoot: "/srv/world/services/world-xmu-malaysia/dist/client",
    port: 3026,
    unit: "world-xmu-malaysia.service",
    health: "/api/health",
    data: "/var/lib/world-xmu-malaysia",
  });
  const routing = join(root, "nginx-routing");
  const site = await Bun.file(join(routing, "nginx/sites-enabled", service.hostname)).text();
  expect(site).toContain("root " + service.staticRoot + ";");
  expect(site).toContain("location = / { try_files /index.html =404; }");
  expect(site).toContain("location = /index.html { return 308 /$is_args$args; }");
  expect(site).toContain("location = /sky-view { try_files $malaysia_sky_page =404; }");
  expect(site).toContain("map $arg_mode $malaysia_sky_page {");
  expect(site).toContain("default /whitebox.html;");
  expect(site).toContain("~^sandbox$ /sandbox.html;");
  for (const path of ["/campus", "/campus.html", "/sky-view/"]) {
    expect(site).toContain("location = " + path + " { return 308 /sky-view$is_args$args; }");
  }
  expect(site).toContain("default_type model/gltf-binary;");
  expect(site).toContain("default_type application/octet-stream;");
  expect(site).toContain("add_header Content-Encoding $malaysia_encoding;");
  expect(site).toContain("add_header Cache-Control $malaysia_cache;");
  expect(site).toContain("add_header Vary $malaysia_vary;");
  expect(site).toContain("location ^~ /api/");
  expect(site.match(/proxy_pass /g)).toHaveLength(1);
  expect(site).toContain("location / { return 404; }");

  const unit = await Bun.file(join(routing, "systemd", service.unit)).text();
  expect(unit).toContain("Environment=WORLD_XMU_MALAYSIA_DATA_DIRECTORY=" + service.data);
  expect(unit).toContain("source-code/backend-service/index.ts --api-only");
});
