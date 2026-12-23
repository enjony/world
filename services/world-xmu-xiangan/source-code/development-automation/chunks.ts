import type { GetManualChunk } from "rollup";

// Use ES modules all the way to the browser. The published engine bundle is
// larger than the client limit even compressed. Walk Three's source graph in
// dependency order and never split a cycle containing class initializers.
export function chunks(): GetManualChunk {
  const groups = new Map<string, string>();
  return (id, graph) => {
    if (!groups.size) {
      const engine = new Set(
        [...graph.getModuleIds()]
          .filter(
            (k) => k.includes("/node_modules/three/src/") && graph.getModuleInfo(k)?.isIncluded,
          )
          .sort(),
      );
      const size = new Bun.Transpiler({ loader: "js", minifyWhitespace: true });
      const path: string[] = [];
      const depth = new Map<string, number>();
      let bytes = 0,
        part = 1;
      function visit(key: string): number {
        if (!engine.has(key) || groups.has(key)) return Infinity;
        if (depth.has(key)) return depth.get(key)!;
        const at = path.length;
        path.push(key);
        depth.set(key, at);
        let root = at;
        for (const child of graph.getModuleInfo(key)!.importedIds) {
          root = Math.min(root, visit(child));
        }
        if (root === at) {
          const cluster = path.splice(at);
          const cost = cluster.reduce(
            (sum, name) =>
              sum +
              Buffer.byteLength(size.transformSync(graph.getModuleInfo(name)!.code ?? "")) +
              90,
            0,
          );
          if (bytes && bytes + cost > 91_000) {
            part++;
            bytes = 0;
          }
          bytes += cost;
          for (const name of cluster) groups.set(name, "engine-" + part);
        }
        return root;
      }
      for (const key of engine) visit(key);
    }
    if (/\/(GLTFLoader|BufferGeometryUtils)\.js$/.test(id)) return "gltf";
    if (/\/(elevation\.ts|sites\.json|copernicus\.json)$/.test(id)) return "survey";
    if (/\/(hill|south-axis|terrain|lakeside|grove)\.ts$/.test(id)) return "landscape";
    if (/\/(college|aiqiu|siyuan|natatorium|golf|library|entrance)\.ts$/.test(id))
      return "landmarks";
    if (/\/(extension|lin-jican|stadium|courts)\.ts$/.test(id)) return "districts";
    return groups.get(id);
  };
}
