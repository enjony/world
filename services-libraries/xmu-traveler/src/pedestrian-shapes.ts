// Adapted from World XMU Siming, src/pages/home/pedestrian-shapes.ts.
import * as T from "three";

// Each ring is [height, half width, half depth, centre Z, centre X] in
// metres in the bone frame. The face points down -Z. Bake all the trim
// on a given bone into one geometry, shared by the entire crowd.
type Ring = [number, number, number, number?, number?];
const white = 0xffffff,
  hair = 0x28202a,
  ebony = 0x15131b,
  skin = 0xffc99e;

export class Form {
  private xyz: number[] = [];
  private indices: number[] = [];
  private rgb: number[] = [];
  private tint = new T.Color();

  loft(color: number, rings: Ring[], sides = 10, square = false) {
    const start = this.xyz.length / 3;
    this.tint.setHex(color);
    for (const [y, rx, rz, z = 0, x = 0] of rings) {
      for (let i = 0; i < sides; i++) {
        const a = (2 * Math.PI * i) / sides;
        let u = Math.sin(a),
          v = Math.cos(a);
        if (square) {
          u *= 1.35 - 0.35 * u * u;
          v *= 1.35 - 0.35 * v * v;
        }
        this.xyz.push(x + u * rx, y, z + v * rz);
        this.rgb.push(this.tint.r, this.tint.g, this.tint.b);
      }
    }
    const end = start + sides * (rings.length - 1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      for (let row = start; row < end; row += sides) {
        const a = row + i,
          b = row + j;
        this.indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
      if (i > 0 && i + 1 < sides)
        this.indices.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
    }
  }

  oval(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    lean = 0,
    sides = 7,
  ) {
    const rings: Ring[] = [];
    for (let i = 0; i <= 4; i++) {
      const a = i * 0.745 - 1.49,
        s = Math.sin(a),
        c = Math.cos(a);
      rings.push([y + s * h, c * w, c * d, z, x + s * lean]);
    }
    this.loft(color, rings, sides);
  }

  shape() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return geo;
  }
}

export function portrait(style: number, animated = false) {
  const head = new Form();
  const bob = style === 1,
    cap = style === 2,
    tied = style === 3;
  const tone = bob ? 0x35242a : tied ? 0x422931 : hair;
  // Neck, tapered mandible and cheekbones. The eye and mouth surfaces
  // follow the front of the face, including the side views in a turn.
  head.loft(0xf1af87, [
    [-0.092, 0.055, 0.052],
    [-0.026, 0.048, 0.049],
    [0.066, 0.055, 0.054],
  ]);
  head.loft(
    skin,
    [
      [-0.009, 0.031, 0.035, -0.047],
      [0.015, 0.063, 0.075, -0.025],
      [0.05, 0.084, 0.088, -0.014],
      [0.099, 0.093, 0.098, -0.004],
      [0.144, 0.094, 0.101, 0.002],
      [0.189, 0.083, 0.093, 0.007],
      [0.218, 0.051, 0.058, 0.008],
      [0.226, 0.022, 0.024, 0.009],
    ],
    16,
  );
  head.loft(
    0xf7b58c,
    [
      [0.061, 0.012, 0.007, -0.099],
      [0.071, 0.014, 0.015, -0.102],
      [0.106, 0.006, 0.006, -0.098],
    ],
    7,
  );
  if (!animated) head.oval(0xa45349, 0, 0.042, -0.103, 0.024, 0.004, 0.004, 0, 9);
  for (const s of [-1, 1]) {
    head.oval(0xf5b08b, s * 0.091, 0.083, 0.001, 0.016, 0.029, 0.017);
    head.oval(0xca795f, s * 0.104, 0.084, -0.003, 0.004, 0.014, 0.008);
    if (!animated) {
      head.oval(0xfff5e2, 0.036 * s, 0.094, -0.094, 0.017, 0.009, 0.005);
      head.oval(ebony, 0.034 * s, 0.094, -0.099, 0.0074, 0.0091, 0.004);
      head.oval(white, 0.034 * s - 0.002, 0.097, -0.103, 0.002, 0.002, 0.001, 0, 5);
      head.oval(0x402b29, 0.036 * s, 0.114, -0.094, 0.022, 0.005, 0.006, 0.007 * s);
    }
    if (tied || bob) head.oval(0xf6c674, 0.099 * s, 0.06, -0.005, 0.004, 0.008, 0.004);
  }
  // The fringe and crown overlap the rear hairline. Keep ears exposed
  // under the cap and allow a ponytail to clear the pack.
  head.loft(
    tone,
    [
      [0.035, 0.071, 0.052, 0.048],
      [0.085, 0.097, 0.071, 0.042],
      [0.144, 0.104, 0.092, 0.022],
      [0.174, 0.1, 0.113, 0.002],
      [0.212, 0.085, 0.099, 0.005],
      [0.241, 0.047, 0.057, 0.004],
      [0.245, 0.01, 0.012],
    ],
    14,
  );
  if (bob) {
    head.loft(
      tone,
      [
        [-0.034, 0.122, 0.068, 0.049],
        [0.043, 0.113, 0.077, 0.043],
        [0.161, 0.107, 0.082, 0.023],
        [0.211, 0.082, 0.066, 0.011],
      ],
      14,
    );
  }
  for (const s of [-1, 1]) {
    head.oval(
      tone,
      s * 0.088,
      bob ? 0.091 : 0.133,
      -0.035,
      bob ? 0.025 : 0.013,
      bob ? 0.118 : 0.055,
      0.046,
      -s * 0.009,
    );
    if (!cap)
      head.oval(tone, 0.044 * s, s > 0 ? 0.175 : 0.161, -0.08, 0.048, 0.043, 0.035, 0.029 * s);
  }
  if (tied) {
    head.oval(tone, 0, 0.19, 0.105, 0.047, 0.045, 0.048);
    head.loft(0xba5254, [
      [0.136, 0.034, 0.033, 0.132],
      [0.16, 0.034, 0.03, 0.128],
    ]);
    head.loft(tone, [
      [-0.062, 0.015, 0.018, 0.141],
      [0.023, 0.05, 0.051, 0.143],
      [0.113, 0.046, 0.047, 0.15],
      [0.15, 0.027, 0.028, 0.132],
    ]);
  }
  if (cap) {
    head.loft(
      0xeae0c7,
      [
        [0.14, 0.108, 0.12],
        [0.171, 0.111, 0.124],
        [0.223, 0.089, 0.096],
        [0.25, 0.035, 0.042],
      ],
      14,
    );
    head.oval(0x234b65, 0, 0.147, -0.106, 0.11, 0.012, 0.09, 0, 12);
    head.oval(0x33758a, 0, 0.191, -0.115, 0.018, 0.019, 0.006);
  }
  if (style === 0) {
    for (const s of [-1, 1]) {
      // Narrow open frames preserve the eyes in close-ups.
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        head.oval(
          0x342d33,
          0.036 * s + 0.028 * Math.sin(a),
          0.094 + 0.021 * Math.cos(a),
          -0.105,
          0.008,
          0.006,
          0.003,
          0,
          5,
        );
      }
      head.oval(ebony, 0.079 * s, 0.099, -0.048, 0.003, 0.004, 0.06, 0, 5);
    }
    head.oval(ebony, 0, 0.098, -0.106, 0.012, 0.003, 0.003);
  }
  return head.shape();
}

function shirt() {
  const f = new Form();
  f.loft(
    white,
    [
      [0.012, 0.189, 0.132],
      [0.021, 0.192, 0.132],
      [0.029, 0.184, 0.123],
      [0.039, 0.184, 0.126],
      [0.117, 0.161, 0.112],
      [0.22, 0.171, 0.126, -0.006],
      [0.343, 0.195, 0.129, -0.009],
      [0.409, 0.203, 0.107],
      [0.444, 0.182, 0.094],
      [0.48, 0.087, 0.078],
      [0.486, 0.064, 0.061],
    ],
    14,
  );
  f.loft(0xd7e2e8, [
    [0.449, 0.1, 0.089],
    [0.487, 0.076, 0.073],
    [0.5, 0.063, 0.064],
  ]);
  f.loft(
    0xe4e9ed,
    [
      [0.003, 0.193, 0.135],
      [0.017, 0.194, 0.136],
    ],
    14,
  );
  // A miniature sewn pocket and welt stay attached to the chest twist.
  f.loft(
    0xe0e8ef,
    [
      [0.239, 0.022, 0.008, -0.12, 0.082],
      [0.257, 0.038, 0.009, -0.121, 0.082],
      [0.319, 0.038, 0.01, -0.123, 0.082],
    ],
    8,
    true,
  );
  f.loft(
    0xadc2cd,
    [
      [0.317, 0.039, 0.012, -0.12, 0.082],
      [0.324, 0.039, 0.012, -0.12, 0.082],
    ],
    8,
    true,
  );
  return f.shape();
}

function luggage(satchel: boolean) {
  const f = new Form();
  if (satchel) {
    f.loft(0x313643, [
      [0.009, 0.016, 0.027, -0.082, -0.146],
      [0.19, 0.016, 0.021, -0.13, -0.025],
      [0.35, 0.016, 0.019, -0.137, 0.066],
      [0.45, 0.016, 0.017, -0.071, 0.134],
      [0.47, 0.016, 0.029, 0.007, 0.145],
    ]);
    f.loft(0x313643, [
      [0.009, 0.016, 0.027, 0.092, -0.146],
      [0.22, 0.016, 0.018, 0.126, -0.02],
      [0.456, 0.016, 0.01, 0.07, 0.132],
      [0.47, 0.016, 0.029, 0.007, 0.145],
    ]);
    f.loft(
      0xbd7c4b,
      [
        [-0.105, 0.073, 0.1, 0.009, -0.196],
        [-0.081, 0.084, 0.117, 0.009, -0.196],
        [0.059, 0.077, 0.116, 0.009, -0.196],
        [0.09, 0.061, 0.09, 0.009, -0.196],
      ],
      10,
      true,
    );
    f.loft(
      0xe1a669,
      [
        [-0.006, 0.081, 0.119, 0.009, -0.2],
        [0.068, 0.076, 0.118, 0.009, -0.2],
        [0.087, 0.065, 0.106, 0.009, -0.196],
      ],
      10,
      true,
    );
  } else {
    f.loft(
      0x343f59,
      [
        [-0.007, 0.126, 0.073, 0.17],
        [0.025, 0.155, 0.083, 0.174],
        [0.29, 0.158, 0.09, 0.169],
        [0.372, 0.144, 0.079, 0.16],
        [0.398, 0.105, 0.057, 0.161],
      ],
      12,
      true,
    );
    f.loft(
      0x51667e,
      [
        [0.018, 0.106, 0.029, 0.24],
        [0.044, 0.13, 0.044, 0.24],
        [0.158, 0.131, 0.041, 0.24],
        [0.173, 0.118, 0.031, 0.24],
      ],
      10,
      true,
    );
    f.loft(
      0xb8cbd6,
      [
        [0.131, 0.127, 0.04, 0.245],
        [0.141, 0.127, 0.04, 0.245],
      ],
      10,
      true,
    );
    f.oval(0xd9a361, 0, 0.297, 0.26, 0.034, 0.028, 0.005);
    for (const s of [-1, 1]) {
      const x = 0.134 * s;
      f.loft(
        0x343f59,
        [
          [0.042, 0.023, 0.021, 0.177, x],
          [0.121, 0.025, 0.044, 0.014, 1.32 * x],
          [0.211, 0.023, 0.02, -0.096, 1.06 * x],
          [0.336, 0.025, 0.018, -0.112, 0.94 * x],
          [0.424, 0.026, 0.019, -0.092, x],
          [0.47, 0.025, 0.031, 0, x],
        ],
        8,
      );
      f.loft(
        0x343f59,
        [
          [0.32, 0.023, 0.023, 0.144, x],
          [0.43, 0.026, 0.025, 0.093, x],
          [0.47, 0.025, 0.031, 0, x],
        ],
        8,
      );
      f.oval(0x8194a1, x, 0.25, -0.119, 0.024, 0.012, 0.007);
    }
  }
  return f.shape();
}

// Trim follows the cloth it belongs to, including the elbow flex.
// A folded hood and a windbreaker's zip change the silhouette from both sides.
function outerwear() {
  const hood = new Form(),
    cuff = new Form(),
    shin = new Form();
  hood.loft(
    0xccdae2,
    [
      [0.323, 0.052, 0.029, 0.154],
      [0.362, 0.127, 0.049, 0.14],
      [0.435, 0.144, 0.07, 0.089],
      [0.483, 0.122, 0.075, 0.048],
      [0.508, 0.087, 0.061, 0.029],
    ],
    12,
  );
  hood.loft(
    0x52616c,
    [
      [0.008, 0.006, 0.005, -0.135],
      [0.12, 0.006, 0.005, -0.112],
      [0.226, 0.006, 0.005, -0.134],
      [0.346, 0.006, 0.005, -0.139],
      [0.41, 0.006, 0.005, -0.108],
      [0.49, 0.006, 0.005, -0.076],
    ],
    6,
  );
  for (const side of [-1, 1]) {
    hood.loft(
      0xe7e9e8,
      [
        [0.335, 0.004, 0.005, -0.139, side * 0.041],
        [0.398, 0.004, 0.005, -0.122, side * 0.048],
        [0.483, 0.005, 0.007, -0.064, side * 0.066],
      ],
      6,
    );
    hood.oval(0x525d65, side * 0.041, 0.337, -0.139, 0.005, 0.012, 0.005, 0, 5);
  }
  cuff.loft(white, [
    [-0.251, 0.036, 0.036],
    [-0.217, 0.041, 0.042],
    [-0.201, 0.054, 0.054],
    [-0.146, 0.057, 0.058],
    [-0.075, 0.059, 0.061],
    [-0.008, 0.064, 0.065],
    [0.055, 0.053, 0.056],
  ]);
  cuff.loft(0xadbccf, [
    [-0.253, 0.037, 0.038],
    [-0.223, 0.042, 0.043],
  ]);
  shin.loft(skin, [
    [-0.39, 0.035, 0.042],
    [-0.319, 0.034, 0.039],
    [-0.235, 0.038, 0.044, 0.007],
    [-0.134, 0.056, 0.064, 0.014],
    [-0.074, 0.054, 0.061, 0.009],
    [0.019, 0.057, 0.062],
    [0.045, 0.04, 0.04],
  ]);
  shin.loft(0xf8fafc, [
    [-0.402, 0.043, 0.049],
    [-0.293, 0.04, 0.045],
  ]);
  shin.loft(0x536f81, [
    [-0.317, 0.041, 0.046],
    [-0.307, 0.041, 0.046],
  ]);
  return { hood: hood.shape(), cuff: cuff.shape(), shin: shin.shape() };
}

export function limbs() {
  const sleeve = new Form(),
    arm = new Form(),
    thigh = new Form(),
    calf = new Form(),
    shoe = new Form(),
    waist = new Form();
  waist.loft(
    white,
    [
      [-0.119, 0.144, 0.073],
      [-0.079, 0.174, 0.105],
      [-0.034, 0.18, 0.114],
      [0.005, 0.16, 0.098],
      [0.027, 0.142, 0.079],
    ],
    14,
  );
  sleeve.loft(white, [
    [-0.254, 0.057, 0.06],
    [-0.217, 0.062, 0.066],
    [-0.13, 0.072, 0.073],
    [-0.027, 0.078, 0.08],
    [0.036, 0.059, 0.062],
    [0.055, 0.026, 0.031],
  ]);
  sleeve.loft(0xcbd6db, [
    [-0.247, 0.06, 0.063],
    [-0.235, 0.062, 0.065],
  ]);
  arm.loft(skin, [
    [-0.271, 0.028, 0.025],
    [-0.221, 0.029, 0.027],
    [-0.117, 0.043, 0.039],
    [-0.053, 0.047, 0.049],
    [0.008, 0.045, 0.043],
    [0.083, 0.046, 0.048],
  ]);
  arm.oval(skin, 0, -0.3, -0.006, 0.03, 0.068, 0.043);
  arm.oval(0xf3b88d, 0, -0.292, -0.047, 0.02, 0.034, 0.018);
  thigh.loft(
    white,
    [
      [-0.46, 0.067, 0.069],
      [-0.39, 0.071, 0.073],
      [-0.215, 0.083, 0.09],
      [-0.089, 0.092, 0.099],
      [-0.046, 0.083, 0.085],
      [-0.018, 0.055, 0.067],
    ],
    10,
  );
  calf.loft(white, [
    [-0.39, 0.052, 0.061],
    [-0.363, 0.053, 0.066],
    [-0.337, 0.059, 0.064],
    [-0.268, 0.053, 0.055, 0.006],
    [-0.127, 0.067, 0.076, 0.017],
    [0.014, 0.066, 0.068],
    [0.046, 0.05, 0.046],
  ]);
  calf.loft(0xbbcad7, [
    [-0.399, 0.053, 0.064],
    [-0.372, 0.057, 0.067],
  ]);
  shoe.loft(
    0xfcf7ec,
    [
      [-0.075, 0.05, 0.118, -0.053],
      [-0.067, 0.061, 0.136, -0.056],
      [-0.047, 0.061, 0.136, -0.056],
    ],
    12,
    true,
  );
  shoe.loft(
    0xede7d9,
    [
      [-0.048, 0.061, 0.135, -0.056],
      [-0.022, 0.06, 0.129, -0.055],
      [0.012, 0.054, 0.088, -0.022],
      [0.06, 0.053, 0.069, -0.002],
    ],
    12,
    true,
  );
  shoe.loft(0x4a5669, [
    [-0.046, 0.06, 0.032, 0.054],
    [0.019, 0.057, 0.026, 0.052],
    [0.033, 0.056, 0.018, 0.053],
  ]);
  for (let i = 0; i < 3; i++)
    shoe.oval(0x787f88, 0, -0.008 + i * 0.015, -0.132 + i * 0.023, 0.036, 0.005, 0.009);
  return {
    waist: waist.shape(),
    sleeve: sleeve.shape(),
    arm: arm.shape(),
    thigh: thigh.shape(),
    calf: calf.shape(),
    shoe: shoe.shape(),
  };
}

export function pedestrianShapes() {
  return {
    tee: shirt(),
    packs: [luggage(false), luggage(true)],
    heads: [0, 1, 2, 3].map((style) => portrait(style)),
    ...limbs(),
    ...outerwear(),
  };
}
