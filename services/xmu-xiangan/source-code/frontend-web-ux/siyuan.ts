import * as T from "three";

// map2409: tilted oval with two smaller western volumes. Heights are estimates.
export function siyuan(x: number, z: number, emit: (g: T.BufferGeometry, color: string) => void) {
  const stone = "efe0c1",
    tile = "ab5035",
    glass = "496877";
  function oval(u: number, v: number, a: number, b: number, angle: number, floors: number) {
    function place(g: T.BufferGeometry, color: string) {
      emit(g.rotateY(angle).translate(x + u, 0, z + v), color);
    }
    function layer(y: number, h: number, overhang: number, color: string, top = 1) {
      place(
        new T.CylinderGeometry(top, 1, h, 64)
          .scale(a + overhang, 1, b + overhang)
          .translate(0, y + h / 2, 0),
        color,
      );
    }
    for (let i = 0; i < floors; i++) {
      layer(i * 4.5, 1.15, 0, stone);
      layer(i * 4.5 + 1.15, 2.85, -0.12, glass);
      layer(i * 4.5 + 4, 0.5, 0.45, stone);
    }
    const h = floors * 4.5;
    const bays = floors === 3 ? 40 : 16;
    for (let i = 0; i < bays; i++) {
      const t = (2 * Math.PI * i) / bays;
      place(
        new T.BoxGeometry(0.52, h, 0.52).translate(a * Math.cos(t), h / 2, b * Math.sin(t)),
        stone,
      );
    }
    layer(h, 0.32, 0.95, stone);
    layer(h + 0.32, 2, 0.9, tile, 0.71);
    place(
      new T.CylinderGeometry(1, 1, 0.16, 64)
        .scale((a + 0.9) * 0.71, 1, (b + 0.9) * 0.71)
        .translate(0, h + 2.4, 0),
      "d9cfb9",
    );
  }
  oval(15, -4, 26, 34, 0.38, 3);
  oval(-30, -30, 9, 12, -0.8, 2);
  oval(-19, 32, 9, 12, 0.32, 2);
  for (const side of [-1, 1]) {
    const g = new T.BoxGeometry(27, 4, 5).rotateY(side * 0.54).translate(x - 15, 2, z + side * 23);
    emit(g, stone);
    emit(
      new T.BoxGeometry(28, 0.45, 5.8).rotateY(side * 0.54).translate(x - 15, 4.22, z + side * 23),
      tile,
    );
  }
}
