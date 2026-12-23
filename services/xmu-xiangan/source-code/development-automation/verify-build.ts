import { startBackend } from "../backend-service";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import assert from "node:assert/strict";
const server = startBackend(undefined, 0);
try {
  const get = async (path: string) => {
    const r = await fetch(new URL(path, server.url));
    assert.equal(r.status, 200);
    return r;
  };
  const page = await (await get("/campus?mode=sandbox")).text();
  assert.match(page, /厦门大学翔安校区/);
  assert.match(page, /src="\/campus\.js"/);
  for (const path of ["/", "/index.html", "/campus.html"])
    assert.equal(await (await get(path)).text(), page, path);
  for (const path of ["/missing.js", "/missing.glb", "/api/missing"])
    assert.equal((await fetch(new URL(path, server.url))).status, 404, path);
  assert.match((await get("/campus.js")).headers.get("content-type") ?? "", /javascript/);
  const { scene } = await new GLTFLoader().parseAsync(
    await (await get("/campus.glb")).arrayBuffer(),
    "",
  );
  for (const id of ["XA01", "XA02", "XA03", "XA04", "XA05", "XA07", "XA09", "XA13", "XA14"])
    assert(
      scene.children.some((o) => o.name.startsWith(id)),
      id,
    );
} finally {
  await server.stop(true);
}
