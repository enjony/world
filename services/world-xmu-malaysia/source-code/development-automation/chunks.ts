import type { GetManualChunk } from "rollup";

// Use ES modules all the way to the browser. The published engine bundle is
// larger than the client limit even compressed. Walk Three's source graph in
// dependency order and never split a cycle containing class initializers.
export function chunks(): GetManualChunk {
  const groups = new Map<string, string>();
  return (id, graph) => {
    if (!groups.size) {
      // Only the bicycle needs bendable tubes and machined rings. Leave
      // these to Rollup so they travel with the dynamically loaded model.
      const cycleParts =
        /\/(?:extras\/(?:curves\/[^/]+|core\/(?:Curve|Interpolations))|geometries\/(?:Tube|Torus|Cylinder)Geometry)\.js$/;
      const engine = new Set(
        [...graph.getModuleIds()]
          .filter(
            (k) =>
              k.includes("/node_modules/three/src/") &&
              !cycleParts.test(k) &&
              // Only the memorial needs the polygon triangulator.
              !/\/extras\/(ShapeUtils|Earcut|lib\/earcut)\.js$/.test(k) &&
              graph.getModuleInfo(k)?.isIncluded,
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
    // The link directory is part of the survey. Keep the ten actual meshes
    // and the drawing library out of this startup chunk.
    if (id.endsWith("/data/sepang/directory.json")) return "survey";
    // The pitch and hill evaluate poses at module load. Keep the complete
    // terrain dependency chain together even when a new lazy route shares it.
    if (
      /\/frontend-web-ux\/src\/(survey|athletics|grandstand|landform|sepang-grade|hill|districts|perimeter|forecourt)\.ts$/.test(
        id,
      )
    )
      return "survey";
    // Residences reuse the teaching halls' roof band. Keep that dependency
    // within the same module, then assemble the independent outdoor sites.
    if (
      /\/frontend-web-ux\/src\/(kit|academic|entry|gatehouses|lamps|residences|residence-fronts)\.ts$/.test(
        id,
      )
    )
      return "architecture";
    if (/\/frontend-web-ux\/src\/(west|sports|street|waterfront)\.ts$/.test(id))
      return "facilities";
    if (/\/frontend-web-ux\/src\/(paving|academic-walks|road-markings)\.ts$/.test(id))
      return "paving";
    if (
      /\/frontend-web-ux\/src\/(trees|botany|planting|beds|ground|light|cladding|lake)\.ts$/.test(
        id,
      )
    )
      return "landscape";
    // Every ground view uses the glazed façades, shelter and lake reflections.
    // Reuse this chunk for diagnostic layers and the foyer's planar projection.
    if (
      /\/frontend-web-ux\/src\/(planar|reflections|lake-reflection|glazing|walk-facades|plaza|evening|shelter)\.ts$/.test(
        id,
      )
    )
      return "reflections";
    return groups.get(id);
  };
}
