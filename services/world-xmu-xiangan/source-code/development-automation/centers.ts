import sites from "../frontend-web-ux/sites.json";
export function centerTile(x: number, z: number) {
  const lng = 118.31119366 + (x + 85) / 99100,
    lat = 24.60570749 - (z - 65) / 110600;
  const u = Math.floor(
    (72016.22133340154 * lat + 66333.42591941124 * lng + 18232624.080229614) / 64,
  );
  const v = Math.floor(
    (-43416.041235740784 * lat + 39511.103516287694 * lng + 12474856.313347109) / 64,
  );
  return "19-" + u + "-" + v;
}
export const centers = new Set(
  sites
    .filter((t) => t.kind !== "park" && !/运动场|网球场|排球场|篮球场|学生广场/.test(t.name))
    .map((t) => centerTile(t.x, t.z)),
);
