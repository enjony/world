import { expect, test } from "bun:test";
import * as T from "three";
import { decodeLandmark, expandLandmark } from "../src/landmark-format";
import { landmarkMesh } from "../src/landmark-mesh";
import { aerialSite, groundSite, sites, siteOf } from "../src/landmark-sites";
import { hideOwners } from "../src/instance-filter";
import { massingGeometry } from "../src/massing";
import { parts, viewpoints } from "../src/campus/catalog";
import { CampusCamera } from "../src/campus/camera";
import { Land, decode } from "../src/land";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { places } from "../src/places";
import { Journey } from "../src/journey";
import { FollowCamera } from "../src/perspective";
import { local, distance } from "../src/survey";
import refs from "../../blender/references.json";

const read = (file: string) =>
  Bun.file(new URL("../src/assets/" + file, import.meta.url)).arrayBuffer();

test("all packed landmarks preserve triangle ownership, metre scale, triangle indices and face attributes", async () => {
  const material = new T.MeshBasicMaterial();
  expect(new Set(Object.keys(refs))).toEqual(new Set(sites.map((s) => s.id)));
  expect(new Set(Object.values(refs).map((v) => v.sha256)).size).toBe(sites.length);
  for (const [number, site] of sites.entries()) {
    expect(refs[site.id as keyof typeof refs].index).toBe(number + 1);
    const source = await read("landmark-" + site.id + ".bin");
    const data = await expandLandmark(source);
    const m = landmarkMesh(data, material);
    m.updateMatrixWorld();
    const g = m.geometry;
    const attribute = g.getAttribute("position"),
      normal = g.getAttribute("normal"),
      wing = g.getAttribute("wing");
    const owners = new Set<number>(),
      seen = new Set<number>();
    const bounds = new Map<number, T.Box3>();
    const point = new T.Vector3();
    let badNormals = 0,
      badIndex = 0,
      badOwner = 0,
      badSurface = 0;
    for (let i = 0; i < attribute.count; i++) {
      const owner = wing.getX(i);
      owners.add(owner);
      const b = bounds.get(owner) ?? new T.Box3();
      bounds.set(owner, b);
      b.expandByPoint(point.fromBufferAttribute(attribute, i).applyMatrix4(m.matrixWorld));
      if (Math.abs(point.fromBufferAttribute(normal, i).length() - 1) > 0.009) badNormals++;
      if (data.normals[i * 4 + 3]! < 0 || data.normals[i * 4 + 3]! > 3) badSurface++;
    }
    for (let i = 0; i < data.index.length; i += 3) {
      const a = data.index[i]!,
        b = data.index[i + 1]!,
        c = data.index[i + 2]!;
      if (
        a >= attribute.count ||
        b >= attribute.count ||
        c >= attribute.count ||
        a === b ||
        b === c ||
        c === a
      )
        badIndex++;
      const id = wing.getX(a);
      seen.add(id);
      if (wing.getX(b) !== id || wing.getX(c) !== id) badOwner++;
    }
    expect([badNormals, badIndex, badOwner, badSurface], site.id).toEqual([0, 0, 0, 0]);
    expect(owners).toEqual(new Set(site.owners));
    expect(seen).toEqual(owners);
    expect((data.step * Math.sqrt(3)) / 2).toBeLessThan(0.002);
    expect(data.index.length % 3).toBe(0);
    for (const owner of owners) {
      const p = parts[owner - 1]!.wing!;
      const b = bounds.get(owner)!;
      expect(Math.abs(b.min.y), p.id).toBeLessThan(0.01);
      expect(b.max.y, p.id).toBeGreaterThan(p.h * 0.9);
      expect(b.containsPoint(new T.Vector3(p.x, p.h * 0.5, p.z)), p.id).toBeTrue();
    }
    g.dispose();
  }
  material.dispose();
}, 30000);

test("Sculta massing uses the same forty IDs as the fine models and rejects malformed buffers", async () => {
  const bytes = await read("massing.bin");
  const g = massingGeometry(bytes);
  expect(new Set(g.getAttribute("wing").array)).toEqual(new Set(siteOf.keys()));
  const ray = new T.Raycaster(new T.Vector3(0, 100, -8), new T.Vector3(0, -1, 0));
  const m = new T.Mesh(g, new T.MeshBasicMaterial());
  const hit = ray.intersectObject(m)[0]!;
  expect(g.getAttribute("wing").getX(hit.face!.a)).toBe(1);
  ray.ray.origin.z = -31;
  expect(ray.intersectObject(m)).toHaveLength(0);
  expect(() => massingGeometry(bytes.slice(1))).toThrow();
  expect(() => massingGeometry(new ArrayBuffer(39))).toThrow();
  await expect(decodeLandmark(new ArrayBuffer(4))).rejects.toThrow();
  await expect(decodeLandmark(new ArrayBuffer(128))).rejects.toThrow();
  m.geometry.dispose();
  m.material.dispose();
});

test("swapping a district never changes the correspondence of transforms, tints and panel offsets", () => {
  for (const survey of [false, true]) {
    const owners = [1, 4, 5, 2, 1, 8, 4, 3, 9, 2, 3, 5],
      count = owners.length;
    const geometry = new T.BoxGeometry(),
      mat = new T.MeshBasicMaterial();
    const m = new T.InstancedMesh(geometry, mat, count);
    const key = survey ? "wing" : "surfaceInfo";
    geometry.setAttribute(
      key,
      new T.InstancedBufferAttribute(
        Float32Array.from(owners.flatMap((x) => (survey ? [x] : [x * 16 + 3, 1, 2, 3]))),
        survey ? 1 : 4,
      ),
    );
    geometry.setAttribute(
      "firstPanel",
      new T.InstancedBufferAttribute(Float32Array.from(owners.map((_, i) => i + 10)), 1),
    );
    owners.forEach((id, i) => {
      m.setMatrixAt(i, new T.Matrix4().makeTranslation(i, id, i * 3));
      m.setColorAt(i, new T.Color(i, 2, id));
    });
    for (const hidden of [
      new Set([1, 5]),
      new Set([2, 4, 8]),
      new Set(owners),
      new Set([3, 2, 9]),
      new Set<number>(),
    ]) {
      hideOwners([m], hidden);
      const out = [];
      for (let i = 0; i < m.count; i++) {
        const a = new T.Matrix4(),
          c = new T.Color();
        m.getMatrixAt(i, a);
        m.getColorAt(i, c);
        const source = a.elements[12]!,
          id = owners[source]!;
        expect([
          a.elements[13],
          c.r,
          c.b,
          geometry.getAttribute("firstPanel").getX(i),
          geometry.getAttribute(key).getX(i),
        ]).toEqual([id, source, id, source + 10, survey ? id : id * 16 + 3]);
        out.push(source);
      }
      expect(out.sort((a, b) => a - b)).toEqual(
        owners.flatMap((id, i) => (hidden.has(id) ? [] : [i])),
      );
    }
    m.dispose();
    geometry.dispose();
    mat.dispose();
  }
});

test("every featured view frames the whole courtyard on desktop and phone and leads to the same building on foot", async () => {
  const land = new Land(decode(await read("land.bin"))),
    nav = new Navigation(land, plantings(land));
  for (const site of sites) {
    const entry = parts.find((p) => p.wing === site.main)!;
    const views = viewpoints(entry, nav);
    expect(views.length, site.id).toBeGreaterThan(0);
    const panorama = views[0]!;
    expect(panorama.aim, site.id).toBeDefined();
    const walk = new Journey(nav);
    expect(walk.moveTo(panorama)).toBeTrue();
    const eye = new FollowCamera().view(walk, 0);
    expect(distance(eye, walk.eye), site.id).toBeGreaterThan(4);
    // A support surface behind the player (e.g. the flag platform)
    // can cut off the feet even if the camera itself fits above it.
    for (let n = 1; n < 20; n++) {
      const t = n / 20;
      const x = walk.eye.x + (eye.x - walk.eye.x) * t,
        z = walk.eye.z + (eye.z - walk.eye.z) * t;
      expect(land.elevation(x, z), site.id).toBeLessThan(
        walk.feet + (eye.y - walk.feet) * t + 0.03,
      );
    }
    expect(groundSite(eye)?.id, site.id).toBe(site.id);
    if (site.id === "biochem") {
      // Both lenses should include the base of the entrance and the tower crown.
      for (const lens of [walk.eye, eye]) {
        const range = distance(lens, panorama.aim!);
        const half = (lens.fov * Math.PI) / 360;
        for (const y of [0, site.main.h + 1.5])
          expect(Math.abs(Math.atan2(y - lens.y, range) - lens.pitch)).toBeLessThan(half);
      }
    }
    for (const shot of views) {
      expect(groundSite({ ...shot, y: 1.68 })?.id, site.id).toBe(site.id);
      for (const [w, h, l, t, r, b] of [
        [1440, 900, 326, 153, 1370, 846],
        [390, 844, 42, 174, 338, 525],
        [844, 390, 276, 102, 784, 331],
      ] as const) {
        const camera = new CampusCamera();
        camera.resize(w, h, { left: l, top: t, right: r, bottom: b });
        camera.focusSite(site, shot.yaw + 0.32, 0.63);
        expect(aerialSite(camera.frame, entry.owner, w)?.id, site.id).toBe(site.id);
        for (const p of site.parts)
          for (const x of [-0.5, 0.5])
            for (const z of [-0.5, 0.5])
              for (const y of [0, p.h + p.rise]) {
                const pt = camera.project(local(p, p.w * x, p.d * z), y);
                expect(
                  pt.x >= l && pt.x <= r && pt.y >= t && pt.y <= b,
                  site.id + " " + w,
                ).toBeTrue();
              }
      }
    }
  }
  for (const [place, id] of [
    ["science", "technology"],
    ["library", "library"],
    ["lake", "music"],
    ["arts", "humanities"],
    ["gate", undefined],
  ] as const) {
    expect(groundSite({ ...places.find((p) => p.id === place)!, y: 1.68 })?.id).toBe(id);
  }
  expect(aerialSite({ x: 0, z: -8, scale: 0.2 }, 0, 1440)).toBeUndefined();
});
