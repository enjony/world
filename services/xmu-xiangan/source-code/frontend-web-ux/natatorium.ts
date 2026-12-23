import * as T from "three";

// XA 383143. The two vaults share their west wall and have a recessed east joint.
export function natatorium(
  x: number,
  z: number,
  add: (g: T.BufferGeometry, color: string) => void,
) {
  function box(u: number, v: number, w: number, d: number, y: number, h: number, c: string) {
    add(new T.BoxGeometry(w, h, d).translate(x + u, y + h / 2, z + v), c);
  }
  const stone = "e1ded6",
    glass = "486d7a",
    brick = "ad5746";
  const height = (u: number) => 14 + 5 * (1 - (u / 41) ** 2);
  function panel(a: number, b: number, start: number, end: number, lift: number, color: string) {
    const g = new T.PlaneGeometry(b - a, end - start, Math.ceil((b - a) / 2), 1).rotateX(
      -Math.PI / 2,
    );
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + (a + b) / 2;
      p.setXYZ(i, x + u, height(u) + lift, z + p.getZ(i) + (start + end) / 2);
    }
    g.computeVertexNormals();
    add(g, color);
  }
  for (const [start, end, bays] of [
    [-70, -25, 3],
    [-20, 70, 6],
  ]) {
    const mid = (start + end) / 2;
    box(0, mid, 78, end - start, 0, 13.8, brick);
    box(0, mid, 79, end - start + 1, 0, 0.7, stone);
    panel(-41, 41, start - 1, end + 1, 0, "a3a6ae");
    for (let u = -40; u < 41; u += 2) box(u, mid, 0.09, end - start + 2, height(u), 0.11, "c3c6ca");
    for (const edge of [start, end]) {
      for (let u = -40; u <= 40; u += 2) box(u, edge, 2, 0.45, 13.75, height(u) - 13.75, "999ca4");
      box(0, edge, 78, 0.7, 13.3, 0.48, stone);
    }
    for (let j = 0; j < bays; j++) {
      const v = start + 7.5 + j * 15;
      for (const s of [-1, 1]) {
        box(s * 39, v, 0.4, 4.2, 1, 12, glass);
        for (const k of [-2, 0, 2]) box(s * 39.3, v + k, 0.35, 0.24, 0, 13.7, stone);
        for (let k = 1; k < 6; k++) box(s * 39.3, v, 0.28, 4.2, k * 2.2, 0.14, stone);
        for (let k = 0; k < 6; k++) {
          const a = 1 + k * 4.6;
          for (let l = -1; l <= 1; l++)
            panel(
              s > 0 ? a : -a - 4.25,
              s > 0 ? a + 4.25 : -a,
              v + l * 3 - 1.32,
              v + l * 3 + 1.32,
              0.24,
              s > 0 ? "75adbc" : "96d5de",
            );
        }
      }
    }
  }
  box(-21, -22.5, 36, 5, 0, 11, glass);
  // South entrance clerestory, estimated from the campus gallery frontal view.
  box(0, 70.3, 78, 0.6, 11.24, 0.42, stone);
  for (let i = -3; i <= 3; i++) {
    box(i * 11, 70.11, 8, 0.22, 11.8, 1.3, "273d47");
    for (let j = -2; j <= 2; j++)
      box(i * 11 + j * 1.5, 70.25, 0.09, 0.1, 11.8, 1.3, "394348");
  }
  for (const s of [-1, 1]) {
    box(0, s * 70, 18, 0.8, 0, 10, glass);
    for (let i = -4; i <= 4; i++) box(i * 2, s * 70.45, 0.18, 0.3, 0, 10, stone);
    for (const y of [3, 6, 9.8]) box(0, s * 70.5, 18, 0.3, y, 0.2, stone);
    for (const edge of [-1, 1]) box(edge * 9.5, s * 70.5, 1, 1.5, 0, 11, stone);
  }
}
