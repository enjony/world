import * as T from "three";

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Render clumps at different heights into an impostor atlas. Encode the
// projected leaf normals in RG and canopy exposure in B. Only the illumination
// is evaluated each frame, so the leeward side changes as the viewer orbits.
export function* crowns() {
  const cells = 3,
    side = 160,
    width = side * cells;
  const rgba = new Uint8Array(width * width * 4);
  const depth = new Float32Array(width * width).fill(-1);
  const rng = randomSequence(61921);
  for (let n = 0; n < cells * cells; n++) {
    const cx = side * ((n % cells) + 0.5),
      cy = side * (Math.floor(n / cells) + 0.5);
    const count = 7 + (n % 5);
    const lean = rng() * 6.28;
    for (let k = 0; k <= count; k++) {
      yield;
      const a = k * 2.39996 + lean;
      const length = k === 0 ? 0 : 22 + 22 * rng();
      const u = Math.sin(a) * length,
        v = Math.cos(a) * length;
      const w = 19 + rng() * 10;
      const h = 42 - 0.53 * length + 18 * rng();
      const strength = 0.68 + rng() * 0.46;
      for (let j = 0; j < 72; j++) {
        const phi = 6.283 * rng();
        const t = Math.sqrt(rng());
        const sx = Math.cos(phi) * t,
          sy = Math.sin(phi) * t;
        const lobe = 1 + 0.19 * Math.cos(5 * phi + lean);
        const x = u + w * sx * lobe,
          y = v + w * sy * lobe;
        const rise = Math.sqrt(1 - t * t);
        const z = h + w * 0.72 * rise + rng() * 7;
        const r = 2.4 + rng() * 5.7;
        const shade = (0.33 + z * 0.009) * strength * (0.54 + rng() * 0.54);
        const a0 = Math.floor(x - r),
          a1 = Math.ceil(x + r);
        const b0 = Math.floor(y - r),
          b1 = Math.ceil(y + r);
        for (let dy = b0; dy <= b1; dy++)
          for (let dx = a0; dx <= a1; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) >= side / 2 - 2) continue;
            const fx = (dx - x) / r,
              fy = (dy - y) / r;
            const d = 1 - fx * fx - fy * fy;
            if (d < 0 || (d < 0.45 && rng() * 0.48 > d)) continue;
            const i = cx + dx + (cy + dy) * width;
            const height = z + Math.sqrt(d) * r + rng() * 2;
            if (depth[i]! > height) continue;
            depth[i] = height;
            const noise = () => rng() * 0.32 - 0.16;
            const pack = (normal: number) => Math.min(255, Math.max(0, 128 + 127 * normal));
            rgba[4 * i] = pack(0.58 * fx + 0.44 * sx + 0.005 * x + noise());
            rgba[4 * i + 1] = pack(0.58 * fy + 0.44 * sy + 0.005 * y + noise());
            rgba[4 * i + 2] = Math.min(255, 220 * shade * (0.58 + 0.74 * rng()) * (0.7 + 0.3 * d));
            rgba[4 * i + 3] = 255;
          }
      }
    }
  }
  const t = new T.DataTexture(rgba, width, width);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
