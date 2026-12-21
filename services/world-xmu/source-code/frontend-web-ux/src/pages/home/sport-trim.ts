import type { Point, Surfaces } from "./sport-panels";

type Top = (x: number, z: number, lift: number) => Point;
type Outline = [number, number][];
const samples = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

function wing(s: Surfaces) {
  // A curved, tapered airfoil, supported on the deck outside the rear glazing.
  const rails = samples(24).map((t) => {
    const x = t * 1.926 - 0.963,
      bend = x * x;
    const y = 1.081 + 0.036 * bend,
      z = 2.037 - 0.066 * bend;
    return [
      [x, y - 0.024, z - 0.127],
      [x, y + 0.009, z - 0.099],
      [x, y + 0.018, z + 0.012],
      [x, y + 0.049, z + 0.108],
      [x, y + 0.023, z + 0.119],
      [x, y - 0.013, z + 0.034],
      [x, y - 0.036, z - 0.083],
      [x, y - 0.024, z - 0.127],
    ] as Point[];
  });
  s.carbon.grid(rails.map((r) => r.slice(0, 4)));
  s.carbon.grid(rails.map((r) => r.slice(4)));
  s.red.grid(rails.map((r) => [r[3]!, r[4]!]));
  for (const side of [-1, 1]) {
    const bracket = (x: number, points: Outline) => points.map(([z, y]): Point => [x * side, y, z]);
    s.carbon.solid(
      bracket(0.465, [
        [1.819, 0.838],
        [1.94, 0.848],
        [2.121, 1.091],
        [1.995, 1.073],
      ]),
      [side * 0.052, 0, 0],
    );
    s.red.solid(
      bracket(0.958, [
        [1.804, 1.048],
        [1.89, 1.141],
        [2.133, 1.192],
        [2.1, 1.076],
        [2.041, 1.024],
      ]),
      [side * 0.022, 0, 0],
    );
  }
}

function bumpers(s: Surfaces) {
  // Full-width splitter and a venturi diffuser. The electric car has no exhausts.
  const outline = (y: number, points: Outline) => points.map(([x, z]): Point => [x, y, z]);
  s.carbon.solid(
    outline(0.127, [
      [-1.001, -1.911],
      [-0.975, -2.153],
      [-0.827, -2.327],
      [-0.471, -2.386],
      [0.471, -2.386],
      [0.827, -2.327],
      [0.975, -2.153],
      [1.001, -1.911],
    ]),
    [0, 0.044, 0],
  );
  s.carbon.solid(
    outline(0.124, [
      [-1.014, 1.873],
      [-0.972, 2.226],
      [-0.81, 2.346],
      [0.81, 2.346],
      [0.972, 2.226],
      [1.014, 1.873],
    ]),
    [0, 0.053, 0],
  );
  const nose = (points: Outline, z: number) => points.map(([x, y]): Point => [x, y, z]);
  s.black.solid(
    nose(
      [
        [-0.54, 0.174],
        [-0.372, 0.386],
        [0.372, 0.386],
        [0.54, 0.174],
      ],
      -2.326,
    ),
    [0, 0, 0.059],
  );
  s.carbon.solid(
    nose(
      [
        [-0.845, 0.202],
        [-0.727, 0.345],
        [-0.45, 0.404],
        [0.45, 0.404],
        [0.727, 0.345],
        [0.845, 0.202],
        [0.74, 0.143],
        [-0.74, 0.143],
      ],
      2.302,
    ),
    [0, 0, -0.113],
  );
  s.black.face(
    nose(
      [
        [-0.69, 0.189],
        [-0.529, 0.351],
        [0.529, 0.351],
        [0.69, 0.189],
      ],
      2.304,
    ),
  );
  s.black.solid(
    nose(
      [
        [-0.419, 0.371],
        [-0.328, 0.609],
        [0.328, 0.609],
        [0.419, 0.371],
      ],
      2.3,
    ),
    [0, 0, -0.048],
  );
  for (const x of [-0.642, -0.421, -0.204, 0.204, 0.421, 0.642]) {
    s.carbon.solid(
      [
        [x - 0.013, 0.125, 1.817],
        [x - 0.013, 0.126, 2.368],
        [x - 0.013, 0.282, 2.333],
        [x - 0.013, 0.329, 2.171],
      ],
      [0.026, 0, 0],
    );
  }
  for (const side of [-1, 1]) {
    // Follow the bumper around each corner with a ruled surface. A flat polygon
    // would cut through the bodywork between the inner edge and the outer lip.
    function vent(
      section: [number, number, number][],
      depth: (x: number) => number,
      backing: number,
    ) {
      const rows = section.map(([x, bottom, top]) =>
        [bottom, top].map((y): Point => [side * x, y, depth(x)]),
      );
      s.black.grid(rows);
      const border = rows.map((r) => r[0]!).concat(rows.map((r) => r[1]!).reverse());
      border.push(border[0]!);
      s.black.grid(
        border.map(([x, y, z]) => [
          [x, y, z],
          [x, y, z + backing],
        ]),
      );
    }
    const front = (x: number) => -2.325 + 0.415 * Math.max(0, x - 0.704);
    vent(
      [
        [0.511, 0.19, 0.203],
        [0.586, 0.185, 0.38],
        [0.704, 0.181, 0.424],
        [0.79, 0.197, 0.452],
        [0.848, 0.236, 0.466],
        [0.883, 0.455, 0.47],
      ],
      front,
      0.105,
    );
    for (let i = 0; i < 3; i++) {
      const y = 0.22 + 0.048 * i;
      s.carbon.grid(
        [0.57, 0.704, 0.819].map((x) => {
          const h = y + (x - 0.57) * 0.295;
          return [
            [x * side, h, front(x) - 0.011],
            [x * side, h + 0.016, front(x) - 0.009],
          ];
        }),
      );
    }
    const rear = (x: number) => 2.311 - 0.423 * Math.max(0, x - 0.792);
    vent(
      [
        [0.46, 0.411, 0.43],
        [0.718, 0.33, 0.544],
        [0.792, 0.335, 0.581],
        [0.849, 0.347, 0.6],
        [0.896, 0.548, 0.58],
      ],
      rear,
      -0.124,
    );
    for (let i = 0; i < 3; i++) {
      const x = 0.616 + i * 0.067;
      s.carbon.face(
        [
          [x, 0.408],
          [x + 0.043, 0.478 + i * 0.021],
          [x + 0.073, 0.488 + i * 0.021],
          [x + 0.035, 0.396],
        ].map(([u, v]) => [u! * side, v!, rear(u!) + 0.009]),
      );
    }
  }
}

function flanks(s: Surfaces, side: number) {
  const panel = (points: [number, number, number][]) =>
    points.map(([z, y, x]): Point => [side * x, y, z]);
  // A swept sill curves up behind the single door to feed the rear cooling duct.
  s.carbon.solid(
    panel([
      [-1.02, 0.121, 0.94],
      [-0.91, 0.226, 0.93],
      [0.28, 0.194, 0.951],
      [0.973, 0.338, 0.965],
      [0.985, 0.118, 0.983],
    ]),
    [-side * 0.142, 0, 0],
  );
  s.red.grid([
    panel([
      [-1.0, 0.153, 0.952],
      [0.3, 0.156, 0.967],
      [0.958, 0.207, 0.999],
    ]),
    panel([
      [-1.0, 0.186, 0.945],
      [0.3, 0.185, 0.965],
      [0.958, 0.245, 0.997],
    ]),
  ]);
  s.black.grid([
    panel([
      [0.02, 0.309, 0.93],
      [0.038, 0.339, 0.938],
      [0.078, 0.39, 0.938],
    ]),
    panel([
      [0.53, 0.306, 0.952],
      [0.646, 0.461, 0.94],
      [0.719, 0.662, 0.984],
    ]),
    panel([
      [0.78, 0.367, 0.995],
      [0.873, 0.541, 1.003],
      [0.936, 0.716, 1.016],
    ]),
  ]);
  s.carbon.grid([
    panel([
      [0.078, 0.39, 0.94],
      [0.721, 0.66, 0.986],
      [0.937, 0.718, 1.018],
    ]),
    panel([
      [0.037, 0.365, 0.943],
      [0.706, 0.616, 0.994],
      [0.938, 0.675, 1.016],
    ]),
  ]);
  s.red.grid([
    panel([
      [-0.73, 0.252, 0.946],
      [0.36, 0.257, 0.957],
      [0.766, 0.326, 0.993],
      [0.985, 0.61, 1.018],
    ]),
    panel([
      [-0.73, 0.269, 0.945],
      [0.36, 0.294, 0.957],
      [0.766, 0.39, 1.01],
      [0.985, 0.713, 1.015],
    ]),
  ]);
  s.carbon.solid(
    panel([
      [0.122, 0.704, 0.944],
      [0.302, 0.71, 0.949],
      [0.331, 0.736, 0.947],
      [0.16, 0.732, 0.942],
    ]),
    [-side * 0.025, 0, 0],
  );
  // The paired guide vanes sweep into the recess ahead of each rear wheel.
  for (const delta of [0, 0.064]) {
    s.carbon.grid([
      panel([
        [0.287, 0.361 + delta, 0.951],
        [0.663, 0.435 + delta, 0.993],
        [0.852, 0.49 + delta, 1.013],
      ]),
      panel([
        [0.302, 0.366 + delta, 0.954],
        [0.66, 0.455 + delta, 0.995],
        [0.86, 0.514 + delta, 1.011],
      ]),
    ]);
  }
  // Mirrors on swept, narrow stalks.
  s.carbon.solid(
    panel([
      [-0.755, 0.79, 0.819],
      [-0.627, 0.792, 0.825],
      [-0.621, 0.903, 1.033],
      [-0.7, 0.899, 1.022],
    ]),
    [0, 0, 0.035],
  );
  const mirror: Point[][] = [];
  for (const [width, h, z] of [
    [0.018, 0.013, -0.786],
    [0.107, 0.051, -0.74],
    [0.126, 0.058, -0.661],
    [0.109, 0.049, -0.624],
  ] as const) {
    mirror.push(
      samples(12).map((t) => [
        side * (1.012 + Math.cos(t * 2 * Math.PI) * width),
        0.915 + Math.sin(t * 2 * Math.PI) * h,
        z,
      ]),
    );
  }
  s.red.grid(mirror);
  s.red.face(mirror[0]!.slice(0, -1));
  s.glass.face(mirror.at(-1)!.slice(0, -1));
}

export function addAerodynamics(s: Surfaces, top: Top) {
  wing(s);
  bumpers(s);
  for (const sign of [-1, 1]) {
    flanks(s, sign);
    // A split, swept emblem on the nose and rear deck.
    s.metal.face([
      top(sign * 0.076, -2.14, 0.008),
      top(sign * 0.016, -2.225, 0.008),
      top(sign * 0.009, -2.184, 0.008),
    ]);
    s.metal.face([
      [sign * 0.071, 0.604, 2.31],
      [sign * 0.009, 0.551, 2.311],
      [sign * 0.014, 0.587, 2.31],
    ]);
    const vents = samples(10).map((t) => {
      const z = -1.86 + t * 0.52;
      return [top(sign * (0.219 - 0.064 * t), z, 0.007), top(sign * (0.268 + 0.155 * t), z, 0.007)];
    });
    s.black.grid(vents);
    for (const t of [0.37, 0.58, 0.79]) {
      const z = -1.86 + t * 0.52;
      s.carbon.grid(
        [z, z + 0.029].map((y) => [
          top(sign * (0.219 - 0.064 * t), y, 0.013),
          top(sign * (0.268 + 0.155 * t), y, 0.024),
        ]),
      );
    }
  }
  // Recessed cooling louvres between the flying buttresses.
  s.black.grid(
    samples(15).map((t) =>
      [-1, -0.8, -0.5, 0, 0.5, 0.8, 1].map((sign) =>
        top(sign * (0.473 + 0.031 * t), 1.312 + 0.589 * t, 0.014),
      ),
    ),
  );
  for (let i = 0; i < 6; i++) {
    const z = 1.31 + 0.091 * i;
    s.carbon.grid(
      [0, 1].map((t) =>
        [-1, -0.5, 0, 0.5, 1].map((u) =>
          top(u * (0.483 + 0.006 * i), z + t * 0.063, 0.024 + 0.028 * t),
        ),
      ),
    );
  }
}

export function addLighting(s: Surfaces, top: Top) {
  for (const sign of [-1, 1]) {
    // Lens and two distinct, tapering daytime light blades follow the fender.
    const lens = (t: number, u: number, h: number) => {
      const x = 0.526 + 0.332 * t + 0.027 * u;
      const z = -2.257 + 0.074 * t + 0.223 * t * t + (0.091 + 0.143 * t) * u;
      return top(sign * x, z, h);
    };
    s.black.grid(
      samples(22).map((t) => [lens(t, 0, 0.012), lens(t, 0.5, 0.012), lens(t, 1, 0.012)]),
    );
    for (const u of [0.055, 0.56])
      s.white.grid(
        samples(18).map((t) => {
          const q = t * 0.927 + (u > 0.5 ? 0.065 : 0.015);
          return [lens(q, u, 0.018), lens(q, u + 0.325 - 0.064 * t, 0.019)];
        }),
      );
    const tail = (x: number, y: number, depth = 0): Point => [
      sign * x,
      y,
      2.304 - Math.max(0, x - 0.755) * 0.486 + depth,
    ];
    s.black.grid([
      [
        tail(0, 0.641),
        tail(0.396, 0.612),
        tail(0.755, 0.625),
        tail(0.798, 0.63),
        tail(0.929, 0.762),
      ],
      [
        tail(0, 0.738),
        tail(0.396, 0.751),
        tail(0.755, 0.797),
        tail(0.798, 0.798),
        tail(0.929, 0.788),
      ],
    ]);
    s.rear.grid([
      [
        tail(0, 0.708, 0.008),
        tail(0.435, 0.712, 0.008),
        tail(0.71, 0.758, 0.008),
        tail(0.902, 0.749, 0.008),
      ],
      [
        tail(0, 0.724, 0.008),
        tail(0.435, 0.735, 0.008),
        tail(0.71, 0.78, 0.008),
        tail(0.902, 0.771, 0.008),
      ],
    ]);
    s.rear.grid([
      [tail(0.899, 0.769, 0.009), tail(0.772, 0.652, 0.013), tail(0.503, 0.65, 0.009)],
      [tail(0.854, 0.753, 0.01), tail(0.752, 0.679, 0.013), tail(0.526, 0.672, 0.009)],
    ]);
    s.brake.grid([
      [tail(0.448, 0.665, 0.009), tail(0.706, 0.7, 0.009), tail(0.804, 0.701, 0.009)],
      [tail(0.422, 0.696, 0.009), tail(0.706, 0.742, 0.009), tail(0.855, 0.737, 0.009)],
    ]);
  }
  s.brake.grid([
    [
      [-0.206, 0.762, 2.291],
      [0.206, 0.762, 2.291],
    ],
    [
      [-0.206, 0.782, 2.291],
      [0.206, 0.782, 2.291],
    ],
  ]);
}
