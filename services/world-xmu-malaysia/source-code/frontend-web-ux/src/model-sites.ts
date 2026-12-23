import * as T from "three";
import type { SurveyObserver } from "./kit";

// The architecture is batched by mesh and level of detail, not by building.
// Keep just the ownership changes during construction. The first map visit
// expands them into one byte per instance (or per vertex on unindexed faces).
export function modelSites(observe?: SurveyObserver) {
  const codes = [""];
  const batches = new Map<string, { n: number; ends: number[]; sites: number[] }>();
  const record: SurveyObserver = (name, code) => {
    observe?.(name, code);
    let span = batches.get(name);
    if (!span) {
      span = { n: 0, ends: [], sites: [] };
      batches.set(name, span);
    }
    let id = codes.indexOf(code);
    if (id < 0) id = codes.push(code) - 1;
    if (span.sites.at(-1) !== id) {
      span.sites.push(id);
      span.ends.push(span.n);
    }
    span.ends[span.ends.length - 1] = ++span.n;
  };
  function attach(root: T.Group) {
    if (!batches.size) return;
    for (const mesh of root.children) {
      if (!(mesh instanceof T.Mesh)) continue;
      const batch = batches.get(mesh.name);
      const instanced = mesh instanceof T.InstancedMesh;
      const n = instanced ? mesh.count : mesh.geometry.getAttribute("position").count;
      const stride = instanced ? 1 : 3;
      if (!batch || batch.n * stride !== n || codes.length > 256)
        throw Error("Invalid building index for " + mesh.name);
      const ids = new Uint8Array(n);
      let start = 0;
      for (const [i, end] of batch.ends.entries()) {
        ids.fill(batch.sites[i]!, start, end * stride);
        start = end * stride;
      }
      const Attribute = instanced ? T.InstancedBufferAttribute : T.BufferAttribute;
      mesh.geometry.setAttribute("siteIndex", new Attribute(ids, 1));
    }
    batches.clear();
  }
  function markCasting(group: T.Group) {
    group.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh) || mesh.geometry.hasAttribute("siteIndex")) return;
      const ids = new Uint8Array(mesh.geometry.getAttribute("position").count);
      ids.fill(codes.indexOf("statue"));
      mesh.geometry.setAttribute("siteIndex", new T.BufferAttribute(ids, 1));
    });
  }
  return { record, attach, markCasting, codes };
}
