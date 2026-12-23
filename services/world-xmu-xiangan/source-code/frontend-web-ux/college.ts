import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function collegeParts(name: string, rotation: number) {
  function put(color: string, g: T.BufferGeometry, target: Map<string, T.BufferGeometry[]>) {
    if (!target.has(color)) target.set(color, []);
    target.get(color)!.push(g);
  }
  const parts = new Map<string, T.BufferGeometry[]>();
  const awnings: T.BufferGeometry[] = [];
  function block(x: number, z: number, w: number, d: number, y: number, h: number, c: string) {
    put(c, new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), parts);
  }
  const span = rotation ? 132 : 77,
    offset = name === "Xuewu" ? 37 : rotation ? 34 : 56;
  const ivory = "e7e0d5";
  function range(x: number, z: number, w: number, d: number, h: number) {
    block(x, z, w, d, 0, h, ivory);
    block(x, z, w + 0.9, d + 0.9, h, 0.45, "faf1da");
    const a = w / 2 + 0.65,
      b = d / 2 + 0.65,
      r = Math.max(0.1, a - b),
      s = Math.max(0.1, b - a);
    const roof = new T.BufferGeometry();
    roof.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [-a, 0, -b, a, 0, -b, a, 0, b, -a, 0, b, -r, 4, -s, r, 4, -s, r, 4, s, -r, 4, s],
        3,
      ),
    );
    roof.setIndex([
      0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0, 4, 7, 6, 4, 6, 5,
    ]);
    roof.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        [0, 0, 1, 0, 1, 1, 0, 1, 0.2, 0.3, 0.8, 0.3, 0.8, 0.7, 0.2, 0.7],
        2,
      ),
    );
    roof.computeVertexNormals();
    put("ab482f", roof.translate(x, h + 0.45, z), parts);
    block(x, z, 2 * r + 0.4, 2 * s + 0.4, h + 4.4, 0.2, "e7ad83");
    for (const side of [-1, 1]) {
      for (let floor = 0; floor < 4; floor++) {
        const sill = 1 + (floor * h) / 4;
        block(x, z + (side * d) / 2, w - 1, 0.25, sill, 2.35, "476571");
        block(x + (side * w) / 2, z, 0.25, d - 1, sill, 2.35, "476571");
      }
      for (let i = 1; i < Math.round(w / 3.4); i++)
        block(
          x - w / 2 + (i * w) / Math.round(w / 3.4),
          z + (side * d) / 2,
          0.72,
          0.42,
          0,
          h,
          ivory,
        );
      for (let i = 1; i < Math.round(d / 3.4); i++)
        block(
          x + (side * w) / 2,
          z - d / 2 + (i * d) / Math.round(d / 3.4),
          0.42,
          0.72,
          0,
          h,
          ivory,
        );
    }
  }
  for (const side of [-1, 1]) {
    range(0, side * offset, span, rotation ? 13 : 18, rotation ? 17 : 20);
    range(0, side * (rotation ? 10 : 13), span - 8, rotation ? 10 : 14, rotation ? 17 : 20);
    if (name === "Kunluan")
      for (let i = -3; i <= 3; i++) {
        put(
          "657785",
          new T.BoxGeometry(2.3, 0.24, 4)
            .rotateX(side * 0.61)
            .translate(i * 9, 20.05, side * 12.25),
          parts,
        );
      }
    for (const edge of [-1, 1]) {
      range(edge * (span / 2 - 6), side * (offset - 4), 13, rotation ? 20 : 25, rotation ? 17 : 20);
      const gap = offset - 14 - 15;
      if (gap > 0.2) {
        const z = side * (15 + gap / 2);
        const width = rotation ? 9 : 10;
        block(edge * (span / 2 - 7), z, width, gap, 4, 4, "cdc9bf");
        block(edge * (span / 2 - 7), z, width + 0.4, gap, 8, 0.35, "989b9f");
        if (!rotation) {
          for (const sign of [-1, 1]) {
            const x = edge * (span / 2 - 7) + (sign * width) / 2;
            block(x, z, 0.3, gap - 1, 4.6, 2.6, "476571");
            for (let j = -3; j <= 3; j++) {
              block(x, z + j * 3.6, 0.5, 0.55, 0, 8, ivory);
              put(
                ivory,
                new T.TorusGeometry(1.62, 0.2, 6, 16, Math.PI)
                  .rotateY(Math.PI / 2)
                  .translate(x, 2.36, z + j * 3.6 + 1.8),
                parts,
              );
            }
          }
        }
      }
    }
    if (rotation) {
      block(side * (span / 2 - 10), 0, 13, 10, 0, 16.9, ivory);
      block(side * (span / 2 - 10), 0, 14, 10, 16.9, 0.5, "989b9f");
    }
    if (!rotation) {
      range(side * 32, 0, 14, 39, 20);
      block(side * 39, 0, 2.2, 12, 0, 18, ivory);
      block(side * 40, 0, 0.4, 7, 1, 12, "476571");
      // Low courtyard arcades along the transverse classroom wings.
      for (const row of [21, 45]) {
        block(0, side * row, span - 16, 4, 4, 0.45, "cdc9bf");
        for (let x = -30; x <= 30; x += 5) block(x, side * row, 0.52, 0.52, 0, 4, ivory);
      }
    }
    if (rotation) {
      const face = side * (span / 2 - 3);
      block(face, 0, 1.5, 12, 0, 18, ivory);
      block(face + side * 0.8, 0, 0.3, 8, 0, 13, "476571");
      for (let i = -3; i <= 3; i++) block(face + side * 1.05, i * 1.15, 0.36, 0.2, 0, 13, "cdc9bf");
      awnings.push(new T.BoxGeometry(4, 0.4, 11).translate(face + side * 2, 4.2, 0));
    }
  }
  const entrance = rotation ? -1 : 1;
  block(0, entrance * (offset + 7), 13, 2, 0, 17, ivory);
  block(0, entrance * (offset + 8), 9, 0.32, 0, 11, "476571");
  for (let i = -3; i <= 3; i++)
    block(i * 1.32, entrance * (offset + 8.2), 0.14, 0.22, 0, 11, "cdc9bf");
  awnings.push(new T.BoxGeometry(12, 0.42, 4).translate(0, 4.21, entrance * (offset + 9)));
  const awning = new T.Mesh(
    mergeGeometries(awnings),
    new T.MeshStandardMaterial({ color: 0xfaf1da, name: "faf1da" }),
  );
  awning.name = name + "_EntranceCanopies";
  awning.castShadow = awning.receiveShadow = true;
  awning.userData.visualProxy = true;

  if (!rotation) {
    for (const side of [-1, 1]) {
      const z = side * (offset + 10);
      block(0, z, 16, 5, 0, 18, ivory);
      block(0, z + side * 2.55, 8, 0.25, 6, 9, "476571");
      for (let i = -2; i <= 2; i++) block(i * 1.7, z + side * 2.76, 0.25, 0.22, 6, 9, ivory);
      block(0, z + side * 2.55, 4, 0.25, 0, 3.2, "405e69");
      put(
        "405e69",
        new T.CircleGeometry(2, 20, 0, Math.PI).translate(0, 3.2, z + side * 2.7),
        parts,
      );
      put(
        "faf1da",
        new T.TorusGeometry(2.2, 0.27, 8, 24, Math.PI).translate(0, 3.2, z + side * 2.8),
        parts,
      );
      const triangle = new T.BufferGeometry();
      triangle.setAttribute(
        "position",
        new T.Float32BufferAttribute([-8, 18, 0, 8, 18, 0, 0, 24, 0], 3),
      );
      triangle.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      triangle.setIndex([0, 1, 2]);
      triangle.computeVertexNormals();
      put(ivory, triangle.translate(0, 0, z + side * 2.5), parts);
      for (const sign of [-1, 1]) {
        put(
          "ab482f",
          new T.BoxGeometry(10.4, 0.35, 10)
            .rotateZ(-sign * Math.atan(0.75))
            .translate(sign * 4, 21, z - side * 2.2),
          parts,
        );
        block(sign * 6, z + side * 2.65, 1.2, 0.55, 0, 18, "faf1da");
      }
    }
  }
  return { parts, awning };
}
