import type { Campus } from "./campus";
import { road, terrainHeight } from "./relief";
import { deckCenter, lookout } from "./yanwu-ramps";
import type { Outline } from "./geography";

// A constant viaduct elevation left the short garden bridges hanging five
// metres above the path and the hillside walk buried in the terrain. Keep
// the surveyed lines. Only the open ends of high spans descend to grade.
export function walkway(c: Campus, id: number, width: number, path: Outline) {
  const approach = width >= 3,
    w = approach ? 2.4 : width;
  const decks = c.game.bridges!;
  const view = lookout(id),
    crossing = id === 300926349;
  const name = approach
    ? "高架桥"
    : view
      ? "演武大桥观景步道"
      : crossing
        ? "人行天桥"
        : id === 1240889848
          ? "山间栈道"
          : "南普陀步桥";
  const high = deckCenter(id) + 0.68;
  // The two arms of the pedestrian crossing double back on themselves
  // at the junctions. Build each approach once and connect the crossbar.
  if (approach) {
    // Four outlying viaducts stop at the map cut. A short foot ramp
    // beyond either end connects the existing slab to the playable terrain.
    for (const p of [path, path.slice().reverse()]) {
      const [x, z] = p[0]!,
        [a, b] = p[1]!;
      const scale = 16 / Math.hypot(x - a, z - b);
      build(
        [
          [x, z],
          [x + (x - a) * scale, z + (z - b) * scale],
        ],
        false,
        true,
      );
    }
  } else if (crossing) {
    const [a, b, c, d, e, f] = path;
    build([a!, c!, b!], true, false);
    build([c!, d!], false, false);
    build([e!, d!, f!], false, true);
  } else build(path, !view || id === 1178645233, id !== 1178645233);

  function build(path: Outline, start: boolean, finish: boolean) {
    const lengths = path.slice(1).map(([x, z], i) => Math.hypot(x - path[i]![0], z - path[i]![1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    const first = terrainHeight(...path[0]!) + 0.035,
      last = terrainHeight(...path.at(-1)!) + 0.035;
    const run = crossing ? 23 : 13;
    function level(x: number, z: number, s: number) {
      const ground = terrainHeight(x, z) + 0.035;
      if (!crossing && !view && !approach)
        return ground + (id === 1240889848 ? 0.5 : 0.33) * Math.min(1, s / 3, (total - s) / 3);
      const ramp =
        high -
        Math.max(
          start ? (high - first) * Math.max(0, 1 - s / run) : 0,
          finish ? (high - last) * Math.max(0, 1 - (total - s) / run) : 0,
          0,
        );
      return Math.max(ground, ramp);
    }

    let station = 0,
      pier = 6;
    c.base = 0;
    for (let i = 0; i < lengths.length; i++) {
      const [x, z] = path[i]!,
        [u, v] = path[i + 1]!;
      const len = lengths[i]!,
        tx = (u - x) / len,
        tz = (v - z) / len;
      const count = Math.ceil(len / (view || crossing || approach ? 4 : 1));
      for (let k = 0; k < count; k++) {
        const a = k === 0 && i === 0 && !start ? -0.45 : (len * k) / count;
        const b =
          k + 1 === count && i + 1 === lengths.length && !finish
            ? len + 0.45
            : (len * (k + 1)) / count;
        const y = level(x + tx * a, z + tz * a, station + a),
          top = level(x + tx * b, z + tz * b, station + b);
        const step = b - a,
          rise = top - y,
          angle = Math.atan2(rise, step);
        const extent = Math.hypot(step, rise),
          mid = (a + b) / 2;
        const px = x + tx * mid,
          pz = z + tz * mid,
          h = (y + top) / 2;
        const entry = (start && station + a < 1) || (finish && total - station - b < 1);
        // Keep the slab top on the contact line when pitching a box about its centre.
        c.place(px, pz, Math.atan2(-tz, tx));
        function slab(dy: number, side: number, depth: number, width: number, tint: string) {
          c.box(
            -Math.sin(angle) * dy,
            h + Math.cos(angle) * dy,
            side,
            extent + 0.035,
            depth,
            width,
            tint,
            0,
            angle,
          );
        }
        slab(-0.16, 0, 0.32, w, "#bcbcb4");
        const at = (d: number, height: number, side: number): [number, number, number] => [
          x + tx * d - (tz * side * w) / 2,
          height,
          z + tz * d + (tx * side * w) / 2,
        ];
        decks.add(id, name, at(a, y, -1), at(a, y, 1), at(b, top, -1), at(b, top, 1), entry);
        // Leave the side of the through path open at a T junction.
        for (const sign of [-1, 1]) {
          const side = sign * (w / 2 - 0.075);
          const junction =
            id === 488970153 && sign === 1
              ? road(488970155)[0]
              : crossing && (start || finish) && sign === 1
                ? path[1]
                : undefined;
          if (junction && Math.hypot(px - junction[0], pz - junction[1]) < 3.5) continue;
          slab(0.13, side, 0.26, 0.15, "#d7d2c4");
          slab(0.95, side, 0.085, 0.11, "#777f7f");
          c.box(0, h + 0.57, side, 0.08, 0.78, 0.08, "#777f7f");
        }
        if (station + mid >= pier && h - terrainHeight(px, pz) > 1) {
          const base = terrainHeight(px, pz) - 0.35;
          c.box(0, (base + h) / 2 - 0.09, 0, 0.58, h - base - 0.18, 0.81, "#b7b9b4");
          pier = station + mid + 21;
        }
      }
      station += len;
    }
    c.place();
    c.base = undefined;
  }
}
