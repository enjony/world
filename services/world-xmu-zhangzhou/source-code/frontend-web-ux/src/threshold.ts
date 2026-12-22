import { Finish as F, Pieces, white, dark, trim } from "./kit";
import { gateZ } from "./survey";

const brass = 0xae7d49,
  copper = 0xa16d45,
  ceramic = 0xa85835,
  light = 0xe3cead,
  iron = 0x454448,
  steel = 0xb9b7b1;
const signs = [-1, 1] as const;
function capital(b: Pieces, x: number, z: number) {
  for (const s of signs) {
    const dx = x + s * 0.294;
    b.put("drum", dx, 3.64, z + 0.22, 0.528, 0.699, 0.528, light, F.Stone, 0, Math.PI / 2);
    b.put("drum", dx, 3.64, z + 0.579, 0.398, 0.1, 0.398, 0xbd9673, F.Stone, 0, Math.PI / 2);
    b.put("drum", dx, 3.64, z + 0.632, 0.215, 0.028, 0.215, 0xdac6a8, F.Stone, 0, Math.PI / 2);
    if (z > gateZ + 2) {
      b.tier(2);
      b.put("scroll", dx, 3.64, z + 0.66, 0.425, 0.418, 0.061, 0xf5d5ae, F.Stone, 0, 0, s * 0.54);
      b.tier(0);
    } else b.put("ring", dx, 3.64, z + 0.669, 0.161, 0.017, 0.161, light, F.Stone, 0, Math.PI / 2);
  }
  b.box(x, 3.96, z + 0.165, 1.32, 0.105, 0.936, 0xefdfbf);
  b.box(x, 3.86, z + 0.155, 1.16, 0.13, 0.95, 0xd8b493);
}
function planter(b: Pieces, x: number, z: number) {
  for (const s of signs) b.box(x + s * 0.714, 0.095, z, 0.35, 0.19, 1.35, 0x6d4636, F.Stone);
  b.put("plinth", x, 0.18, z, 2.16, 0.29, 1.32, ceramic, F.Stone);
  b.put("plinth", x, 0.442, z, 2.236, 0.352, 1.386, 0xb27152, F.Stone);
  for (const s of signs) {
    b.box(x + s * 1.05, 0.42, z, 0.156, 0.48, 1.44, ceramic, F.Stone, 0, 0, -0.14 * s);
    b.box(x, 0.45, z + s * 0.7, 2.24, 0.405, 0.095, 0xa2603b, F.Stone, 0, 0.116 * s);
    b.box(x, 0.45, z + s * 0.756, 1.61, 0.211, 0.018, 0xc48b5a, F.Stone);
  }
  b.put("slab", x, 0.662, z, 2.42, 0.16, 1.61, ceramic, F.Stone);
  b.box(x, 0.746, z, 2.13, 0.026, 1.38, 0x362418);
}
function fold(b: Pieces, s: number) {
  const fenceZ = 151.32;
  for (const dz of signs) {
    const z = fenceZ + dz * 0.37;
    b.box(s * 6.76, 0.22, z, 2.78, 0.087, 0.081, iron, F.Steel);
    for (let i = 0; i < 12; i++) {
      const x = s * (5.46 + i * 0.228);
      b.post(x, 0.865, z, 0.057, 1.47, steel);
      b.post(x, 0.142, z, 0.119, 0.22, dark);
      for (const k of signs) {
        b.box(x, 0.77, z + 0.049, 0.029, 1.03, 0.024, brass, F.Steel, 0, 0, k * 0.538);
        b.box(x, 1.678, z - k * 0.059, 0.054, 0.22, 0.048, steel, F.Steel, 0, -k * 0.39);
      }
      b.box(x, 1.88, fenceZ, 0.062, 0.053, 0.396, steel, F.Steel);
      b.box(x, 1.765, z * 0.43 + fenceZ * 0.57, 0.06, 0.05, 0.34, steel, F.Steel, 0, dz * 0.593);
      for (let j = 0; j <= 2; j++)
        b.put(
          "drum",
          x,
          0.333 + j * 0.453,
          z + 0.077,
          0.078,
          0.04,
          0.078,
          copper,
          F.Steel,
          0,
          Math.PI / 2,
        );
    }
  }
  const x = s * 5.46;
  b.put("plinth", x, 0.64, fenceZ, 0.46, 1.28, 1.12, 0xc47216, F.Paint);
  b.box(x, 0.21, fenceZ, 0.524, 0.419, 1.155, iron, F.Steel);
  b.box(x, 0.766, fenceZ + 0.581, 0.413, 1.041, 0.037, 0xf3bf35, F.Paint);
  for (let i = 0; i < 6; i++)
    b.box(
      x,
      0.315 + i * 0.164,
      fenceZ + 0.606,
      0.495,
      0.075,
      0.028,
      dark,
      F.Paint,
      0,
      0,
      -s * 0.623,
    );
  for (const d of signs)
    b.put(
      "drum",
      x,
      0.116,
      fenceZ + d * 0.441,
      0.194,
      0.396,
      0.194,
      dark,
      F.Timber,
      Math.PI / 2,
      Math.PI / 2,
    );
  b.put("drum", x, 0.917, fenceZ + 0.638, 0.335, 0.085, 0.335, 0xb5291a, F.Paint, 0, Math.PI / 2);
  b.put("drum", x, 0.917, fenceZ + 0.686, 0.278, 0.028, 0.278, white, F.Paint, 0, Math.PI / 2);
  b.box(x, 1.341, fenceZ, 0.491, 0.09, 1.153, iron, F.Steel);
  b.post(x, 1.48, fenceZ, 0.142, 0.22, 0xf9aa25, F.Lamp);
  // The single articulated arm pivots here when a visitor approaches.
  b.box(x - s * 0.151, 1.36, 151.22, 0.276, 0.336, 0.237, 0x34302e, F.Steel);
  b.put("drum", x - s * 0.16, 1.36, 151.335, 0.244, 0.054, 0.244, steel, F.Steel, 0, Math.PI / 2);
  b.box(x, 0.89, fenceZ - 0.595, 0.395, 0.804, 0.049, 0x584f45, F.Steel);
  for (let i = 0; i < 6; i++)
    b.box(x, 0.79 + i * 0.076, fenceZ - 0.635, 0.306, 0.023, 0.037, iron, F.Steel);
  b.box(x, 0.14, fenceZ, 0.584, 0.28, 1.18, 0x292930, F.Steel);
}
function parasol(b: Pieces) {
  const x = -8.29,
    z = 154.54;
  b.put("drum", x, 0.13, z, 1.06, 0.255, 1.06, 0xc46129, F.Paint);
  b.put("drum", x, 0.296, z, 0.71, 0.1, 0.71, 0xe9803d, F.Paint);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    b.box(
      x + Math.sin(a) * 0.524,
      0.135,
      z + Math.cos(a) * 0.524,
      0.136,
      0.205,
      0.035,
      white,
      F.Paint,
      a,
    );
  }
  b.post(x, 1.733, z, 0.055, 2.83, 0x684532);
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * Math.PI) / 5;
    b.box(
      x + Math.sin(a) * 0.346,
      0.298,
      z + Math.cos(a) * 0.346,
      0.114,
      0.104,
      0.038,
      white,
      F.Paint,
      a,
    );
  }
  b.put("cone", x, 3.152, z, 3.27, 0.527, 3.27, 0xf18a13, F.Paint);
  b.put("cone", x, 3.42, z, 0.724, 0.19, 0.724, 0xffcb37, F.Paint);
  b.post(x, 3.535, z, 0.076, 0.165, iron);
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    b.box(
      x + 0.81 * Math.sin(a),
      3.047,
      z + 0.81 * Math.cos(a),
      0.028,
      0.054,
      1.69,
      brass,
      F.Steel,
      a,
      0.277,
    );
    b.box(
      x + 1.599 * Math.sin(a),
      2.819,
      z + 1.599 * Math.cos(a),
      0.865,
      0.208,
      0.046,
      j % 2 ? 0xe87012 : 0xff9718,
      F.Paint,
      a,
    );
  }
}
export function threshold(b: Pieces) {
  b.frame();
  for (const s of signs) {
    const center = s * 11.68;
    b.put("slab", s * 16.61, 0.084, 149.99, 18.79, 0.168, 12.45, 0x827b72, F.Stone);
    b.box(center, 1.85, gateZ + 2.21, 3.393, 2.71, 0.184, 0x354549, F.Glazing);
    b.box(center, 1.01, gateZ + 2.36, 3.52, 1.341, 0.146, 0x766458, F.Stone);
    for (let i = 0; i < 7; i++)
      b.box(center, 0.573 + i * 0.169, gateZ + 2.47, 3.52, 0.019, 0.093, dark, F.Steel);
    for (const k of signs) {
      const x = center + 2.38 * k;
      capital(b, x, gateZ + 3.26);
      b.box(x, 3.875, gateZ, 1.163, 0.284, 7.321, 0xd7ae85, F.Stone);
      b.box(x, 3.679, gateZ, 0.862, 0.308, 6.87, copper, F.Stone);
      for (const q of signs) {
        const z = gateZ + q * 2.61;
        b.put("drum", x, 1.064, z, 1.94, 0.274, 1.94, 0x846141, F.Stone);
        b.put("drum", x, 1.22, z, 1.73, 0.111, 1.73, 0xcf9560, F.Stone);
        for (let n = 0; n < 3; n++)
          b.put(
            "drum",
            x,
            10.18 + n * 0.155,
            z,
            1.692 + n * 0.062,
            0.081,
            1.692 + n * 0.062,
            0xd5a772,
            F.Stone,
          );
        b.box(x, 10.959, z, 1.814, 0.166, 1.814, light, F.Stone);
      }
      b.box(center, 3.83, gateZ + k * 2.64, 6.37, 0.271, 1.29, light, F.Stone);
      b.box(center, 3.62, gateZ + k * 2.64, 5.742, 0.211, 0.94, 0xbb976b, F.Stone);
    }
    b.tier(1);
    for (let n = 0; n < 9; n++) capital(b, s * (16.1 + 3.5 * n), gateZ);
    for (let n = 0; n < 7; n++)
      b.box(center + (n - 3) * 0.471, 2.23, gateZ + 2.435, 0.041, 1.4, 0.033, 0x978476, F.Steel);
    b.box(center, 2.41, gateZ + 2.431, 3.42, 0.064, 0.097, 0x8c7658, F.Steel);
    for (const j of [-1, 1]) {
      b.box(center + j * 1.81, 2.18, gateZ + 2.47, 0.122, 2.89, 0.34, white, F.Steel);
      b.box(center + j * 1.06, 3.09, gateZ + 2.48, 0.138, 0.413, 0.48, brass, F.Steel);
      b.box(center + j * 1.06, 3.286, gateZ + 2.83, 0.129, 0.165, 0.39, iron, F.Steel);
      b.box(
        center + j * 1.06,
        3.006,
        gateZ + 2.858,
        0.425,
        0.23,
        0.366,
        0xece9d3,
        F.Paint,
        0,
        0.21,
      );
      b.put(
        "drum",
        center + j * 1.06,
        2.993,
        gateZ + 3.055,
        0.135,
        0.09,
        0.135,
        0x262b2a,
        F.Glazing,
        0,
        Math.PI / 2 + 0.21,
      );
    }
    b.box(center, 3.74, gateZ + 3.58, 3.92, 0.13, 0.16, iron, F.Steel);
    b.put(
      "drum",
      center,
      3.73,
      gateZ + 3.698,
      0.166,
      3.87,
      0.166,
      0xfff4de,
      F.Lamp,
      0,
      0,
      Math.PI / 2,
    );
    for (const q of [0, 1]) planter(b, s * (12.26 + q * 6.6), 154.45);
    fold(b, s);
    b.box(s * 6.62, 0.039, 151.32, 3.27, 0.078, 1.37, trim, F.Stone);
    b.tier(0);
  }
  parasol(b);
}
