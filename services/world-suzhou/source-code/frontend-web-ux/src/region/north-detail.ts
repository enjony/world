import { Bark, Grass } from "../finishes";
import { transform, type Point, type Vec } from "../geography";
import type { Batch } from "../mesh";

export function rectangle(x: number, z: number, angle: number, width: number, depth: number) {
  const u = width / 2,
    v = depth / 2;
  return [
    [-u, -v],
    [u, -v],
    [u, v],
    [-u, v],
  ].map(([a, b]): Point => transform(x, z, angle, a!, b!));
}

// Hand-drawn centre lines on a nine-unit sign grid, read left to right, top to bottom.
// Stroke pairs share one mesh with the building, independent of system CJK fonts.
const letters = {
  苏: "0191 3032 6062 14746959 42453709 1507 8597",
  州: "0316 20261509 3345 5058 6375 8089",
  北: "0333 3039 0836 6068849896 9164",
  站: "2120 0343 1417 4337 0847 6064 6292 5494985854",
  博: "0333 1019 4191 6065 8091 45429295 4393 4494 3696 757969 4758",
  物: "1104 1333 2029 0735 504233 42928879 624536 725738",
  馆: "1003 113123 232937 6071 42419192 5359 53838555 56969959",
  西: "0191 31352617 616587 1393981813",
};

export function inscription(
  b: Batch,
  text: (keyof typeof letters)[],
  centre: Vec,
  angle: number,
  size: number,
  advance: number,
  color: number,
  stroke: number,
) {
  writeGlyphs(
    b,
    text.map((ch) => letters[ch]),
    centre,
    angle,
    size,
    advance,
    color,
    stroke,
  );
}

export function writeGlyphs(
  b: Batch,
  paths: readonly string[],
  centre: Vec,
  angle: number,
  size: number,
  advance: number,
  color: number,
  stroke: number,
) {
  const [x, y, z] = centre;
  paths.forEach((glyph, k) => {
    const at = (path: string, i: number): Vec => {
      const u = (k - (paths.length - 1) / 2) * advance + ((+path[i]! - 4.5) * size) / 9;
      return [x + u * Math.cos(angle), y + size * (1 - +path[i + 1]! / 9), z + u * Math.sin(angle)];
    };
    for (const p of glyph.split(" "))
      for (let i = 2; i < p.length; i += 2) {
        b.beam(at(p, i - 2), at(p, i), stroke, stroke, color);
      }
  });
}

// A spreading garden tree. Raised, irregular boughs frame the view without
// filling the eye-level sightline or requiring an atlas or alpha draw.
export function gardenTree(b: Batch, x: number, z: number, height: number, pine = false) {
  const old = b.surface;
  b.surface = Bark;
  b.pole(x, 0, z, height * 0.024, height * 0.81, 0x65513e, 8, height * 0.011);
  for (let i = 0; i < 6; i++) {
    const phase = i * 2.4 + Math.abs(x % 3);
    const arm = i === 5 ? 0 : height * (0.21 - i * 0.018);
    const a = x + Math.cos(phase) * arm,
      c = z + Math.sin(phase) * arm;
    const y = height * (0.51 + i * 0.064);
    b.surface = Bark;
    b.beam([x, y - height * 0.17, z], [a, y, c], height * 0.027, height * 0.026, 0x66503a);
    b.surface = Grass;
    const high = pine ? height * 0.104 : height * 0.181;
    const spread = height * (pine ? 0.247 : 0.201);
    const point = (j: number, t: number): Vec => {
      const u = phase + (j * Math.PI) / 4;
      const radius = spread * (1 + 0.117 * Math.cos(u * 3.1 + i)) * (t === 0 ? 1 : 0.72);
      return [
        a + Math.cos(u) * radius,
        y + high * (t + 0.175 * Math.sin(3 * u)),
        c + Math.sin(u) * radius * 0.92,
      ];
    };
    const light = pine ? 0x59723f : 0x7c934a;
    for (let j = 0; j < 8; j++) {
      const u = point(j, 0),
        v = point(j + 1, 0),
        p = point(j, 0.73),
        q = point(j + 1, 0.73);
      b.tri(u, v, [a, y - high * 0.49, c], pine ? 0x344730 : 0x49623a);
      b.quad(v, u, p, q, light, pine ? 0x3b5639 : 0x547342);
      b.tri(q, p, [a, y + high, c], light);
    }
  }
  b.surface = old;
}
