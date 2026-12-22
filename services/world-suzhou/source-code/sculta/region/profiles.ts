// Sculta solids share a right-handed Z-up frame. GLB readback maps it
// back to east, elevation and south. All dimensions are in metres.
const num = (x: number) => Number(x.toFixed(4));
const point = (v: number[]) => "(" + v.map(num).join(",") + ")";
const points = (q: number[][]) => "[" + q.map(point).join(",") + "]";
export const xyz = (u: number, h: number, v: number) => [u, -v, h];
export function source() {
  const lines = ['units("m")'];
  function part(id: string, shape: string, c: number, metal = 0.28) {
    const rgb = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((s) => s / 255);
    lines.push(
      id +
        " = " +
        shape +
        ' | mat("' +
        id +
        '",color=' +
        point(rgb) +
        ",metallic=" +
        metal +
        ",roughness=0.33)",
    );
  }
  function floor(id: string, ring: number[][], lo: number, hi: number, c: number) {
    const q = ring.map(([u, v]) => [u!, -v!]);
    part(id, "extrude2d(" + points(q) + "," + lo + "," + hi + ")", c);
  }
  function elevation(
    id: string,
    ring: number[][],
    east: number,
    west: number,
    c: number,
    side = false,
  ) {
    part(
      id,
      "extrude2d(" +
        points(ring) +
        "," +
        num(east) +
        "," +
        num(west) +
        ") | rot(90,0," +
        (side ? 90 : 0) +
        ")",
      c,
    );
  }
  function sheet(id: string, rows: number[][][], depth: number, c: number) {
    part(id, "sheet([\n  " + rows.map(points).join(",\n  ") + "\n],t=" + depth + ")", c);
  }
  return { floor, elevation, sheet, finish: () => lines.join("\n") + "\n" };
}
