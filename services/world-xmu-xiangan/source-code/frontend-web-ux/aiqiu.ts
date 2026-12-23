import * as T from "three";

// Local metres. The z19 roof spans a raised brick hall and a glazed podium.
export function aiqiu(x: number, z: number, add: (g: T.BufferGeometry, color: string) => void) {
  function box(
    u: number,
    v: number,
    w: number,
    d: number,
    y: number,
    h: number,
    color: string,
    angle = 0,
  ) {
    add(new T.BoxGeometry(w, h, d).rotateY(angle).translate(x + u, y + h / 2, z + v), color);
  }
  box(0, 0, 84, 88, 0, 4.8, "dbd6cd");
  box(0, 0, 85, 89, 4.8, 0.25, "e8e0d3");
  box(0, 0, 68, 72, 5.05, 11.6, "a9503e");
  for (const side of [-1, 1]) {
    // Dark brick spandrel, precast edge and repeated window mullions.
    box(0, side * 44.18, 83.8, 0.26, 4.15, 0.64, "964633");
    box(side * 42.18, 0, 0.26, 87.8, 4.15, 0.64, "964633");
    for (let i = -9; i <= 9; i++) {
      box(i * 4.25, side * 44.2, 0.14, 0.16, 0.25, 3.9, "e8e0d3");
      box(side * 42.2, i * 4.4, 0.16, 0.14, 0.25, 3.9, "e8e0d3");
    }
    for (let i = -6; i <= 6; i++) {
      for (const offset of [-1, 1])
        box(side * 34.22, i * 4.35 + offset, 0.17, 0.09, 5.1, 10.25, "b4c0be");
    }
    for (let i = -10; i <= 10; i++) {
      if (Math.abs(i) >= 3) box(i * 4, side * 44.35, 0.08, 0.1, 5.05, 0.88, "65747b");
      if (Math.abs(i) < 4 || Math.abs(i) > 7)
        box(side * 42.35, i * 4, 0.1, 0.08, 5.05, 0.88, "65747b");
    }
    for (const edge of [-1, 1]) {
      box(edge * 26.5, side * 44.35, 30, 0.12, 5.9, 0.1, "65747b");
      box(side * 42.35, edge * 36, 0.12, 14, 5.9, 0.1, "65747b");
    }
    box(side * 42.35, 0, 0.12, 30, 5.9, 0.1, "65747b");
  }
  // Jointed terrace bands frame the brick hall.
  for (const sign of [-1, 1]) {
    for (let i = -10; i <= 10; i++) {
      box(i * 4, 40.5 * sign, 0.055, 7.4, 5.05, 0.02, "bbb7b2");
      box(38.5 * sign, i * 3.6, 7.4, 0.055, 5.05, 0.02, "bbb7b2");
    }
    for (const v of [-22, 22]) {
      for (const edge of [-1, 1]) {
        const rail = new T.BoxGeometry(11.4, 0.32, 0.48)
          .rotateZ(-sign * Math.atan2(5.05, 10.2))
          .translate(x + sign * 47.45, 3.15, z + v + edge * 6);
        add(rail, "e8e0d3");
      }
    }
    for (const edge of [-1, 1])
      add(
        new T.BoxGeometry(0.48, 0.32, 11.4)
          .rotateX(sign * Math.atan2(5.05, 10.2))
          .translate(x + edge * 10.5, 3.15, z + sign * 49.45),
        "e8e0d3",
      );
  }
  for (const side of [-1, 1]) {
    for (let i = -9; i <= 9; i++) {
      box(i * 4.25, 44 * side, 3.82, 0.28, 0.25, 4.15, "52717a");
      box(42 * side, i * 4.4, 0.28, 3.98, 0.25, 4.15, "52717a");
    }
    for (let i = -6; i <= 6; i++) {
      box(34 * side, i * 4.35, 0.3, 4.15, 5.05, 10.4, "476472");
      box(34.25 * side, i * 4.35 - 2.12, 0.55, 0.32, 5.05, 11.6, "e9e2d2");
      box(34.28 * side, i * 4.35, 0.38, 0.1, 5.05, 10.4, "b4c0be");
    }
    for (const y of [8.6, 12.4, 15.6]) box(34.3 * side, 0, 0.42, 57, y, 0.22, "e9e2d2");
    box(0, 36 * side, 22, 0.48, 5.05, 5.8, "476472");
    for (let i = -5; i <= 5; i++) box(i * 2, 36.3 * side, 0.16, 0.26, 5.05, 5.9, "e9e2d2");
    box(0, 37 * side, 23, 2, 11, 0.3, "e9e2d2");
    for (let i = 0; i < 30; i++) {
      const h = (5.05 * (30 - i)) / 30;
      box(0, side * (44.5 + i * 0.34), 21, 0.35, 0, h, "bcb4a6");
      for (const v of [-22, 22]) box(side * (42.5 + i * 0.34), v, 0.35, 12, 0, h, "bcb4a6");
    }
    box(0, side * 37.7, 72, 0.42, 16.5, 0.85, "dad9dc");
    box(side * 35.8, 0, 0.42, 75.4, 16.5, 0.85, "dad9dc");
  }
  // Longitudinal vault, with two folded panels above the south elevation.
  const crown = (u: number, v: number) =>
    17.3 + (1 - (u / 36) ** 2) * (7 + 4 * Math.max(0, v / 38));
  const vertices: number[] = [],
    indices: number[] = [],
    uv: number[] = [];
  for (let j = 0; j <= 24; j++)
    for (let i = 0; i <= 36; i++) {
      const u = i * 2 - 36,
        v = ((j - 12) * 38) / 12;
      vertices.push(x + u, crown(u, v), z + v);
      uv.push(i / 3, j / 3);
      const k = j * 37 + i;
      if (i && j) indices.push(k - 38, k - 1, k, k - 38, k, k - 37);
    }
  const roof = new T.BufferGeometry();
  roof.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  roof.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  roof.setIndex(indices);
  roof.computeVertexNormals();
  add(roof, "abadb5");
  // Raised triangular clerestory narrows into the crown toward the north.
  const light = new T.BufferGeometry();
  const strip: number[] = [],
    faces: number[] = [],
    tex: number[] = [];
  for (let j = 0; j <= 18; j++) {
    const v = -18 + (56 * j) / 18;
    const half = 0.25 + (12 * j) / 18;
    for (const sign of [-1, 0, 1]) {
      const u = sign * half;
      strip.push(x + u, crown(u, v) + 0.24 + ((sign === 0 ? 1.4 : 0) * j) / 18, z + v);
      tex.push((sign + 1) / 2, j / 18);
    }
    if (j) for (const k of [j * 3, j * 3 + 1]) faces.push(k - 3, k, k + 1, k - 3, k + 1, k - 2);
  }
  light.setAttribute("position", new T.Float32BufferAttribute(strip, 3));
  light.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  light.setIndex(faces);
  light.computeVertexNormals();
  add(light, "c4c6d0");
  for (let i = -35; i <= 35; i += 2) {
    for (const side of [-1, 1])
      box(i, 37.4 * side, 2, 0.4, 16.65, crown(i, 38 * side) - 16.65, "989ba4");
    const rise = crown(i, 38) - crown(i, 0);
    add(
      new T.BoxGeometry(0.075, 0.12, Math.hypot(38, rise))
        .rotateX(-Math.atan2(rise, 38))
        .translate(x + i, crown(i, 19) + 0.04, z + 19),
      "c2c3cb",
    );
  }
}
