import * as T from "three";
import { width, height, resolution, xMin, zMin, Surface, type Land } from "./land";
import { wings } from "./survey";
import type { Plant } from "./plantings";

// Keep the survey's integer cell labels for collision. An independent linear
// coverage mask rounds the edges of paths and retains the shoreline. The
// fourth channel is near-ground ambient occlusion, in metres, at tree bases
// and along foundations. Construct this from the same geometry on each tier.
export function borders(land: Land, trees: readonly Plant[]) {
  const w = width >> 1,
    h = height >> 1,
    pixel = resolution * 2;
  const samples = new Uint8Array(w * h * 4);
  // Mark 24 m water patches during the existing terrain pass. The large
  // plane underneath dry land should not itself trigger a reflection.
  const wet = new Uint8Array((w >> 4) * (h >> 4));
  const mask = new Uint32Array(16);
  mask[Surface.Plaza] = mask[Surface.Path] = mask[Surface.Kerb] = 1;
  mask[Surface.Asphalt] = 257;
  mask[Surface.Water] = 65536;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = (j * width + i) * 2;
      const count =
        mask[land.data[k]!]! +
        mask[land.data[k + 1]!]! +
        mask[land.data[k + width]!]! +
        mask[land.data[k + width + 1]!]!;
      const at = (j * w + i) * 4;
      samples[at] = (count & 7) * 63;
      samples[at + 1] = ((count >> 8) & 7) * 63;
      samples[at + 2] = (count >> 16) * 63;
      if (count >= 65536 || land.data[k] === Surface.Swimming)
        wet[(j >> 4) * (w >> 4) + (i >> 4)] = 1;
    }
  }
  function shade(i: number, j: number, strength: number) {
    if (i < 0 || i >= w || j < 0 || j >= h || strength <= 0) return;
    const p = (j * w + i) * 4 + 3;
    samples[p] = Math.max(samples[p]!, Math.min(240, Math.round(strength)));
  }
  for (const wing of wings) {
    const col = (wing.x - xMin) / pixel - 0.5,
      row = (wing.z - zMin) / pixel - 0.5;
    const radius = (Math.hypot(wing.w, wing.d) / 2 + 7) / pixel;
    const c = Math.cos(wing.yaw),
      s = Math.sin(wing.yaw);
    for (let i = Math.ceil(col - radius); i <= col + radius; i++)
      for (let j = Math.ceil(row - radius); j <= row + radius; j++) {
        const dx = (i - col) * pixel,
          dz = (j - row) * pixel;
        const x = Math.max(0, Math.abs(c * dx - s * dz) - wing.w / 2);
        const z = Math.max(0, Math.abs(s * dx + c * dz) - wing.d / 2);
        shade(i, j, 172 / (1 + 0.45 * (x * x + z * z)));
      }
  }
  for (const tree of trees) {
    const col = (tree.x - xMin) / pixel - 0.5,
      row = (tree.z - zMin) / pixel - 0.5;
    const r = Math.min(4.8, tree.radius * 0.68) / pixel + 0.48;
    for (let i = Math.ceil(col - r); i <= col + r; i++)
      for (let j = Math.ceil(row - r); j <= row + r; j++) {
        const rr = ((i - col) ** 2 + (j - row) ** 2) / (r * r);
        shade(i, j, (129 * (1 - rr)) / (1 + rr * 2.7));
      }
  }
  const map = new T.DataTexture(samples, w, h);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const patches: T.Box3[] = [];
  const length = 16 * pixel;
  for (let j = 0; j < h >> 4; j++)
    for (let i = 0; i < w >> 4; i++) {
      if (!wet[j * (w >> 4) + i]) continue;
      const x = xMin + i * length,
        z = zMin + j * length;
      patches.push(
        new T.Box3(
          new T.Vector3(x - 1, -0.32, z - 1),
          new T.Vector3(x + length + 1, 0.1, z + length + 1),
        ),
      );
    }
  return { map, patches };
}

export const athleticGround = `
 // Analytic stadium edges maintain straight white lines at grazing angles.
 vec3 stadium(vec2 p, bool north,float gravel){
   vec2 loc=p-(north?vec2(724.,-219.):vec2(-564.,79.));
   float cap=north?42.:34.;
   float r=length(vec2(max(0.,abs(loc.x)-cap),loc.y));
   float side=north?33.:22.;
   float tolerance=max(.035,fwidth(r));
   float track=interval(r-side,1.22,.046);
   float stagger=trace(loc.x+4.87*floor((r-side)/1.22)-18.,.06)*step(0.,loc.y);
   float stripe=trace(abs(loc.y)-side,.066);
   float halfField=cap+8.;
   float edge=side-3.;
   vec2 a=abs(loc);
   float line=max(trace(a.x-halfField,.098)*step(a.y,edge),trace(a.y-edge,.092)*step(a.x,halfField));
   line=max(line,max(trace(loc.x,.06)*step(a.y,edge),trace(length(loc)-8.7,.087)));
   line=max(line,max(trace(a.x-(halfField-13.),.082)*step(a.y,14.),trace(a.y-14.,.08)*step(halfField-13.,a.x)*step(a.x,halfField)));
   line=max(line,trace(length(vec2(a.x-halfField+10.,loc.y))-.18,.11));
   float turf=texture2D(meadow,p*.19).g;
   vec3 grass=vec3(.105,.287,.074)*(.59+.124*step(0.,sin(.48*loc.x))+.7*turf+.32*gravel);
   vec3 run=vec3(.535,.079,.047)*(.51+.86*gravel+.13*texture2D(asphalt,p*.017).r);
   vec3 paper=vec3(.89,.895,.84)*(.76+.37*gravel);
   grass=mix(grass,paper,line);
   run=mix(run,paper,max(track,stagger));
   vec3 col=mix(grass,run,smoothstep(side-tolerance,side+tolerance,r));
   col=mix(col,vec3(.53,.49,.43)*(.72+.46*gravel),smoothstep(side+8.-tolerance,side+8.+tolerance,r));
   return mix(col,paper,max(stripe,trace(r-side-7.95,.064)));
 }
`;
