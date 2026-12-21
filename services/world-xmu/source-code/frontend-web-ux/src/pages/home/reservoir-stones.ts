import * as T from "three";
import { Campus, ridge } from "./campus";
import { stepsAtDam } from "./reservoir-path";
import { lakeLevel } from "./heightmap";

// An irregular boulder, with two parallel cut faces. Generate the grit and
// lettering here so no raster from a photograph is shipped in the game.
function granite(c: Campus, upper: boolean, reverse: boolean) {
  const surface = document.createElement("canvas");
  const size = c.high ? 768 : 384;
  surface.width = surface.height = size;
  const ctx = surface.getContext("2d")!;
  const pixels = ctx.createImageData(size, size);
  let seed = upper ? 721 : 1921;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const strength = (seed >>> 24) / 255;
    const tone = (upper ? 167 : 137) + (strength - 0.5) * 50 - (strength < 0.12 ? 48 : 0);
    pixels.data[i] = tone + 10;
    pixels.data[i + 1] = tone + 1;
    pixels.data[i + 2] = tone - (upper && reverse ? 8 : 14);
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.scale(size, size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const column = (text: string, x: number, y: number, step: number, font: number) => {
    ctx.font = "600 " + font * size + 'px "Kaiti SC","STKaiti","Songti SC",serif';
    ctx.save();
    ctx.scale(1 / size, 1 / size);
    for (const [i, ch] of [...text].entries()) {
      const px = x * size,
        py = (y + i * step) * size;
      ctx.fillStyle = "#f2c8a7";
      ctx.fillText(ch, px + 0.9, py + 1.4);
      ctx.fillStyle = "#a32a20";
      ctx.fillText(ch, px, py);
    }
    ctx.restore();
  };
  if (upper && !reverse) {
    column("思源谷", 0.436, 0.279, 0.211, 0.17);
    column("厦大七九外贸捐修", 0.627, 0.27, 0.052, 0.037);
  } else if (upper) {
    // Transcribe legible excerpts only.
    ["七九外贸学子", "庆贺母校九秩华诞", "佳境增色泽被后学", "勒石为纪", "厦门大学"].forEach(
      (line, j) => column(line, 0.651 - 0.076 * j, 0.284, 0.061, 0.049),
    );
  } else if (!reverse) {
    column("厦门大学水库题记", 0.71, 0.311, 0.064, 0.053);
    column("始建于一九二一年", 0.606, 0.312, 0.038, 0.032);
  }
  const texture = new T.CanvasTexture(surface);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return new T.MeshLambertMaterial({ map: texture });
}

function boulder(c: Campus, upper: boolean) {
  const w = upper ? 1.13 : 1.43,
    h = upper ? 1.43 : 1.01,
    d = upper ? 0.658 : 0.838;
  const g = new T.SphereGeometry(1, 48, 32);
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const irregular = 1 + 0.034 * Math.sin(5 * y + 3 * x) + 0.023 * Math.sin(7 * x - 5 * z);
    pos.setXYZ(
      i,
      w * (x * irregular * (1 - 0.17 * y) + 0.05 * y),
      h * (y * irregular + 0.69),
      d * Math.min(1, Math.max(-1, z * 1.42)),
    );
    uv.setXY(i, 0.5 + (z > 0 ? 1 : -1) * x * 0.49, 0.5 + y * 0.49);
  }
  const ix = g.index!;
  // SphereGeometry orders the positive-z hemisphere first on each ring.
  // Keep the grit continuous over the shoulders on both sides.
  const sets: number[][] = [[], []];
  for (let i = 0; i < ix.count; i += 3) {
    const tri = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    const side = tri.every((k) => pos.getZ(k) >= -0.000001) ? 0 : 1;
    sets[side]!.push(...tri);
  }
  g.clearGroups();
  g.setIndex(sets.flat());
  let offset = 0;
  sets.forEach((indices, i) => {
    if (indices.length) g.addGroup(offset, indices.length, i);
    offset += indices.length;
  });
  g.computeVertexNormals();
  const face = granite(c, upper, false);

  const stone = new T.Mesh(g, [face, granite(c, upper, true)]);
  stone.position.set(
    stepsAtDam.x + (upper ? 2.05 : 0),
    lakeLevel - (upper ? 0 : 1.4),
    stepsAtDam.z - (upper ? 20.4 : 0),
  );
  stone.castShadow = stone.receiveShadow = true;
  c.scene.add(stone);
}

export function inscriptionStones(c: Campus) {
  boulder(c, true);
  boulder(c, false);
  for (const side of [-1, 1]) {
    c.add(ridge, side * 2.8, 0.29, -1.36, 0.57, 0.56, 0.59, "#867967", side);
    c.solid(side * 2.8, -1.36, 0.95, 0.9, 0.85);
  }
  const count = c.high ? 258 : 115;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996,
      r = 1.43 + 1.61 * Math.sqrt(i / count);
    c.add(
      ridge,
      Math.sin(a) * r,
      0.084,
      Math.cos(a) * r,
      0.085,
      0.036,
      0.067,
      ["#736852", "#b1987c", "#9a8a78"][i % 3]!,
      a,
    );
  }
}
