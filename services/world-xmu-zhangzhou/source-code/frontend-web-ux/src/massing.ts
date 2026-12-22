import * as T from "three";
import { resources } from "./resources";
import { siteOf } from "./landmark-sites";
import source from "./assets/massing.bin?url&chunks";

export function massingGeometry(buffer: ArrayBuffer) {
  const count = buffer.byteLength / 13;
  if (!count || count % 3) throw Error("Invalid Sculta triangle count");
  const owners = new Uint8Array(buffer, count * 12);
  const seen = new Set<number>();
  for (let i = 0; i < count; i += 3) {
    const wing = owners[i]!;
    if (!siteOf.has(wing) || owners[i + 1] !== wing || owners[i + 2] !== wing)
      throw Error("Invalid wing ID");
    seen.add(wing);
  }
  if (seen.size !== siteOf.size) throw Error("Incomplete campus massing");
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(buffer, 0, count * 3), 3));
  g.setAttribute("wing", new T.BufferAttribute(owners, 1));
  g.computeVertexNormals();
  return g;
}

export function readMassing() {
  return resources.read(source).then(massingGeometry);
}
