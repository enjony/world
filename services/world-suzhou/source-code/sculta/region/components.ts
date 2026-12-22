/** Reusable details are authored after comparing the guided plates with
 * real elevations. Their local frames are assembled at native world scale. */
import { low, high, section } from "../../frontend-web-ux/src/region/bay-curves";
import { fold } from "../../frontend-web-ux/src/region/east-ifs";
import { source, xyz } from "./profiles";
import { deliver } from "./detail";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";

// The brick corbels are deeper under the central reveal. The ends of the
// bearing step in twice, with a short return perpendicular to the facade.
function tigerSource() {
  const s = source();
  s.elevation(
    "lintel",
    [
      [-0.49, 0.66],
      [-0.49, 0.56],
      [-0.32, 0.56],
      [-0.32, 0.46],
      [-0.19, 0.46],
      [-0.19, 0.36],
      [0.19, 0.36],
      [0.19, 0.46],
      [0.32, 0.46],
      [0.32, 0.56],
      [0.49, 0.56],
      [0.49, 0.66],
    ],
    0.21,
    0.54,
    0xb39a7e,
  );
  s.elevation(
    "corbel",
    [
      [0.08, 0.11],
      [-0.22, 0.11],
      [-0.24, 0.2],
      [-0.36, 0.2],
      [-0.46, 0.38],
      [-0.46, 0.45],
      [0.08, 0.45],
    ],
    -0.114,
    0.114,
    0x927455,
    true,
  );
  s.elevation(
    "capital",
    [
      [-0.56, 0.65],
      [0.56, 0.65],
      [0.56, 0.75],
      [-0.56, 0.75],
    ],
    0.16,
    0.595,
    0x74604c,
  );
  return s.finish();
}

// Build one pair of flared bearings at each canopy bay, outside the passage.
// Side slots are much shallower than the invented square windows in the plate.
function stationSource() {
  const s = source();
  const white = 0xe3e5df;
  for (const sign of [-1, 1]) {
    const k = sign < 0 ? "left" : "right";
    const u = 7 + sign * 35;
    s.elevation(
      k + "Shoulder",
      [
        [u - 0.56, 6.15],
        [u - 0.59, 6.81],
        [u - 2.48, 8.61],
        [u - 1.74, 8.61],
        [u, 7.32],
        [u + 1.74, 8.61],
        [u + 2.48, 8.61],
        [u + 0.59, 6.81],
        [u + 0.56, 6.15],
      ],
      32.35,
      33.17,
      white,
    );
    for (const side of [-1, 1]) {
      const v = side > 0 ? 1.15 : 1.38;
      // Inboard foot and splayed head. The gap under the tracks stays free.
      for (let i = 0; i < 7; i++) {
        const x = 7 + sign * (66 + 18.1 * i);
        const o = side > 0 ? -25.94 : 29.81;
        const name = k + (side > 0 ? "South" : "North") + i;
        s.elevation(
          name + "Rake",
          [
            [o - 0.72, 0],
            [o + 0.63, 0],
            [o + v * side + 0.78, 8.61],
            [o + v * side - 0.91, 8.61],
          ],
          x - 0.59,
          x + 0.59,
          0xcaced0,
          true,
        );
        const d = o + side * v;
        s.elevation(
          name + "Bearing",
          [
            [d - 0.96, 7.97],
            [d + 0.98, 7.97],
            [d + 1.46, 8.36],
            [d + 1.46, 9.92],
            [d - 1.48, 9.92],
            [d - 1.48, 8.43],
          ],
          x - 1.9,
          x + 1.9,
          white,
          true,
        );
      }
    }
  }
  // Recessed seam and fascia around the low south extension.
  s.elevation(
    "canopy",
    [
      [-2.14, 4.69],
      [-2.14, 5.65],
      [16.14, 5.65],
      [16.14, 4.69],
      [15.79, 4.69],
      [15.79, 5.43],
      [-1.79, 5.43],
      [-1.79, 4.69],
    ],
    63.26,
    67.41,
    white,
  );
  for (let j = 0; j < 8; j++) {
    const d = 63.7 + j * 0.457;
    s.floor(
      "soffit" + j,
      [
        [-1.5, d],
        [15.5, d],
        [15.5, d + 0.101],
        [-1.5, d + 0.101],
      ],
      4.64,
      4.72,
      0x778282,
    );
  }
  return s.finish();
}

// A warm stone upstand and a narrow, tilted glass lantern follow the pitch
// of each of the ten independent halls. Keep the east entry recessed.
function westSource() {
  const s = source();
  s.elevation(
    "Skylight",
    [
      [-9.05, 0.079],
      [-9.05, 0.284],
      [-6.95, 0.541],
      [-6.95, 0.079],
    ],
    -10.1,
    10.1,
    0x789ca4,
    true,
  );
  for (const z of [6.95, 9.05]) {
    const y = z > 8 ? 0.326 : 0.582;
    s.floor(
      z > 8 ? "sill" : "head",
      [
        [-10.18, z - 0.092],
        [10.18, z - 0.092],
        [10.18, z + 0.092],
        [-10.18, z + 0.092],
      ],
      -0.034,
      y,
      0x9b9183,
    );
  }
  for (let j = 0; j < 11; j++) {
    const u = (j - 5) * 2.02;
    s.elevation(
      "rib" + j,
      [
        [-9.1, 0.247],
        [-9.1, 0.337],
        [-6.9, 0.599],
        [-6.9, 0.493],
      ],
      u - 0.048,
      u + 0.048,
      0xc1beb1,
      true,
    );
  }
  for (const sign of [-1, 1]) {
    const key = sign < 0 ? "north" : "south",
      v = sign * 12.66;
    const cap = [
      [v - 0.128, 0.012],
      [v + 0.128, 0.012],
      [v + 0.128, 0.299],
      [v + 0.18, 0.319],
      [v + 0.18, 0.397],
      [v - 0.18, 0.397],
      [v - 0.18, 0.319],
      [v - 0.128, 0.299],
    ];
    s.elevation(key + "Parapet", cap, -12.72, 12.72, 0xcac7b8, true);
    s.elevation(key + "Return", cap, -12.525, 12.525, 0xcac7b8);
  }
  return s.finish();
}

// The carved gate surround is registered to the first street-facing hall.
// All brackets and stone plinths clear the existing four-metre opening.
function yanSource() {
  const s = source();
  const umber = 0x56382e;
  s.elevation(
    "hood",
    [
      [-2.49, 4.86],
      [-2.33, 4.63],
      [-2.02, 4.55],
      [2.02, 4.55],
      [2.33, 4.63],
      [2.49, 4.86],
      [2.32, 4.81],
      [1.6, 4.78],
      [-1.6, 4.78],
      [-2.32, 4.81],
    ],
    0.17,
    0.66,
    umber,
  );
  for (const d of [-1, 1]) {
    const key = d > 0 ? "east" : "west";
    const a = 2.17 * d;
    s.elevation(
      key + "Stone",
      [
        [a - 0.235, 0.012],
        [a + 0.235, 0.012],
        [a + 0.235, 0.33],
        [a + 0.185, 0.41],
        [a + 0.185, 0.625],
        [a - 0.185, 0.625],
        [a - 0.185, 0.41],
        [a - 0.235, 0.33],
      ],
      -0.02,
      0.48,
      0xb3a896,
    );
    s.elevation(
      key + "Jamb",
      [
        [a - 0.142, 0.616],
        [a + 0.142, 0.616],
        [a + 0.142, 4.62],
        [a - 0.142, 4.62],
      ],
      0.19,
      0.39,
      umber,
    );
    s.elevation(
      key + "Bracket",
      [
        [a - 0.37, 4.43],
        [a - 0.19, 4.19],
        [a - 0.12, 4.08],
        [a + 0.12, 4.08],
        [a + 0.19, 4.19],
        [a + 0.37, 4.43],
        [a + 0.4, 4.58],
        [a - 0.4, 4.58],
      ],
      0.351,
      0.522,
      0x81573b,
    );
    s.elevation(
      key + "Scroll",
      [
        [a - 0.26, 4.45],
        [a - 0.08, 4.28],
        [a + 0.08, 4.28],
        [a + 0.26, 4.45],
        [a + 0.19, 4.53],
        [a, 4.407],
        [a - 0.19, 4.53],
      ],
      0.508,
      0.568,
      0xb89a65,
    );
    for (let i = 0; i < 5; i++) {
      const x = d * (0.21 + i * 0.39);
      s.elevation(
        key + "Key" + i,
        [
          [x - 0.142, 4.637],
          [x, 4.593],
          [x + 0.142, 4.637],
          [x + 0.142, 4.71],
          [x - 0.142, 4.71],
        ],
        0.631,
        0.707,
        0x967253,
      );
    }
  }
  return s.finish();
}

// Return the brushed aluminium onto the two twisting edges of each ribbon.
// The station spacing and camber match the web skin, including its low saddle.
function baySource() {
  const s = source();
  for (const [id, curve] of [
    ["Opera", low],
    ["Museum", high],
  ] as const) {
    const n = (curve.length - 1) * 5;
    for (const sign of [-1, 1]) {
      const rows = Array.from({ length: n + 1 }, (_, i) => {
        const j = Math.min(Math.floor(i / 5), curve.length - 2);
        const [v, l, h, r, y] = section(curve, j, i / 5 - j);
        const width = Math.hypot(r - l, y - h);
        const x0 = sign < 0 ? l : r,
          h0 = sign < 0 ? h : y;
        // A narrow folded outer lip, following each local cross-section.
        return [-0.51, 0.51].map((t) =>
          xyz(
            x0 + (0.035 * sign * (r - l) - t * (y - h)) / width,
            h0 + (0.035 * sign * (y - h) + t * (r - l)) / width,
            v,
          ),
        );
      });
      s.sheet(id + (sign < 0 ? "Lake" : "City"), rows, 0.17, sign < 0 ? 0xc6cdd6 : 0xa6b3c4);
    }
  }
  return s.finish();
}

// Double folded fins along the hotel crown. Interpolate between actual profile
// rows to keep the metal on the glass even where the tapered plan narrows.
function ifsSource() {
  const s = source();
  for (const [label, lo, hi] of [
    ["North", 0.231, 0.272],
    ["South", 0.728, 0.769],
  ] as const) {
    const row = (h: number, f: number, dx: number) => {
      const [x, y, z] = fold(h, f);
      return xyz(x - 7863.8 - dx, y, z + 1018 + dx * 0.37);
    };
    const samples = Array.from({ length: 25 }, (_, i) => {
      const h = 278 + (i + 15) * 4.3;
      return [row(h, lo, 0.136), row(h, (hi + lo) / 2, 0.195), row(h, hi, 0.136)];
    });
    s.sheet("Fold" + label, samples, 0.064, 0xc3d0d8);
    for (let i = 0; i < 27; i++) {
      const y = 278 + 4.3 * (11 + i);
      const a = label === "North" ? 0.053 : 0.778;
      const b = label === "North" ? 0.222 : 0.947;
      s.sheet(
        "Louvre" + label + i,
        [
          [row(y, a, 0.23), row(y, b, 0.23)],
          [row(y + 0.37, a, 0.41), row(y + 0.37, b, 0.41)],
        ],
        0.18,
        0xaabcc6,
      );
    }
  }
  return s.finish();
}

// Thin metal lattice on the low entrance between the coloured screens.
// Use the same quadratic section for the lantern and its projecting ribs.
function scacSource() {
  const s = source();
  const at = (t: number, u: number, lift: number) =>
    xyz(t * 28, 5.42 + 8.4 * (1 - t * t) * (1 - u * u) + lift, u * 16);
  for (let i = 1; i <= 5; i++) {
    s.sheet(
      "Arch" + i,
      Array.from({ length: 13 }, (_, j) =>
        [-1, 1].map((k) => at(i / 6 + k * 0.0041, j / 6 - 1, 0.082)),
      ),
      0.143,
      0xc0c7c0,
    );
  }
  for (let j = 1; j < 8; j++) {
    s.sheet(
      "Bar" + j,
      Array.from({ length: 13 }, (_, i) =>
        [-1, 1].map((k) => at(i / 12, j / 4 - 1 + k * 0.005, 0.092)),
      ),
      0.126,
      0x9eb5b8,
    );
  }
  s.elevation(
    "Fascia",
    [
      [-17.73, 4.82],
      [17.73, 4.82],
      [17.73, 5.55],
      [-17.73, 5.55],
    ],
    29.445,
    29.895,
    0xe9e7dc,
    true,
  );
  return s.finish();
}

// A single tapered fork is shared by the forty estimated post locations.
// Do not add a post where the canopy crosses Huachi Street.
function skywalkSource() {
  const s = source();
  const left = [
    [-0.36, 13.54],
    [-0.46, 14.21],
    [-0.88, 14.96],
    [-2.06, 16.22],
    [-4.67, 18.78],
    [-4.01, 18.87],
    [-1.51, 16.77],
    [-0.69, 16.19],
    [-0.24, 16.01],
  ];
  const right = left.map(([x, h]) => [-x!, h!]).reverse();
  s.elevation("Fork", [...left, ...right], -0.28, 0.28, 0x7e6356);
  for (const [n, y, r] of [
    [0, 13.72, 0.56],
    [1, 14.04, 0.515],
    [2, 1.13, 0.55],
  ] as const) {
    const circle = Array.from({ length: 10 }, (_, i) => [
      r * Math.sin((i * Math.PI) / 5),
      r * Math.cos((i * Math.PI) / 5),
    ]);
    s.floor("Splice" + n, circle, y, y + 0.168, 0xb29971);
  }
  for (const sign of [-1, 1]) {
    const x = 4.26 * sign;
    s.elevation(
      sign < 0 ? "Left" : "Right",
      [
        [x - 0.48, 18.64],
        [x + 0.48, 18.64],
        [x + 0.82, 18.91],
        [x + 0.82, 19.17],
        [x - 0.82, 19.17],
        [x - 0.82, 18.91],
      ],
      -0.47,
      0.47,
      0x61666a,
    );
  }
  return s.finish();
}

// A dark timber window between the ochre wall pilasters. Two lights flank
// every bay, so the staggered arrangement of actual doors stays legible.
function ciyunSource() {
  const s = source();
  const window = [
    [-0.45, 0.02],
    [0.45, 0.02],
    [0.45, 1.27],
    [0.32, 1.44],
    [-0.32, 1.44],
    [-0.45, 1.27],
  ];
  s.elevation("recess", window, -0.012, 0.033, 0x3c322b);
  for (const side of [-1, 1]) {
    const key = side > 0 ? "right" : "left";
    const u = side * 0.452;
    s.elevation(
      key + "Sash",
      [
        [u - 0.046, 0],
        [u + 0.046, 0],
        [u + 0.046, 1.49],
        [u - 0.046, 1.49],
      ],
      0,
      0.127,
      0x562d21,
    );
    const x = side * 0.216;
    s.elevation(
      key + "Muntin",
      [
        [x - 0.018, 0.05],
        [x + 0.018, 0.05],
        [x + 0.018, 1.39],
        [x - 0.018, 1.39],
      ],
      0.028,
      0.083,
      0x99734e,
    );
  }
  for (const [id, y] of [
    ["Foot", 0],
    ["Lock", 0.83],
    ["Head", 1.377],
  ] as const) {
    s.elevation(
      id,
      [
        [-0.49, y],
        [0.49, y],
        [0.49, y + 0.066],
        [-0.49, y + 0.066],
      ],
      0.036,
      0.135,
      0x844a37,
    );
  }
  return s.finish();
}

// One modeled bay in the elevated corridor. The fascia,
// pierced spandrels and lozenge rail sit above the walking clearance.
function tongliSource() {
  const s = source(),
    oak = 0x663625;
  s.elevation(
    "Fascia",
    [
      [-1.434, 2.48],
      [1.434, 2.48],
      [1.434, 2.637],
      [-1.434, 2.637],
    ],
    -0.073,
    0.18,
    oak,
  );
  for (const sign of [-1, 1]) {
    const name = sign < 0 ? "Left" : "Right";
    s.elevation(
      name + "Spandrel",
      [
        [1.377, 1.84],
        [1.17, 2.15],
        [0.9, 2.324],
        [0.669, 2.356],
        [0.51, 2.483],
        [1.384, 2.483],
      ].map(([x, h]) => [x! * sign, h!]),
      -0.082,
      0.123,
      0x804128,
    );
    s.elevation(
      name + "Inlay",
      [
        [1.303, 2.112],
        [1.042, 2.347],
        [1.2, 2.417],
        [1.31, 2.334],
      ].map(([x, h]) => [x! * sign, h!]),
      0.119,
      0.162,
      0xbf8657,
    );
  }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.947;
    for (const sign of [-1, 1]) {
      const name = (sign < 0 ? "Bottom" : "Top") + i;
      s.elevation(
        name,
        [
          [x - 0.449, 0.546],
          [x, 0.546 + sign * 0.352],
          [x + 0.449, 0.546],
          [x + 0.382, 0.546],
          [x, 0.546 + sign * 0.278],
          [x - 0.382, 0.546],
        ],
        0.018,
        0.124,
        0x8d472d,
      );
    }
  }
  return s.finish();
}

// Local coordinates on an octagonal bay. X is half a facade, Y a storey,
// Z an absolute offset in metres. A separate arcade sits outside the wall.
function beisiSource() {
  const s = source();
  const red = 0x8b3d2a;
  const arch = Array.from({ length: 11 }, (_, i) => [
    0.318 * Math.cos((Math.PI * i) / 10),
    0.414 + 0.118 * Math.sin((Math.PI * i) / 10),
  ]);
  s.elevation("Arch", [[-0.318, 0.01], [0.318, 0.01], ...arch], -0.015, 0.071, 0x392923);
  for (const sign of [-1, 1]) {
    const key = sign > 0 ? "East" : "West";
    const u = sign * 0.361;
    s.elevation(
      key + "Pier",
      [
        [u - 0.04, 0],
        [u + 0.04, 0],
        [u + 0.04, 0.585],
        [u - 0.04, 0.585],
      ],
      0.01,
      0.197,
      red,
    );
    const c = 0.665 * sign;
    s.elevation(
      key + "Light",
      [
        [c - 0.154, 0.123],
        [c + 0.154, 0.123],
        [c + 0.154, 0.47],
        [c - 0.154, 0.47],
      ],
      -0.02,
      0.061,
      0x6a4b38,
    );
    for (const k of [-1, 0, 1]) {
      const x = c + k * 0.094;
      s.elevation(
        key + "Bar" + (k + 1),
        [
          [x - 0.015, 0.12],
          [x + 0.015, 0.12],
          [x + 0.015, 0.474],
          [x - 0.015, 0.474],
        ],
        0.053,
        0.121,
        0x984932,
      );
    }
  }
  s.elevation(
    "Fascia",
    [
      [-0.986, 0.56],
      [0.986, 0.56],
      [0.986, 0.621],
      [-0.986, 0.621],
    ],
    -0.04,
    0.21,
    red,
  );
  return s.finish();
}

// Ruiguang lower brick drum. Only the middle bay takes an opening.
// Alternate false mullions above the third gallery.
function panmenSource() {
  const s = source();
  const terracotta = 0x84543b;
  s.elevation(
    "PortalArch",
    [
      [-0.363, 0.01],
      [0.363, 0.01],
      [0.363, 0.339],
      [0.309, 0.402],
      [0.181, 0.464],
      [0, 0.496],
      [-0.181, 0.464],
      [-0.309, 0.402],
      [-0.363, 0.339],
    ],
    -0.016,
    0.057,
    0x39251c,
  );
  s.elevation(
    "ShutterBack",
    [
      [-0.353, 0.155],
      [0.353, 0.155],
      [0.353, 0.453],
      [-0.353, 0.453],
    ],
    -0.014,
    0.045,
    0x785038,
  );
  for (let j = -3; j <= 3; j++) {
    const x = 0.098 * j;
    s.elevation(
      "ShutterSlat" + (j + 3),
      [
        [x - 0.021, 0.15],
        [x + 0.021, 0.15],
        [x + 0.021, 0.47],
        [x - 0.021, 0.47],
      ],
      0.025,
      0.109,
      0xab855e,
    );
  }
  for (const sign of [-1, 1]) {
    const key = sign > 0 ? "left" : "right",
      u = 0.418 * sign;
    s.elevation(
      key + "Pilaster",
      [
        [u - 0.044, 0],
        [u + 0.044, 0],
        [u + 0.044, 0.574],
        [u - 0.044, 0.574],
      ],
      -0.028,
      0.139,
      0xa37d59,
    );
    const q = 0.891 * sign;
    s.elevation(
      key + "Bracket",
      [
        [q - 0.124, 0.52],
        [q - 0.082, 0.48],
        [q + 0.082, 0.48],
        [q + 0.124, 0.52],
        [q + 0.124, 0.591],
        [q - 0.124, 0.591],
      ],
      0.01,
      0.286,
      terracotta,
    );
  }
  s.elevation(
    "Rail",
    [
      [-1, 0.546],
      [1, 0.546],
      [1, 0.594],
      [-1, 0.594],
    ],
    -0.042,
    0.168,
    0x6e3926,
  );
  return s.finish();
}

export const components: Record<string, () => string> = {
  panmen: panmenSource,
  beisi: beisiSource,
  tongli: tongliSource,
  ciyun: ciyunSource,
  skywalk: skywalkSource,
  scac: scacSource,
  ifs: ifsSource,
  bay: baySource,
  yan: yanSource,
  "museum-west": westSource,
  "suzhou-north": stationSource,
  "tiger-hill": tigerSource,
};

if (import.meta.main) {
  const output = Bun.argv[2];
  if (!output) throw Error("components.ts OFFLINE_OUTPUT");
  const report = [];
  for (const [key, recipe] of Object.entries(components)) {
    const row = await deliver(key, recipe(), output);
    report.push(row);
    console.log(key, row.parts, row.triangles, row.length);
  }
  await writeFile(resolve(output, "audit.json"), JSON.stringify(report, null, 2) + "\n");
}
