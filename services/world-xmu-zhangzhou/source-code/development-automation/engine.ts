import type { GetManualChunk } from "rollup";

// Packing the Three.js source tree by directory creates cross-file cycles.
// Class declarations such as "extends Object3D" then run too early. Traverse
// the static graph once, keeping strongly connected components together and
// putting each dependency before its consumers. Dynamic routes stay separate.
export function engineChunks(): GetManualChunk {
  const assigned = new Map<string, string>();
  let initialized = false;
  return (id, { getModuleInfo, getModuleIds }) => {
    if (!initialized) {
      initialized = true;
      const ids = [...getModuleIds()]
        .filter((key) => key.includes("/node_modules/three/src/") && getModuleInfo(key)?.isIncluded)
        .sort();
      const vendor = new Set(ids);
      const index = new Map<string, number>(),
        low = new Map<string, number>();
      const stack: string[] = [];
      const active = new Set<string>();
      const parts: string[][] = [];
      function visit(key: string) {
        const rank = index.size;
        index.set(key, rank);
        low.set(key, rank);
        stack.push(key);
        active.add(key);
        for (const dep of getModuleInfo(key)!.importedIds) {
          if (!vendor.has(dep)) continue;
          if (!index.has(dep)) {
            visit(dep);
            low.set(key, Math.min(low.get(key)!, low.get(dep)!));
          } else if (active.has(dep)) low.set(key, Math.min(low.get(key)!, index.get(dep)!));
        }
        if (low.get(key) !== rank) return;
        const group: string[] = [];
        let next;
        do {
          next = stack.pop()!;
          active.delete(next);
          group.push(next);
        } while (next !== key);
        parts.push(group);
      }
      for (const key of ids) if (!index.has(key)) visit(key);
      const estimate = new Bun.Transpiler({ loader: "js", minifyWhitespace: true });
      let weight = 0,
        n = 1;
      for (const group of parts) {
        const cost = group.reduce(
          (sum, key) =>
            sum + Buffer.byteLength(estimate.transformSync(getModuleInfo(key)?.code ?? "")) + 65,
          0,
        );
        if (weight > 0 && weight + cost > 81500) {
          weight = 0;
          n++;
        }
        for (const key of group) assigned.set(key, "three-" + n);
        weight += cost;
      }
    }
    if (id.endsWith("/GLTFLoader.js") || id.endsWith("/BufferGeometryUtils.js"))
      return "geometry-reader";
    if (
      id.match(
        /frontend-web-ux\/src\/(library|architecture|beds|colleges|music|landmarks|gym|reading-room|north-hall|threshold|residences|kit|survey|districts|resources|runs|finishes)\.ts$/,
      )
    )
      return "campus";
    if (
      /frontend-web-ux\/src\/(crossings|site-plan|land|navigation|places|journey|plantings|sports-sites|lake-trail|perspective)\.ts$/.test(
        id,
      )
    )
      return "navigation";
    return assigned.get(id);
  };
}
