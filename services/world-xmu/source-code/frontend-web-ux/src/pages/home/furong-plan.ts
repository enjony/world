export const furongHouses = [
  // First and third halls present their arcades to opposite sides of the lake.
  [-570.5, -90.6, Math.PI + 0.19, 117.6, 12.6],
  [-467.6, -251.4, -1.391, 127.4, 13.6],
  [-529.9, -389.1, -0.372, 101.2, 14.1],
  [-413.1, -136.7, -1.22, 100.2, 15.5],
] as const;

// Share the schedule with the optional arcade fittings.
export function arcadeBays(width: number) {
  const section = (width - 33) / 2;
  const count = Math.round(section / 3.83);
  return { count, bay: section / count };
}

// The central doors belong to the residences. Reach each public arcade
// through the garden, in the middle of a clear bay at either end.
export const hallLots = [154987227, 154987221, 156166982, 154987217];
const hallKeys = ["b382470", "b382474", "b382487", "b382476"];
export function gardenGates(width: number) {
  const { count, bay } = arcadeBays(width);
  return [5.5 + 1.5 * bay, 5.5 + (count - 1.5) * bay] as const;
}
export function arcadeVisit(key: string) {
  const i = hallKeys.indexOf(key);
  if (i < 0) return;
  const [x, z, a, w, d] = furongHouses[i]!;
  const c = Math.cos(a),
    s = Math.sin(a),
    u = gardenGates(w)[0];
  const at = (v: number) => [x + c * u + s * v, z - s * u + c * v];
  const name = "芙蓉" + (i + 1);
  return {
    walk: at(d / 2 + 4.45),
    look: at(d / 2 - 1),
    pitch: -0.036,
    access: {
      label: "可走连廊",
      hint: "上台阶后沿右侧柱廊走，在另一端下楼回到花园。宿舍正门关闭。",
    },
    aliases: [name + "连廊", name + "号楼连廊", "芙蓉楼群底部连廊", "芙蓉楼群拱廊"],
  };
}
