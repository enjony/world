import { Pieces, Finish as F, white, tiles, stone, dark, red, trim, glass } from "./kit";
import { gateZ, pool, poolDeck, firstTread, stairHeight, steps, tread, stairWidth } from "./survey";

const limestone = 0xe5e1d8,
  bronze = 0x544238,
  iroko = 0x652c21;
const signs = [-1, 1] as const;
function ridge(b: Pieces, x: number, y: number, z: number, w: number, d: number) {
  b.put("ridge", x, y + 0.16, z, w, 1.6, d, trim);
  b.put("ridge", x, y + 0.38, z, w + 0.12, Math.min(w * 0.065, 1.63), d + 0.25, white);
}
// The triple return of the main ridge and the gaps between upper and lower
// eaves are visible from both the plaza and the lake.
export function swallowRoof(
  b: Pieces,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  open = true,
) {
  const eaves = y + 0.85;
  b.box(x, y + 0.12, z, w - 0.82, 0.24, d - 0.48, dark, F.Timber);
  b.box(x, y + 0.48, z, w, 0.21, d, iroko, F.Timber);
  b.box(x, y + 0.72, z, w + 0.17, 0.19, d + 0.18, stone);
  b.put("roof", x, eaves + h / 2, z, d, h, w, tiles, F.Tile, Math.PI / 2);
  b.box(x, eaves + h, z, w + 0.6, 0.25, 0.46, white);
  for (const s of signs) {
    b.box(x + s * (w * 0.5 - 0.14), eaves + h * 0.44, z, 0.26, h * 0.92, 0.25, white);
    // White bargeboards follow the pitch down to the overhanging corner.
    for (const k of signs) {
      b.box(
        x + (s * w) / 2,
        eaves + 0.49 * h,
        z + k * d * 0.25,
        0.27,
        0.23,
        Math.hypot(d / 2, h),
        white,
        F.Masonry,
        0,
        k * Math.atan2(h, d / 2),
      );
    }
    b.tier(1);
    for (let i = 0, n = Math.max(5, Math.round(w / 1.24)); i < n; i++) {
      const px = x + ((i - (n - 1) / 2) * w) / n;
      b.box(px, y - 0.24, z + s * (d * 0.5 - 0.95), 0.23, 0.86, 0.32, iroko, F.Timber);
      b.box(px, y + 0.22, z + s * (d * 0.5 - 0.5), 0.21, 0.28, 1.31, red, F.Timber);
    }
    b.tier(0);
  }
  if (open) {
    for (const s of signs) {
      const px = x + s * (w * 0.39);
      b.box(px, eaves + h - 0.1, z, w * 0.16, 2.15, 0.69, tiles, F.Tile);
      for (let i = 0; i < 4; i++) {
        b.post(x + s * w * (0.09 + i * 0.062), eaves + h + 0.26, z, 0.16, 1.46, stone);
      }
    }
    ridge(b, x, eaves + h + 1.13, z, w * 1.05, 0.34);
    b.box(x, eaves + h - 0.3, z, 1.34, 2.86, 0.95, white);
  } else ridge(b, x, eaves + h, z, w + 0.8, 0.33);
}

function front(b: Pieces) {
  // The interior backing is recessed behind the window reveals.
  b.box(0, 16.85, -10, 60, 33.7, 16.4, stone);
  b.box(0, 2.19, -9.4, 62.2, 4.38, 18.8, 0x8f918d, F.Stone);
  b.box(0, 18.03, -0.99, 56.8, 29.1, 1.62, glass, F.Glazing);
  b.box(0, 28.6, -11, 48, 11.75, 15, white);
  for (let i = 0; i < 8; i++) {
    const y = 6.1 + i * 3.66;
    b.box(0, y, -0.135, 55, 0.29, 0.2, 0x282e2e, F.Steel);
    if (i !== 7) b.box(0, y + 0.49, -0.03, 56, 0.69, 0.24, trim, F.Masonry);
    for (const s of signs) {
      b.box(s * 15.3, y + 1.15, 0.13, 11, 0.16, 0.28, white, F.Steel);
      b.tier(1);
      for (let k = 0; k < 3; k++)
        b.box(s * 14.35, y + 1.4 + k * 0.35, 0.24, 9.95, 0.11, 0.23, trim, F.Steel);
      b.tier(0);
    }
    b.tier(1);
    for (let j = -21; j <= 21; j++)
      b.box(j * 1.27, y + 1.7, -0.045, 0.072, 3.52, 0.09, 0x817c70, F.Steel);
    b.tier(0);
  }
  for (const s of signs) {
    for (const [pos, width, top, stand] of [
      [6.95, 7.15, 36.1, 2.14],
      [19.06, 5.8, 33.9, 1.48],
      [27.3, 7.4, 27.38, 0.96],
    ] as const) {
      const x = s * pos;
      b.put("slab", x, 3.97, -0.92, width + 0.84, 1.39, stand * 2 + 2.6, 0x92918d, F.Stone);
      b.box(x, 5.72, 0.14, width - 0.82, 2.41, stand * 2 - 0.25, trim);
      b.box(x, 7.05, 0.25, width + 0.52, 0.4, stand * 2 + 0.15, white);
      b.box(x, 7.4, 0.21, width + 0.21, 0.27, stand * 2 + 0.18, trim);
      const depth = stand + 3;
      b.box(x, (top + 7.56) / 2, stand - depth / 2, width, top - 7.56, depth, limestone);
      b.box(x, top + 0.15, -0.02, width + 0.58, 0.35, 2 * stand + 0.5, white);
      for (let i = 0; i < 2; i++) {
        b.box(x + (i - 0.5) * 0.74, top - 1.85, stand + 0.025, 0.48, 1.12, 0.07, dark, F.Glazing);
      }
      if (pos < 10) {
        for (let i = 0; i < 6; i++) {
          const y = 11.31 + 3.65 * i;
          b.box(x, y, stand + 0.05, 3.91, 0.55, 0.12, glass, F.Glazing);
          b.box(x, y - 0.38, stand + 0.06, 4.16, 0.18, 0.3, white);
          b.tier(1);
          for (const dx of [-1.52, 0, 1.52])
            b.box(x + dx, y, stand + 0.14, 0.07, 0.58, 0.15, stone);
          b.tier(0);
        }
        b.box(x, 5.11, stand + 0.1, 3.75, 2.58, 0.3, 0x904831);
        b.tier(2);
        // Quatrefoil grille and granite reveal on each side of the main door.
        b.put("foil", x, 5.4, stand + 0.28, 1.95, 1.66, 0.16, 0xb27854, F.Stone);
        b.put("foil", x, 5.4, stand + 0.37, 1.73, 1.46, 0.064, 0x301f1b, F.Timber);
        b.put("foil", x, 5.4, stand + 0.408, 1.59, 1.35, 0.035, 0x1e2521, F.Glazing);
        for (let n = -3; n <= 3; n++) {
          const height = [1.31, 0.96, 0.71, 0.563][Math.abs(n)]!;
          b.box(x + 0.17 * n, 5.4, stand + 0.438, 0.027, height, 0.032, 0x76684f, F.Steel);
        }
        for (const side of signs) {
          const dx = x + side * 2.86;
          b.box(dx, 5.53, stand + 0.043, 0.68, 2.71, 0.38, white);
          b.box(dx, 6.82, stand + 0.15, 0.91, 0.155, 0.52, trim, F.Stone);
          b.box(dx, 4.52, stand + 0.128, 0.85, 0.33, 0.51, 0x837869, F.Stone);
          b.box(x, 5.37 + side * 0.981, stand + 0.303, 3.99, 0.113, 0.13, 0x613e30, F.Brick);
          b.box(x + side * 1.91, 5.37, stand + 0.304, 0.117, 2.03, 0.137, 0x613e30, F.Brick);
        }
        b.tier(0);
      }
      b.tier(1);
      for (let i = 8.8; i < top - 0.45; i += 1.82) {
        b.box(x, i, stand + 0.012, width - 0.06, 0.033, 0.026, 0xa69f97);
      }
      b.tier(0);
    }
    b.box(s * 23.28, 16.5, -0.21, 0.35, 22.3, 1.3, white);
    b.box(s * 22.46, 16.5, -0.21, 0.24, 22.3, 1.31, white);
    b.box(s * 30.7, 15.2, -9.5, 0.7, 24.2, 17.85, white);
    b.box(s * 25.37, 29.25, -10, 9.18, 0.94, 16.8, stone);
    b.box(s * 25.37, 30.18, -10, 7.62, 1.03, 15.6, dark);
    b.box(s * 19.1, 35.55, -9, 6.97, 3.6, 14.62, red);
    b.box(s * 20.3, 36.3, -9, 7.6, 2.25, 13.6, tiles, F.Tile);
    // Flanking red roofs step down from the central volume.
    swallowRoof(b, s * 25.65, 30.7, -9.8, 8.3, 16.45, 4.6, false);
    swallowRoof(b, s * 19.9, 35.27, -9.8, 7.45, 16, 5.9, false);
    b.box(s * 11, 37.24, -10, 10.45, 1.81, 13, red);
    b.box(s * 10.4, 39.56, -10, 11.58, 1.1, 10.8, tiles, F.Tile);
    b.box(s * 8.47, 38.1, -8.1, 0.51, 4.2, 17.45, red);
  }
  // Central atrium, arch, entrance and horizontal brise soleil.
  b.box(0, 21.73, 0.37, 6.63, 21.74, 0.37, 0x365059, F.Glazing);
  for (let y = 12.5; y <= 31; y += 3.62) {
    b.box(0, y, 0.67, 6.82, 0.17, 0.34, white, F.Steel);
    for (const s of signs)
      b.box(1.58 * s, y + 1.71, 0.57, 0.094, 4.71, 0.14, trim, F.Steel, 0, 0, (s * Math.PI) / 4);
  }
  b.put("lunette", 0, 31.1, 0.56, 7.4, 3.21, 1.24, limestone);
  b.box(0, 34.1, 0.29, 9.66, 3.77, 1.94, glass, F.Glazing);
  for (const s of signs) {
    b.box(s * 2.13, 34.21, 1.39, 0.22, 3.7, 0.32, iroko, F.Timber);
    for (let f = 0; f < 3; f++) b.box(0, 32.63 + f * 1.61, 1.32, 7.31, 0.13, 0.31, iroko, F.Timber);
  }
  b.box(0, 10.03, 0.25, 6.65, 2.56, 1.61, white);
  b.box(0, 7.57, 3.9, 6.55, 0.84, 0.15, 0x4c3f32, F.Timber);
  for (const s of signs) {
    b.box(s * 3.03, 5.29, 1.07, 0.49, 4.16, 0.72, 0x6b665d, F.Stone);
    for (let j = 0; j < 3; j++) {
      const px = s * (0.46 + 0.89 * j);
      b.box(px, 5.02, 0.99, 0.845, 3.22, 0.26, 0x364849, F.Glazing);
      b.box(px, 3.44, 1.145, 0.855, 0.19, 0.08, bronze, F.Steel);
      b.box(px + s * 0.395, 5.03, 1.14, 0.055, 3.25, 0.094, bronze, F.Steel);
      b.post(px - s * 0.29, 4.71, 1.24, 0.053, 1.18, 0xc1a679);
      for (const dy of [-0.52, 0.52])
        b.box(px - s * 0.29, 4.71 + dy, 1.19, 0.057, 0.048, 0.137, 0xc1a679, F.Steel);
    }
  }
  for (let i = -8; i <= 8; i++) b.box(i * 0.393, 6.79, 1.12, 0.06, 0.62, 0.14, bronze, F.Steel);
  b.box(0, 6.57, 1.1, 6.68, 0.1, 0.16, bronze, F.Steel);
  b.put("drum", 0, 10.27, 1.17, 1.63, 0.28, 1.63, bronze, F.Steel, 0, Math.PI / 2);
  b.tier(2);
  for (const s of signs) {
    b.box(s * 1.61, 10.14, 1.078, 0.112, 2.62, 0.214, 0xbdb2a1, F.Stone);
    b.box(0, 10.26 + s * 1.17, 1.111, 3.26, 0.154, 0.19, trim, F.Stone);
    b.box(0, 7.57 + s * 0.406, 3.978, 6.58, 0.031, 0.03, 0xb89354, F.Steel);
    b.box(s * 3.25, 7.57, 3.978, 0.031, 0.817, 0.03, 0xb89354, F.Steel);
    b.box(s * 3.34, 7.18, 2.54, 0.08, 0.119, 2.85, bronze, F.Steel);
  }
  b.put("ring", 0, 10.27, 1.297, 1.51, 0.064, 1.51, 0x98713e, F.Steel, 0, Math.PI / 2);
  for (let i = -3; i <= 3; i++) {
    b.box(i * 0.892, 7.18, 2.42, 0.056, 0.053, 2.595, dark, F.Steel);
    b.put("drum", i * 0.892, 7.154, 3.22, 0.184, 0.045, 0.184, 0xffecc4, F.Lamp);
  }
  b.tier(0);
  b.box(0, 5.2, 0.5, 6.82, 4.1, 0.44, glass, F.Glazing);
  for (let x = -3; x <= 3; x++) b.box(x, 5.23, 0.74, 0.095, 4.2, 0.13, bronze, F.Steel);
  b.put("slab", 0, 7.42, 1.46, 7.23, 0.45, 4.85, stone);
  b.box(0, 36.99, -8, 23.6, 3.45, 17.5, iroko, F.Timber);
  for (let i = -6; i <= 6; i++) b.box(i * 1.82, 36.95, 1.09, 1.63, 2.24, 0.88, dark, F.Glazing);
  swallowRoof(b, 0, 37.5, -9.84, 27.4, 22.66, 6.51, false);
  // The photograph through the entrance trellises shows daylight through
  // the upper ridge. Behind the lower eaves, the tiles turn up sharply.
  b.box(0, 42.52, -10.05, 18.92, 0.41, 12.97, iroko, F.Timber);
  b.put("roof", 0, 45.92, -10.05, 12.74, 6.54, 18.92, 0xbb4325, F.Tile, Math.PI / 2);
  b.box(0, 49.21, -10.05, 19.02, 0.21, 0.63, stone);
  for (const s of signs) {
    b.box(s * 8.44, 49.76, -10.05, 2.09, 2.92, 0.98, tiles, F.Tile, 0, 0, -s * 0.21);
    b.box(s * 9.45, 49.73, -10.05, 0.21, 3.07, 1.12, white, F.Masonry, 0, 0, -s * 0.21);
    b.box(s * 14.16, 41, -9.52, 8.76, 1.71, 1.9, tiles, F.Tile);
    b.box(s * 17.68, 42.47, -9.52, 1.86, 2.34, 1.81, tiles, F.Tile);
    b.put("ridge", s * 17.52, 44.07, -9.55, 4.17, 1.13, 0.52, trim);
    b.put("ridge", s * 25.53, 39.26, -9.6, 4.25, 1.46, 0.47, trim);
    for (let j = 0; j < 7; j++)
      b.post(s * (1.37 + j * 0.92), 50.19, -10.05, 0.17, 2.24, white, F.Masonry);
    for (const k of signs) {
      b.box(s * 9.49, 45.92, -10.05 + k * 3.185, 0.28, 0.22, 9.14, white, F.Masonry, 0, k * 0.8);
    }
  }
  b.box(0, 49.76, -10.05, 1.46, 3.25, 0.96, stone);
  b.put("ridge", 0, 51.52, -10.05, 21.24, 2.18, 0.64, stone);
  b.put("ridge", 0, 51.79, -10.05, 21.45, 2.2, 0.76, white);
  for (let x = -10; x <= 10; x++) {
    b.box(x * 1.17, 37.41, 0.95, 0.153, 1.02, 0.445, iroko, F.Timber);
    b.box(x * 1.17, 37.29, 1.21, 0.23, 0.33, 0.74, red, F.Timber);
  }
}
export function librarySteps(b: Pieces) {
  // The front is a shallow fan. Slabs overlap *inside* the stair volume only.
  for (let i = 0; i < steps; i++) {
    const z = firstTread - i * tread,
      y = ((i + 1) * stairHeight) / steps;
    b.box(
      0,
      y / 2,
      z - tread * 0.5,
      stairWidth(z - tread * 0.5),
      y,
      tread + 0.006,
      i % 2 ? 0xa39b91 : 0xb0a79d,
      F.Stone,
    );
  }
  b.box(0, stairHeight / 2, 7.23, 66, stairHeight, 15.75, 0xb7afa4, F.Stone);
  for (const s of signs) {
    b.box(s * 36, 1.44, 8.31, 5.1, 2.88, 14.2, 0xd0c7af, F.Stone);
    for (let n = 0; n < 4; n++) {
      const x = s * (16 + n * 4.75);
      const z = 18.32;
      b.put("slab", x, 2.04, z, 3.3, 1.7, 6.32, trim, F.Stone);
      b.box(x, 2.98, z, 3.42, 0.19, 6.54, white);
      b.box(x, 3.26, z, 3.21, 0.56, 6.22, 0x516626);
    }
  }
}
export function library(b: Pieces) {
  b.frame();
  front(b);
  librarySteps(b);
  // Glass barrel covering the reading court.
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.079;
    b.box(
      0,
      0.6 + Math.cos(a) * 16,
      -46 + Math.sin(a) * 16,
      37.9,
      0.12,
      1.31,
      0x609397,
      F.Glazing,
      0,
      a,
    );
    b.box(0, 0.68 + Math.cos(a) * 16, -46 + Math.sin(a) * 16, 38, 0.16, 0.11, white, F.Steel, 0, a);
  }
}

export function gate(b: Pieces) {
  b.frame();
  b.stretchHeight(0.91);
  const coral = 0xc49b73;
  for (const s of signs) {
    const center = 11.68 * s;
    b.put("slab", center, 0.21, gateZ, 8.7, 0.42, 9.35, 0x918575, F.Stone);
    for (const a of signs)
      for (const c of signs) {
        const x = center + a * 2.38,
          z = gateZ + c * 2.61;
        b.put("plinth", x, 0.67, z, 2.45, 0.49, 2.45, 0x514c46, F.Stone);
        b.put("drum", x, 0.96, z, 2.27, 0.18, 2.27, 0x7f7462, F.Stone);
        b.put("shaft", x, 6.17, z, 1.55, 10.33, 1.55, coral, F.Stone);
        for (const y of [1.3, 3.67, 6.19, 8.67, 11.1])
          b.put("drum", x, y, z, 1.59, 0.085, 1.59, 0x9b7554, F.Steel);
        b.put("crown", x, 11.51, z, 1.83, 0.81, 1.83, 0xd9b68e, F.Stone);
        b.post(x, 12.9, z, 0.51, 2.52, white);
        for (const k of signs) {
          b.box(x + 1.04 * k, 12.87, z, 0.36, 3.15, 0.33, limestone, F.Steel, 0, 0, -k * 0.822);
          b.box(x, 12.87, z + 1.04 * k, 0.33, 3.15, 0.36, limestone, F.Steel, 0, k * 0.822);
        }
      }
    b.box(center, 2.17, gateZ, 3.45, 3.47, 4.4, 0x746258, F.Stone);
    b.box(center, 2.7, gateZ, 3.62, 1.84, 4.52, glass, F.Glazing);
    for (let n = -2; n <= 2; n++)
      b.box(center + 0.8 * n, 2.68, gateZ + 2.29, 0.067, 1.92, 0.12, white, F.Steel);
    b.box(center, 3.812, gateZ, 5.56, 0.32, 6.1, 0xbe9e76, F.Stone);
    for (const k of signs) {
      b.box(center, 12.4, gateZ + k * 2.63, 6.11, 0.45, 0.34, stone, F.Steel);
      b.box(center + 2.38 * k, 12.4, gateZ, 0.34, 0.45, 6.11, stone, F.Steel);
      b.box(center, 13.79, gateZ + k * 2.63, 10.63, 0.34, 0.28, white, F.Steel);
      b.box(center + 2.38 * k, 13.79, gateZ, 0.28, 0.34, 10.63, white, F.Steel);
      b.box(center + 5.39 * k, 14.15, gateZ, 0.25, 0.29, 10.8, white, F.Steel);
      b.box(center, 14.15, gateZ + k * 5.39, 10.8, 0.29, 0.25, white, F.Steel);
    }
    for (let i = -8; i <= 8; i++) {
      const d = i * 0.629;
      if (Math.abs(i) > 3) {
        b.box(center + d, 14.13, gateZ, 0.123, 0.24, 10.85, white, F.Steel);
        b.box(center, 14.23, gateZ + d, 10.85, 0.13, 0.13, white, F.Steel);
      } else {
        for (const k of signs) {
          b.box(center + d, 14.13, gateZ + k * 3.91, 0.12, 0.24, 3.08, white, F.Steel);
          b.box(center + 3.91 * k, 14.13, gateZ + d, 3.08, 0.24, 0.12, white, F.Steel);
        }
      }
    }
    b.put("ring", center, 13.92, gateZ, 3.64, 0.26, 3.64, 0xb49a62, F.Steel);
    b.put("ridge", center, 15.22, gateZ, 14.2, 2.14, 0.49, white, F.Steel, Math.PI / 4);
    b.put("ridge", center, 15.225, gateZ, 14.2, 2.14, 0.49, white, F.Steel, -Math.PI / 4);
    for (let i = -7; i <= 7; i++) {
      b.box(center + 0.698 * i, 14.58, gateZ + 5.05, 0.043, 0.53, 0.11, 0x998463, F.Steel);
    }
    b.box(center, 14.76, gateZ + 5.05, 10.33, 0.096, 0.15, 0xc8aa74, F.Steel);
    b.box(center, 14.89, gateZ + 5.05, 10.18, 0.16, 0.34, 0xa0a795, F.Steel);
    for (let i = 0; i < 12; i++) {
      const x = s * (16.1 + i * 3.5);
      b.post(x, 1.76, gateZ, 0.71, 3.52, coral, F.Stone);
      b.put("crown", x, 3.51, gateZ, 1.12, 0.53, 1.12, 0xcfb594, F.Stone);
      b.box(x + s * 1.7, 3.89, gateZ, 3.7, 0.21, 1.27, white);
      b.box(x + s * 1.7, 0.43, gateZ, 3.7, 0.86, 0.58, 0x897c72, F.Stone);
      for (let n = 0; n < 7; n++) b.post(x + s * (0.4 + 0.46 * n), 1.43, gateZ, 0.048, 1.7, dark);
    }
  }
  b.stretchHeight(1);
}

export function forecourt(b: Pieces) {
  b.frame();
  for (const s of signs) {
    b.box(pool.x + (s * pool.w) / 2, 0.29, pool.z, 0.76, 0.58, pool.d + 0.75, 0xd2bda8, F.Stone);
    b.box(pool.x, 0.29, pool.z + (s * pool.d) / 2, pool.w, 0.58, 0.76, 0xd2bda8, F.Stone);
    b.box(
      pool.x + s * (pool.w / 2 - 3.1),
      0.31,
      pool.z + 0.2,
      0.28,
      0.54,
      pool.d - 5.4,
      0x766f65,
      F.Stone,
    );
    b.box(
      pool.x,
      0.31,
      pool.z + 0.2 + s * (pool.d / 2 - 2.7),
      pool.w - 6.2,
      0.54,
      0.29,
      0x766f65,
      F.Stone,
    );
    for (let n = 0; n < 10; n++) {
      const x = s * 32.3,
        z = 45 + n * 8.7;
      b.put("slab", x, 0.16, z, 0.96, 0.32, 0.96, 0xa79686, F.Stone);
      b.post(x, 1.61, z, 0.51, 2.64, 0xc7b29c, F.Stone);
      b.post(x, 3.26, z, 0.43, 0.79, 0xffe9ac, F.Lamp);
      b.put("cone", x, 3.81, z, 0.88, 0.41, 0.88, red, F.Paint);
    }
  }
  b.box(poolDeck.x, 0.32, poolDeck.z, poolDeck.w, 0.64, poolDeck.d, stone, F.Stone);
  b.post(poolDeck.x, 10, 71, 0.23, 20, 0xc4c0b5);
  b.post(poolDeck.x, 0.86, 71, 1.34, 0.68, trim, F.Stone);
  for (let n = 0; n < 32; n++) {
    const a = (n * Math.PI) / 16;
    b.post(pool.x + Math.sin(a) * 6, 0.29, pool.z + Math.cos(a) * 6, 0.105, 0.63, bronze);
  }
}
