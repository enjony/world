import * as T from "three";
import { cockpit } from "./cockpit";
import {
  Parts,
  alloy,
  blue,
  graphite,
  ice,
  navy,
  orange,
  sides,
  white,
  type chassis,
} from "./bike-chassis";

type Bike = ReturnType<typeof chassis>;

function brake({ rim, rear, radius, width }: Bike["wheels"][number]) {
  const parts = new Parts();
  for (const s of sides) {
    parts.ring(orange, radius - 0.109, 0.007, width * 0.64 * s);
    parts.bar(alloy, [width * s, 0, 0], [(width + 0.048) * s, 0, 0], 0.039, 0.031, 8);
  }
  const disc = rear ? 0.068 : -0.058;
  parts.ring(alloy, 0.144, 0.019, disc);
  parts.ring(graphite, 0.106, 0.017, disc);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    parts.bar(
      graphite,
      [disc, 0.041 * Math.cos(a), 0.041 * Math.sin(a)],
      [disc, 0.141 * Math.cos(a), 0.141 * Math.sin(a)],
      0.012,
      0.009,
      6,
    );
    const y = 0.144 * Math.cos(a + 0.29),
      z = 0.144 * Math.sin(a + 0.29);
    parts.bar(navy, [disc - 0.02, y, z], [disc + 0.02, y, z], 0.007, 0.007, 6);
  }
  parts.build(rim);
}

function turbine({ pivot, fan }: Bike["wings"][number]) {
  const parts = new Parts();
  parts.panel(
    blue,
    [
      [1.43, 0.605],
      [1.59, 0.411],
      [1.81, 0.53],
      [2.38, 0.6],
      [2.18, 0.66],
    ],
    0.014,
    0.031,
    true,
  );
  parts.panel(
    orange,
    [
      [2.32, 0.16],
      [2.88, 0.389],
      [2.72, 0.584],
      [2.57, 0.62],
      [2.63, 0.411],
    ],
    0.062,
    0.04,
    true,
  );
  for (let i = 0; i < 3; i++) {
    const x = 1.24 + i * 0.133;
    parts.panel(
      i === 2 ? orange : blue,
      [
        [x, -0.11 + i * 0.065],
        [x + 0.077, -0.088 + i * 0.065],
        [x + 0.181, 0.23],
        [x + 0.125, 0.23],
      ],
      0.005,
      0.051,
      true,
    );
  }
  parts.bar(alloy, [0.79, 0.04, 0.12], [0.79, 0.066, 0.12], 0.39, 0.366, 32);
  parts.bar(navy, [0.79, 0, 0.12], [0.79, 0.068, 0.12], 0.35, 0.3, 32);
  parts.add(
    ice,
    new T.TorusGeometry(0.263, 0.015, 6, 32).rotateX(Math.PI / 2).translate(0.79, 0.079, 0.12),
  );
  parts.build(pivot);
  const blades = new Parts();
  blades.bar(blue, [0, 0, 0], [0, 0.055, 0], 0.093, 0.059);
  for (let i = 0; i < 10; i++)
    blades.add(
      alloy,
      new T.BoxGeometry(0.147, 0.013, 0.046)
        .rotateX(-0.39)
        .translate(0.157, 0.018, 0.047)
        .rotateY((i * Math.PI) / 5),
    );
  blades.build(fan);
}

// Refine the running assemblies in place, without resetting the rider,
// reattaching wheels or leaving extra draw calls on screen.
export function moto({ group, wheels, wings }: Bike) {
  const instruments = cockpit(group);
  for (const wheel of wheels) brake(wheel);
  for (const wing of wings) turbine(wing);
  const frame = new Parts();
  frame.bar(navy, [0, 1.036, -0.32], [0, 1.068, -0.32], 0.084, 0.069, 20);
  frame.bar(alloy, [0, 1.068, -0.32], [0, 1.074, -0.32], 0.048, 0.048, 18);
  for (const s of sides) {
    frame.bar(graphite, [s * 0.178, 1.095, -0.53], [s * 0.237, 1.095, -0.53], 0.043);
    frame.bar(orange, [s * 0.211, 1.133, -0.523], [s * 0.211, 1.14, -0.523], 0.017);
    frame.bar(ice, [s * 0.195, 1.094, -0.489], [s * 0.218, 1.094, -0.489], 0.006);
    frame.bar(alloy, [s * 0.206, 1.095, -0.56], [s * 0.377, 1.08, -0.59], 0.012, 0.008);
    frame.bar(blue, [s * 0.153, 1.014, -0.412], [s * 0.128, 0.881, -0.146], 0.022, 0.016);
    frame.panel(
      white,
      [
        [-0.526, 0.622],
        [-0.371, 0.634],
        [-0.205, 0.51],
        [-0.273, 0.393],
        [-0.056, 0.398],
        [-0.28, 0.216],
        [-0.424, 0.214],
        [-0.389, 0.42],
      ],
      0.036,
      s * 0.193,
    );
    frame.panel(
      navy,
      [
        [-0.444, 0.572],
        [-0.327, 0.553],
        [-0.29, 0.497],
        [-0.393, 0.505],
      ],
      0.011,
      s * 0.222,
    );
    frame.panel(
      blue,
      [
        [-0.37, 0.247],
        [-0.242, 0.329],
        [-0.179, 0.327],
        [-0.284, 0.248],
      ],
      0.009,
      s * 0.221,
    );
    for (let i = 0; i < 3; i++) {
      const z = -0.654 + 0.049 * i;
      frame.panel(
        white,
        [
          [z, 0.728],
          [z + 0.02, 0.728],
          [z + 0.067, 0.818],
          [z + 0.043, 0.818],
        ],
        0.011,
        s * (0.272 - i * 0.004),
      );
    }
    frame.bar(alloy, [s * 0.236, 0.475, 0.104], [s * 0.246, 0.475, 0.104], 0.071, 0.059, 10);
    frame.bar(navy, [s * 0.246, 0.475, 0.104], [s * 0.252, 0.475, 0.104], 0.043, 0.043, 8);
    frame.bar(orange, [s * 0.252, 0.475, 0.104], [s * 0.254, 0.475, 0.104], 0.026, 0.026, 8);
    frame.panel(
      alloy,
      [
        [0.113, 0.568],
        [0.239, 0.685],
        [0.451, 0.813],
        [0.228, 0.575],
      ],
      0.043,
      s * 0.172,
    );
    frame.bar(ice, [s * 0.192, 0.602, 0.178], [s * 0.192, 0.73, 0.344], 0.011, 0.008);
    frame.panel(
      white,
      [
        [0.478, 0.827],
        [0.686, 0.935],
        [1.045, 1.021],
        [0.93, 0.938],
        [0.676, 0.843],
      ],
      0.034,
      s * 0.227,
    );
    frame.bar(ice, [s * 0.268, 0.793, 0.597], [s * 0.259, 0.858, 0.874], 0.012, 0.006);
  }
  frame.build(group);
  return instruments;
}
