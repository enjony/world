import type * as T from "three";
import type { Light } from "./daylight";
import type { Site } from "./landmark-sites";
import { resources } from "./resources";
import { aerialMaterial, walkingMaterial, landmarkMesh, type Decoded } from "./landmark-mesh";

// Resources retains the fetched chunks. Never detach a cached single-part
// buffer. The short-lived worker owns its decoder and transfers back only
// the final GPU streams, releasing its WASM heap when the job is done.
function decode(bytes: ArrayBuffer) {
  return new Promise<Decoded>((resolve, reject) => {
    const worker = new Worker(new URL("./landmark-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Decoded | { error: string }>) => {
      worker.terminate();
      if ("error" in data) reject(Error(data.error));
      else resolve(data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(Error(event.message));
    };
    worker.postMessage(bytes);
  });
}

export class LandmarkStream {
  private models = new Map<Site, T.Mesh>();
  private aerial = aerialMaterial();
  private walk: T.Material;
  private loading?: Site;
  private wanted?: Site;
  private notify?: () => void;
  private current?: T.Mesh;
  private failed = new Map<Site, number>();
  constructor(
    light: Light,
    private small: boolean,
  ) {
    this.walk = walkingMaterial(light);
  }
  private async fetch(site: Site) {
    this.loading = site;
    try {
      const { sources } = await import("./landmark-assets");
      if (site !== this.wanted) return;
      const source = sources[site.id]!;
      const bytes = await resources.read(source);
      if (site !== this.wanted) return;
      const data = await decode(bytes);
      if (site !== this.wanted) return;
      const mesh = landmarkMesh(data, this.walk);
      mesh.name = "landmark-" + site.id;
      this.models.set(site, mesh);
      this.notify?.();
    } catch (error) {
      this.failed.set(site, performance.now() + 15000);
      console.warn("保留基础建筑", site.name, error);
    } finally {
      this.loading = undefined;
      this.start();
    }
  }
  private start() {
    const site = this.wanted;
    if (
      !site ||
      this.loading ||
      this.models.has(site) ||
      document.hidden ||
      (this.failed.get(site) ?? 0) > performance.now()
    )
      return;
    void this.fetch(site);
  }
  show(scene: T.Scene, site: Site | undefined, wake: () => void, selected?: number) {
    this.wanted = site;
    this.notify = wake;
    this.start();
    const mesh = site && this.models.get(site);
    if (this.current && this.current !== mesh) this.current.removeFromParent();
    this.current = mesh;
    if (mesh && site) {
      this.aerial.selected.value = selected ?? 0;
      mesh.material = selected === undefined ? this.walk : this.aerial.material;
      if (mesh.parent !== scene) scene.add(mesh);
      if (this.models.size > 1 && [...this.models.keys()].at(-1) !== site) {
        this.models.delete(site);
        this.models.set(site, mesh);
      }
    }
    // One detailed building is drawn at once. Retain a short LRU for
    // instant returns, without keeping a campus worth of geometry on GPU.
    while (this.models.size > (this.small ? 1 : 2)) {
      const oldest = this.models.keys().next().value!;
      this.models.get(oldest)!.geometry.dispose();
      this.models.delete(oldest);
    }
    return mesh;
  }
}
