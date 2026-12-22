import type { Street } from "./district-data";
import type { Point } from "./geography";

// Keep the survey intact. Apply the same local detours to the street mesh,
// white model and atlas, leaving the measured walls and bridge rails solid.
export function streetPlan(survey: Street[]): Street[] {
  return survey.flatMap((street): Street[] => {
    const [id, width, line] = street;
    if (id === 184960662) {
      // The first chord crosses 1558459879. Its east wall and 1558459880
      // leave only 4.08 m between them. Narrow the inferred 4.5 m road here
      // and resume full width on a straight cut before the next survey pin.
      const exit: Point = [505.75, -125.6];
      const alley: Point[] = [
        line[0]!,
        [492.9, -96.9],
        [494.8, -98.3],
        [502.28, -114.75],
        [504.5, -119.8],
        exit,
      ];
      return [
        [id, 3.5, alley],
        [id, width, [exit, ...line.slice(1)]],
      ];
    }
    if (id === 660904974) {
      // Follow the ground past the foot of the east ramp via the second
      // control of 1524178555. The through road still passes below the main
      // bridge. Keep its north edge off parcels 1559425516 and 1559425517.
      const road: Point[] = [
        ...line.slice(0, 5),
        [91.2, -1063.1],
        [85.8, -1067.4],
        [89.1, -1077.4],
        ...line.slice(5, 9),
        [106.25, -1245.7],
        ...line.slice(9),
      ];
      return [[id, width, road]];
    }
    return [street];
  });
}
