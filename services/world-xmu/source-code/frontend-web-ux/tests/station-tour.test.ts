import { test, expect } from "bun:test";
import { campusPlaces, walkStart, searchPlaces } from "../src/pages/home/campus-index";
import { network, transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import { stationVisits, stationTour } from "../src/pages/home/station-tour";
import { walkFromScene } from "../src/pages/home/scene-guide";

test("the university transport directory matches the fleet and faces each timetable", () => {
  const { stops } = network();
  expect(transitNetwork()).toBe(transitNetwork());
  expect(stationVisits.map((s) => s.key).sort()).toEqual(
    campusPlaces
      .filter((p) => p.kind === "交通")
      .map((p) => p.key)
      .sort(),
  );
  expect(stationVisits).toHaveLength(7);
  for (const [i, s] of stationVisits.entries()) {
    const k = stops.get(s.id)!;
    const { point, yaw } = waitingPoint(k);
    const p = campusPlaces.find((q) => q.key === s.key)!;
    expect([p.x, p.z]).toEqual([k.x, k.z]);
    expect(walkStart(p)).toEqual({ ...point, yaw });
    expect(walkFromScene(stationTour, i)[0]).toEqual(point);
    expect(stationTour.chapters?.[i]?.name).toBe(s.name);
    expect(s.lines.length).toBeGreaterThan(0);
    for (const name of [s.name, p.name, ...s.aliases])
      expect(searchPlaces(name, "交通")[0]?.key).toBe(p.key);
  }
  expect(searchPlaces("名仕站", "交通")[0]!.x).toBeGreaterThan(690);
  expect(searchPlaces("胡里山炮台站", "交通")[0]?.key).toBe("p389909");
  expect(searchPlaces("南普陀站", "交通")[0]?.view).toBe("?place=大南校门公交场站");
});
