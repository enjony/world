import { expect, test } from "bun:test";
import buildings from "../../../data/survey/landmarks.json";
import photos from "../../../data/survey/photographs.json";
import { wings } from "../src/survey";

test("each landmark ties back to distinct mapped wings and real campus photo references", () => {
  const seen = new Set<string>(),
    zones = new Set<number>();
  const ids = new Set(wings.map((p) => p.id));
  const album = new Set(photos.map((p) => p.id));
  expect(buildings.length).toBe(15);
  expect(new Set(buildings.map((p) => p.id)).size).toBe(15);
  for (const b of buildings) {
    if (b.map === null) expect(b.id).toBe("music");
    else {
      expect(zones.has(b.map)).toBeFalse();
      zones.add(b.map);
    }
    expect(b.wings).toContain(b.anchor);
    expect(b.reason.length).toBeGreaterThan(10);
    expect(b.limits.length).toBeGreaterThan(10);
    for (const id of b.wings) {
      expect(ids.has(id), id).toBeTrue();
      expect(seen.has(id), id).toBeFalse();
      seen.add(id);
    }
    expect(b.photos.length).toBeGreaterThan(0);
    for (const n of b.photos) expect(album.has(n), b.id).toBeTrue();
  }
  expect(zones.size).toBe(14);
  expect(seen.size).toBe(40);
});
