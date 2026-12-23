import { source } from "./profiles";
import { deliver } from "./detail";

// Sculta authoring units are metres. Keep the fins, sloping soffits and
// garden returns as real profile extrusions, not outlines on the glass.
function campus(second: boolean) {
  const s = source();
  const rust = second ? 0xbe4d38 : 0xab4234;
  const u = second ? 18.5 : -21.4,
    v = second ? 22.72 : 25.5;
  const y = second ? 17.24 : 26.85,
    w = second ? 19.6 : 20.65,
    h = second ? 10.25 : 9.55;
  const rail = 1.01;
  const a = u - w / 2,
    b = u + w / 2;
  // The lower rail meets a single continuous three-sided return.
  s.elevation(
    "picture",
    [
      [a, y],
      [a, y + h],
      [b, y + h],
      [b, y],
      [b - rail, y],
      [b - rail, y + h - rail],
      [a + rail, y + h - rail],
      [a + rail, y],
    ],
    v - 0.7,
    v + 1.24,
    rust,
  );
  s.elevation(
    "sill",
    [
      [a + rail, y],
      [b - rail, y],
      [b - rail, y + rail],
      [a + rail, y + rail],
    ],
    v - 0.7,
    v + 1.24,
    rust,
  );
  const q = second ? -22 : -11.5;
  const z = second ? 20.6 : 23.2;
  for (const side of [-1, 1]) {
    const x = q + side * 3.21;
    s.elevation(
      "return" + (side < 0 ? "L" : "R"),
      [
        [-z + 0.35, 4.35],
        [-z - 8.75, 4.25],
        [-z - 8.75, 4.51],
        [-z + 0.35, 4.99],
      ],
      x - 0.12,
      x + 0.12,
      0x9ba4a5,
      true,
    );
  }
  if (second) {
    // Two inclined sides of the raised garden over the transparent pavilion.
    const profile = [
      [4, 0],
      [12.7, 6.26],
      [36.2, 6.26],
      [44.1, 0],
      [43, 0],
      [35.9, 5.56],
      [13, 5.56],
      [5.2, 0],
    ];
    s.elevation("landscape", profile, 21.2, 32.1, rust);
    s.elevation(
      "westGarden",
      [
        [-51.5, 6.26],
        [-39.8, 6.26],
        [-30, 0],
        [-31.17, 0],
        [-40.03, 5.56],
        [-51.5, 5.56],
      ],
      21.2,
      32.1,
      rust,
    );
    for (const [i, x] of [4.6, 37.2].entries()) {
      const e = i ? -1 : 1;
      s.elevation(
        "rim" + i,
        [
          [x, 0],
          [x + e * 8, 5.68],
          [x + e * 8, 5.34],
          [x + e * 0.52, 0],
        ],
        32.1,
        32.45,
        0x833528,
      );
    }
  } else {
    s.elevation(
      "fold",
      [
        [-52, 0],
        [-40, 5.65],
        [-21, 5.65],
        [-21, 5.09],
        [-39.8, 5.09],
        [-50.6, 0],
      ],
      18.8,
      26.75,
      rust,
    );
    s.elevation(
      "wing",
      [
        [0, 5.65],
        [49.5, 5.65],
        [60, 0],
        [58.8, 0],
        [49.3, 5.09],
        [0, 5.09],
      ],
      16.8,
      26.75,
      rust,
    );
  }
  return s.finish();
}

function garden() {
  const s = source();
  for (let i = 0; i < 4; i++) {
    const x = 14.6 + 6 * i;
    const section = (u: number, w: number, d: number) => [
      [u - w, 40 - d],
      [u + w, 40 - d],
      [u + w, 40 + d],
      [u - w, 40 + d],
    ];
    s.loft(
      "pier" + i,
      [
        [0, section(x, 0.68, 1.12)],
        [8.4, section(x + (i % 2 ? 1.55 : -1.55), 1.68, 1.53)],
      ],
      0x777a78,
    );
  }
  // Ochre service cores, roof screens and their recessed upper caps.
  for (const [i, [x, z, w, d, h]] of (
    [
      [13, 24.4, 4.15, 3.15, 37.8],
      [-26, -6, 7.4, 4.15, 36.5],
      [23, -14, 4.2, 7.1, 35.9],
    ] as const
  ).entries()) {
    const ring = [
      [x - w, z - d],
      [x + w, z - d],
      [x + w, z + d],
      [x - w, z + d],
    ];
    s.floor("core" + i, ring, 0, h, 0xda8836);
    s.floor("cap" + i, ring, h, h + 0.22, 0xf2d092);
  }
  return s.finish();
}
export const commuteRecipes = {
  "ms-25": () => campus(false),
  "ms-26": () => campus(true),
  zhongmeng: garden,
};
if (import.meta.main) {
  const out = Bun.argv[2];
  if (!out) throw Error("commute.ts LOCAL_OUTPUT");
  for (const [name, build] of Object.entries(commuteRecipes))
    console.log(await deliver(name, build(), out));
}
