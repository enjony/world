import { expect, test } from "bun:test";
import { beachLimits, oceanSurface, seaLevel, tideStations } from "../src/pages/home/beach-profile";
import { tideGeometry } from "../src/pages/home/dusk-tide";
import { duskScenes } from "../src/pages/home/dusk-scenes";
import { Game } from "../src/pages/home/game";
import { map, inside, waterHeight } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";

test("ocean columns follow the south shore without a second approximate shoreline", () => {
  const ocean = oceanSurface();
  const p = ocean.getAttribute("position"),
    uv = ocean.getAttribute("uv");
  const shore = map.land.slice(0, -4);
  const cols = p.count / 2;
  expect(cols).toBe(shore.length + 2);
  for (const [i, [x, z]] of shore.entries()) {
    for (const k of [i + 1, cols + i + 1]) {
      expect(p.getX(k)).toBeGreaterThan(p.getX(k - 1));
      expect(p.getX(k)).toBeCloseTo(x, 3);
      expect(uv.getX(k)).toBeCloseTo(z, 3);
      expect(uv.getY(k)).toBeGreaterThan(0);
      expect(uv.getY(k)).toBeLessThanOrEqual(1);
    }
  }
  ocean.dispose();
});

for (const high of [true, false]) {
  test(`Baicheng wet sand joins the ocean at the walkable boundary in ${high ? "high" : "mobile"} quality`, () => {
    const geometry = tideGeometry(high);
    const p = geometry.getAttribute("position"),
      wash = geometry.getAttribute("wash");
    const rows = [...tideStations(high)];
    const stride = p.count / rows.length;
    const game = new Game();
    expect(Number.isInteger(stride)).toBe(true);
    expect(geometry.index?.count).toBe((stride - 1) * (rows.length - 1) * 6);
    let border = 0;
    while (border < stride && wash.getY(border) < 0) border++;
    expect(border).toBeLessThan(stride);
    let checked = 0;
    for (const [i, row] of rows.entries()) {
      const { x, z, depth, scale } = row;
      const k = i * stride;
      // A stale ground grid would leave dry land sticking out of the surf.
      expect(Math.abs(terrainHeight(x, z))).toBeLessThan(0.02);
      expect(p.getY(k)).toBeLessThan(seaLevel);
      // The last 1.2 m cover even the exposed tips of coastal terrain cells.
      const lift = (seaLevel - p.getY(k)) / (p.getY(k + border) - p.getY(k));
      const overlap = -wash.getY(k) * (1 - lift);
      expect(overlap).toBeGreaterThan(1.2);
      expect(overlap).toBeLessThan(2);
      expect(p.getY(k + border)).toBeGreaterThan(seaLevel);
      expect(p.getZ(k + border)).toBeCloseTo(z, 3);
      expect(p.getY(k + border)).toBeCloseTo(terrainHeight(x, z) + 0.012, 3);
      expect(wash.getY(k + border)).toBe(0);
      for (let j = k + 1; j < k + stride; j++) {
        expect(p.getZ(j)).toBeLessThan(p.getZ(j - 1));
        expect((z - p.getZ(j)) * scale).toBeCloseTo(wash.getY(j), 3);
      }
      // The wet edge never outruns the available sand at the narrow end.
      if (depth < 1) continue;
      expect(wash.getY(k + stride - 1)).toBeLessThanOrEqual(depth + 0.001);
      expect(map.sand.some((ring) => inside(ring, x, z - 0.3))).toBe(true);
      expect(game.solid(x, z - 0.3, 0)).toBe(false);
      expect(game.solid(x, z + 0.3, 0)).toBe(true);
      expect(waterHeight(x, z - 0.3)).toBeUndefined();
      expect(waterHeight(x, z + 0.3)).toBe(seaLevel);
      checked++;
    }
    expect(checked).toBeGreaterThan((beachLimits.y - beachLimits.x) / 3);
    geometry.dispose();
  });
}

test("the Baicheng tide view starts on wet sand and can walk out to sea and back", () => {
  const shot = duskScenes.find((scene) => scene.id === "baicheng-beach")!.views[2]!;
  const [x, y, z] = shot;
  const game = new Game();
  expect(y - terrainHeight(x, z)).toBeCloseTo(1.64, 2);
  expect(map.sand.some((ring) => inside(ring, x, z))).toBe(true);
  expect(game.teleport({ x, z }, Math.PI)).toBe(true);
  for (const forward of [1, -1]) {
    const entering = forward > 0;
    for (let i = 0; i < 100 && game.boating !== entering; i++)
      game.tick(1 / 60, 0, forward, true, false);
    expect(game.boating).toBe(entering);
    expect(game.height).toBeCloseTo(
      entering ? seaLevel : terrainHeight(game.player.x, game.player.z),
      3,
    );
  }
});
