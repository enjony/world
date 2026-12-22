import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import files from "virtual:changsha-models";
import type { Fixtures, Piece } from "./workshop";
import { resources } from "@libraries/city-runtime/resources";

type Asset = Exclude<keyof typeof files, "streets" | "west" | `blocks_${number}`>;
const cache = new Map<Asset, Promise<T.Group>>();
const loader = new GLTFLoader();
export function asset(name: Asset, background = false) {
  // Promotion goes through read() even for an existing background job.
  const bytes = resources.read(files[name], background);
  let pending = cache.get(name);
  if (!pending) {
    pending = bytes.then((buffer) => loader.parseAsync(buffer, "")).then((gltf) => gltf.scene);
    cache.set(name, pending);
    pending.catch(() => cache.delete(name));
  } else void bytes.catch(() => {});
  return pending;
}
const material = new T.MeshLambertMaterial();
export async function carver() {
  const kit = await asset("pavilion");
  const parts = new Map<string, T.BufferGeometry>();
  kit.traverse((o) => {
    if (o instanceof T.Mesh) parts.set(o.name, o.geometry);
  });
  return function dress(group: T.Group) {
    const fixtures = group.userData.fixtures as Fixtures | undefined;
    if (!fixtures || group.userData.trim) return;
    group.userData.trim = true;
    const m = new T.Object3D();
    const pieces = new Set<Piece>(fixtures.mounts.map((a) => a.part));
    for (const part of pieces) {
      const geometry = parts.get(part);
      if (!geometry) throw Error("Missing piece " + part);
      const mounts = fixtures.mounts.filter((s) => s.part === part);
      const mesh = new T.InstancedMesh(geometry, material, mounts.length);
      mesh.name = "sculta-" + part;
      mounts.forEach(({ p, angle, color, size, flip }, i) => {
        m.position.set(...p);
        m.scale.setScalar(size);
        m.rotation.set(flip ? Math.PI : 0, -angle, 0, "YXZ");
        m.updateMatrix();
        mesh.setMatrixAt(i, m.matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  };
}
