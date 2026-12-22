import { expect, test } from "bun:test";
import { campusPlaces, searchPlaces } from "../src/pages/home/campus-index";
import { exhibitByName, museumStops, museumVisit, museumTour } from "../src/pages/home/museum-tour";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";

test("each centenary museum has its own building, labels and paired ground and overhead views", () => {
  expect(guideEntries.get("scene-museums")?.entry).toBe(museumTour);
  expect(new Set(museumStops.map((p) => p.site)).size).toBe(6);
  expect(new Set(museumStops.map((p) => p.key)).size).toBe(6);
  expect(museumTour.views.length).toBe(12);
  for (const [i, p] of museumStops.entries()) {
    const host = campusPlaces.find((q) => q.key === p.site)!;
    expect(host.name).toBe(p.building);
    expect(host.view).toBeTruthy();
    const url = museumVisit(p.site);
    expect(url).toBe("?scene=museums&angle=" + (i * 2 + 1));
    for (const q of [p.name, ...p.aliases]) {
      expect(
        searchPlaces(q, "").some((s) => s.key === p.site),
        q,
      ).toBe(true);
      expect(exhibitByName(q)).toBe(url);
    }
    const [x, , z] = p.views[0];
    for (const a of [2 * i, 2 * i + 1]) {
      expect(museumTour.chapters?.[a]?.name).toBe(p.name);
      expect(walkFromScene(museumTour, a)[0]).toEqual({ x, z });
      const [, , , u, , v] = museumTour.views[a]!;
      expect(Math.hypot(u - host.x, v - host.z)).toBeLessThan(26);
    }
  }
  expect(museumVisit("b390057")).toBeUndefined();
  expect(exhibitByName("厦大海洋科技博物馆")).toBe(museumVisit("b382402"));
  expect(campusPlaces.find((p) => p.key === "b382402")?.view).toBe("?college=archt");
});
