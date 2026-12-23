import { academicWalks, stairPaths } from "./academic-walks";
import { asphalt, dividedRoads, gateApproach } from "./road-markings";
import { entranceDrive, gateRows, innerWalk } from "./forecourt";
import { apron } from "./perimeter";
import { hillPath, redTower } from "./hill";
import {
  cornerBed,
  cornerRows,
  edgeReturn,
  visitorCourt,
  visitorRows,
  visitorBeds,
} from "./districts";
import { initials, borders, nearBank, raisedBorder } from "./letter-garden";
import { pitch, pitchChart, basket } from "./athletics";
import {
  type Point,
  type UV,
  type Pose,
  local,
  arc,
  blocks,
  distance,
  project,
  ground,
  pose,
  statue,
  azimuth,
  tilt,
  gate,
  nameStone,
  flags,
} from "./survey";
import { island, islandAccess, islandPromenade, spline } from "./landform";
import {
  ring,
  boulevard,
  track,
  courts,
  campusWays,
  hostels,
  towers,
  exchange,
  ly3,
  activity,
  sportsLane,
  sideGate,
  fitness,
  concert,
  d6,
  parking,
  eastCorner,
  northLane,
  northRows,
  eastLot,
  eastDrive,
  northEdge,
  eastEdge,
  southPalmBed,
  diningBays,
  stand,
} from "./districts";

const paved = "#d3d1d4",
  seam = "#757780",
  clay = "#c98778",
  lane = "#464b59",
  white = "#efeeee";
export class Surface {
  readonly close: boolean;
  constructor(
    readonly c: CanvasRenderingContext2D,
    scale: number,
    center?: Point,
  ) {
    this.close = !!center;
    const { canvas } = c;
    c.resetTransform();
    c.setLineDash([]);
    c.fillStyle = "#477616";
    c.fillRect(0, 0, canvas.width, canvas.height);
    const [x, z] = project(0, 0);
    if (center) {
      const detail = canvas.width / 84;
      c.setTransform(
        detail,
        0,
        0,
        detail,
        canvas.width / 2 - detail * center.x,
        canvas.height / 2 - detail * center.z,
      );
    } else {
      c.scale(scale, scale);
      c.transform(
        4 * Math.cos(azimuth),
        4 * Math.sin(azimuth) * Math.sin(tilt),
        -4 * Math.sin(azimuth),
        4 * Math.cos(azimuth) * Math.sin(tilt),
        x,
        z,
      );
    }
    c.lineJoin = "round";
    c.lineCap = "round";
  }
  path(points: Point[], color: string, width = 0) {
    const c = this.c;
    c.beginPath();
    for (const p of points) c.lineTo(p.x, p.z);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
  }
  line(uv: UV[], color: string, width: number, y = 0) {
    this.path(
      spline(
        uv.map(([u, v]) => ground(u, v, y)),
        false,
      ),
      color,
      width,
    );
  }
  poly(uv: UV[], color: string) {
    this.path(
      uv.map(([u, v]) => ground(u, v)),
      color,
    );
  }
  circle(p: Point, r: number, color: string, width = 0) {
    const c = this.c;
    c.beginPath();
    c.arc(p.x, p.z, r, 0, Math.PI * 2);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  frame(p: Pose, draw: () => void) {
    this.c.save();
    this.c.translate(p.x, p.z);
    this.c.rotate(-p.yaw);
    draw();
    this.c.restore();
  }
  rect(x: number, z: number, w: number, d: number, color: string) {
    this.c.fillStyle = color;
    this.c.fillRect(x - w / 2, z - d / 2, w, d);
  }
}

type Planting = { clearances: UV[][]; easternEdge: UV[] };

function academics(p: Surface, beds?: Planting) {
  const xs = (z: number) =>
    Array.from({ length: 101 }, (_, i) => {
      const x = 3.34 * i - 166;
      return { x, z: z + arc(x) };
    });
  p.path(xs(21.3), clay, 11);
  p.path(xs(24.06), paved, 8.15);
  p.path(xs(30.51), "#c6a099", 0.88);
  for (const { front, width, d, id } of blocks) {
    p.frame(front, () => {
      p.rect(0, -d / 2, width + 4, d + 4, paved);
      // The granite approaches taper at the last bay of palms.
      if (beds) p.rect(0, 14.1, 17, 32, paved);
      else {
        const edge = id === "A5" ? 5.51 : 7.85;
        p.path(
          [
            { x: -8.5, z: 0 },
            { x: 8.5, z: 0 },
            { x: edge, z: 20 },
            { x: edge, z: 30 },
            { x: -7.1, z: 30 },
            { x: -7.1, z: 20 },
          ],
          paved,
        );
      }
      for (const i of [-2, -1, 0, 1, 2]) {
        const end = id === "A5" && i > 0 ? i * 2.58 : i * 3.3;
        p.path(
          [
            { x: i * 3.3, z: -1.9 },
            { x: end, z: 21.5 },
            { x: end, z: 29.9 },
          ],
          seam,
          0.33,
        );
      }
    });
  }
  p.rect(0, -30, 70.5, 66, paved);
  p.rect(0, 12.5, 38.2, 25, paved);
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 2) p.rect(i * 3.1, 13.5, 0.29, 23, seam);
  p.rect(0, 32, 19.53, 22.4, paved);
  for (const s of [-1, 1]) {
    p.rect(s * 6.24, 22.9, 2.45, 41.4, "#b0b2b7");
    for (const j of [4.92, 7.59]) p.rect(s * j, 22.9, 0.33, 41.4, seam);
  }
  // Continuous dark granite bands, measured from the two aligned
  // approaches and the gatehouses in aerial 0 and the rear of panorama 5.
  gateApproach(p);
  p.rect(0, 106.18, 19.2, 26.08, paved);
  p.rect(0, gate.z + 0.97, 37.3, 8.37, paved);
  for (const s of [-1, 1]) {
    p.rect(s * 14.38, gate.z - 0.68, 10.42, 10.51, paved);
  }
  p.rect(0, apron.end - 5, 2 * apron.half, 10.1, paved);
  p.rect(0, nameStone.z, 2 * apron.radius, 11.52, paved);
  for (const side of [-1, 1])
    p.rect(
      (side * (apron.half + apron.radius)) / 2,
      apron.end - 0.24,
      apron.half - apron.radius,
      0.41,
      seam,
    );
  for (const x of [-5.24, -2.12, 2.12, 5.24]) p.rect(x, 104.15, 0.285, 21.21, seam);
  for (const x of [-9.48, -4.78, 4.78, 9.48]) p.rect(x, 125.055, 0.31, 20.81, seam);
  for (const z of [93.53, 107.34, 111.02, 114.65]) p.rect(0, z, 19.15, 0.42, seam);
  p.rect(0, 125.49, 37.23, 0.34, seam);
  p.circle(statue, 5.25, paved);
  p.circle(statue, 4.12, "#477716");
  for (const sign of [-1, 1])
    for (let i = 0; i < flags.rows; i++)
      p.rect(
        sign * flags.x,
        flags.z + i * flags.pitch,
        2 * flags.interval + flags.width,
        flags.depth,
        paved,
      );
  p.rect(0, 52.8, 21.2, 1.6, "#bfc0c6");
  p.poly(
    [
      [2114, 2092],
      [2176, 2093],
      [2258, 2184],
      [2317, 2175],
      [2340, 2211],
      [2227, 2251],
      [2182, 2224],
    ],
    clay,
  );
  p.line(
    [
      [2142, 2090],
      [2218, 2171],
      [2244, 2209],
      [2230, 2232],
    ],
    paved,
    9.3,
  );
  p.line(
    [
      [2193, 2236],
      [2209, 2198],
      [2191, 2155],
      [2141, 2106],
    ],
    "#afaeaf",
    7.85,
  );
  p.line(
    [
      [2199, 2233],
      [2205, 2198],
      [2189, 2155],
      [2138, 2105],
    ],
    "#787879",
    6.93,
  );
  p.line(
    [
      [2239, 2225],
      [2185, 2225],
      [2086, 2282],
    ],
    lane,
    7.5,
  );
  p.line(
    [
      [2384, 2184],
      [2440, 2230],
    ],
    paved,
    8.4,
  );
  if (beds) p.line(beds.easternEdge, clay, 3.41);
  for (const path of stairPaths) p.path(path, paved, 1.96);
}

// Each parking aisle flanked by five metre rows of permeable blocks.
// The aprons break for the pedestrian crossings between pairs of courts.
function sportsApron(p: Surface) {
  const grid = "#858679",
    kerb = "#d8d9d3";
  p.frame(activity, () => {
    p.rect(1, 77.02, 116, 72.1, "#527711");
    p.rect(1.1, 34.8, 125.5, 21.26, grid);
    p.rect(63.91, 48, 9.87, 131, "#527711");
    p.frame({ x: 67.86, z: 0, yaw: sportsLane.yaw - activity.yaw }, () => {
      p.rect(0, 46, 18.53, 128, grid);
      p.rect(12.31, 45, 6.92, 138, "#467226");
      for (let i = 0; i < 45; i++) p.rect(0, 2.66 * i - 8.7, 18.53, 0.18, white);
      p.rect(0, 47.1, 8.38, 127.2, kerb);
      p.rect(0, 47.1, 7.93, 127.2, lane);
      for (let j = 0; j < 31; j++) p.rect(0, 4.1 * j - 13.34, 0.2, 2.62, white);
    });
    for (let i = 0; i < 44; i++) p.rect(2.62 * i - 59.43, 34.6, 0.19, 20.19, white);

    for (let i = -5; i <= 5; i++) {
      p.rect(i * 8.7, 23.52, 6.66, 8.2, paved);
      p.rect(i * 8.7 + 4.35, 23.72, 1.98, 7.2, "#4d711f");
    }
    p.rect(6.64, 24.2, 11.01, 12.73, paved);
    for (const x of [3.02, 10.25]) p.rect(x, 24.14, 0.24, 12.63, seam);
    p.rect(40.13, 22.79, 16.87, 6.89, "#3c6716");
    p.rect(-49.36, 22.79, 12.81, 6.89, "#3c6716");
    p.rect(53.1, 0.45, 11.2, 40.78, paved);
    p.rect(50.12, 4.1, 2.06, 12.51, "#396616");
    p.rect(51.07, -6.6, 2.14, 3.59, "#3e6415");
    p.rect(58.2, -24.8, 12.56, 18.4, "#446218");
    p.rect(53.6, -13.1, 10.96, 5.92, paved);
    p.rect(60.65, -14.17, 6.34, 4.31, paved);
    p.rect(51.01, 6.13, 2.77, 11.38, "#32590f");
    p.rect(53.6, 24.98, 8.41, 9.74, paved);
    p.rect(0.2, 34.58, 130.4, 8.39, kerb);

    p.rect(0.2, 34.58, 130.4, 7.94, lane);

    p.rect(6.62, 73.25, 4.1, 69.3, clay);
    p.rect(2, 76.99, 119, 3.62, clay);

    p.rect(-56.69, 73.1, 4.18, 78.16, clay);
    p.rect(1.2, 108.67, 136, 3.65, clay);
    p.rect(-29, 115.06, 44, 1.31, paved);
    p.rect(-70.4, 85.21, 24.67, 58.4, "#548f11");
  });
}
function games(p: Surface) {
  sportsApron(p);
  // Side gate service road, median and pedestrian entrance beneath the canopy.
  p.frame(sideGate, () => {
    // Two lanes split around the inspection island, then reconnect to
    // the ring road. Keep the palms on raised lawns between the lanes.
    p.rect(-2.14, 3.11, 46.32, 32.9, "#c89082");
    p.rect(-2.02, 3.05, 46.88, 28.5, asphalt);
    p.rect(13.76, 3.62, 7.53, 5.8, "#34611a");
    p.rect(20.48, 3.86, 7.32, 29.57, asphalt);
    p.rect(-15.56, 26.48, 8.46, 12.48, paved);
    p.rect(-11.34, 29.42, 7.41, 6.5, paved);
    p.rect(-13.7, 17.85, 6.58, 4.33, "#45690f");
    p.rect(-18.99, -21.31, 17.34, 14.63, "#858878");
    p.rect(-19, -20.85, 23.3, 5.75, lane);
    p.rect(-15.55, -26.61, 24, 5.17, "#999a8a");
    p.rect(-17.85, -30.04, 31.47, 4.06, clay);
    for (let i = 0; i < 8; i++) p.rect(-26.7 + i * 2.69, -26.64, 0.18, 5.2, white);
    for (const side of [-1, 1]) {
      const island = [
        pose(13.44, 3.83 + side * 7.77),
        pose(20.92, 3.83 + side * 7.15),
        pose(21.63, 3.83 + side * 12.63),
      ];
      p.path(island, "#507623");
      p.path([...island, island[0]!], "#d9dac4", 0.19);
    }
    p.rect(11.49, 3.73, 11.81, 6.28, "#d2d3c3");
    p.rect(11.49, 3.73, 11.46, 5.95, "#43631f");
    p.rect(20.9, 4, 6.19, 12.34, asphalt);
    p.rect(-26, 1.81, 28.72, 8.51, lane);
    p.rect(-22.88, 7.86, 22.61, 3.49, paved);
    p.rect(0, 3.51, 12.1, 7.15, paved);
    for (const sign of [-1, 1]) {
      p.rect(-6.81, sign * 16 + 3.33, 7.72, 22.8, lane);
      p.rect(-19, sign * 15.25 + 3.54, 15.62, 5.42, "#3e5e1d");

      for (let j = 0; j < 20; j++)
        p.rect(
          sign * 3.54,
          sign * (3.42 + 0.5 * j) + 3.61,
          0.51,
          0.52,
          j % 2 ? "#daba43" : "#343438",
        );
    }
  });
  p.frame(fitness, () => {
    p.rect(0, 0, 11.42, 11.6, "#be9d8e");
    p.path(
      [
        { x: 5, z: 4.69 },
        { x: 14, z: 13.49 },
      ],
      "#c5a094",
      1.58,
    );
  });
  // The red apron joins the sprinting lanes to the first riser.
  p.frame(stand, () => p.rect(0, -11.85, 69.5, 12.12, "#c8635e"));
  p.frame(track, () => {
    // The long straights have seven lanes and the sprinting apron extends
    // past both tangencies. The stripe width follows the cut turf, independently
    // of both the width of a lane and the texture resolution.
    const axis = [
      { x: -36.2, z: 0 },
      { x: 36.2, z: 0 },
    ];
    const { half, side, box, goalArea } = pitch;
    // Keep the broad strokes of the illustrated plan in the atlas.
    // On foot only the grass mask is needed on the moving tile.
    const rubber = "#c8635e",
      chalk = "#ffe4d8";
    const { lane, line, touch, stripe } = pitchChart;
    p.c.transform(...pitchChart.transform);
    p.path(axis, rubber, 79.72);
    if (p.close) {
      p.rect(0, 36.04, 129.7, 7.88, rubber);
      p.path(axis, "#4c8834", 63.8);
      return;
    }
    for (let i = 7; i >= 0; i--) {
      const d = 2 * (32.1 + 1.01 * i);
      p.path(axis, chalk, d + lane);
      p.path(axis, rubber, d - lane);
    }
    p.rect(0, 36.04, 129.7, 7.88, rubber);
    for (let i = 0; i <= 7; i++) p.rect(0, 32.1 + 1.01 * i, 129.7, lane, chalk);
    p.c.save();
    p.c.beginPath();
    p.c.roundRect(-68.1, -31.9, 136.2, 63.8, 31.9);
    p.c.clip();
    p.rect(0, 0, 2 * half, 64, "#4c8834");
    for (let i = -9; i <= 9; i++) p.rect(i * 2 * stripe, 0, stripe, 64, "#6bb64b");
    p.rect(0, 0, line, 64, white);
    p.c.restore();
    for (const sign of [-1, 1]) {
      p.rect(sign * half, 0, touch, 2 * side, white);
      p.rect(0, sign * side, 2 * half, touch, white);
      for (const [at, h] of [
        [box, 17.22],
        [goalArea, 7.91],
      ] as const) {
        p.rect(sign * at, 0, line, 2 * h, white);
        for (const end of [-1, 1])
          p.rect((sign * (half + at)) / 2, end * h, half - at, line, white);
      }
      // A segment of a circle, confined to the outside of the penalty area.
      const angle = Math.acos(4.4 / 7.5),
        a = sign === 1 ? Math.PI : 0;
      p.c.beginPath();
      p.c.arc(sign * (box + 4.4), 0, 7.5, a - angle, a + angle);
      p.c.strokeStyle = white;
      p.c.lineWidth = line;
      p.c.stroke();
      p.circle(pose(sign * (box + 4.4), 0), pitchChart.spot, white);
    }
    p.rect(0, 0, 2 * half, line, white);
    p.circle(pose(0, 0), pitchChart.circle, white, line);
  });
  for (const f of courts)
    p.frame(f, () => {
      const w = f.width,
        d = f.depth;
      for (const side of [-1, 1]) p.rect(side * (w / 2 + 1.2), 0, 2.5, 2.68, paved);
      p.rect(0, 0, w, d, "#273972");
      if (p.close) return;
      const { laneWidth, laneDepth } = f;
      for (const x of f.centers) {
        p.rect(x, 0, laneWidth, laneDepth, f.basketball ? "#407d72" : "#417970");
        const line = "#d7d9d1";
        for (const side of [-1, 1]) {
          p.rect(x + (side * laneWidth) / 2, 0, 0.125, laneDepth, line);
          p.rect(x, (side * laneDepth) / 2, laneWidth, 0.125, line);
          if (f.basketball) {
            const end = laneDepth / 2,
              foul = end - 5.18,
              half = 1.74;
            p.rect(x, (side * (end + foul)) / 2, 2 * half, end - foul, "#273972");
            for (const a of [-1, 1])
              p.rect(x + a * half, (side * (end + foul)) / 2, 0.084, end - foul, line);
            p.rect(x, side * foul, half * 2, 0.086, line);
            p.circle(pose(x, side * foul), 1.47, line, 0.084);
            const radius = laneWidth * 0.434,
              hoop = d / 2 - basket.rim;
            for (const a of [-1, 1])
              p.rect(x + a * radius, (side * (end + hoop)) / 2, 0.086, end - hoop, line);
            const angle = side > 0 ? Math.PI : 0;
            p.c.beginPath();
            p.c.arc(x, side * hoop, radius, angle, angle + Math.PI);
            p.c.strokeStyle = line;
            p.c.lineWidth = 0.087;
            p.c.stroke();
          } else {
            p.rect(x + side * laneWidth * 0.374, 0, 0.12, laneDepth, line);
            p.rect(x, side * laneDepth * 0.273, laneWidth * 0.75, 0.132, line);
          }
        }
        p.rect(x, 0, laneWidth, 0.122, line);
        if (f.basketball) {
          p.circle(pose(x, 0), 1.51, "#273972");
          p.circle(pose(x, 0), 1.51, line, 0.097);
        } else p.rect(x, 0, 0.13, laneDepth * 0.55, line);
      }
    });
}

export function groundPlan(kind: "full" | "compact" | Planting) {
  const scale = kind === "compact" ? 0.5 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = 4864 * scale;
  canvas.height = 3072 * scale;
  // This static sheet is read into WebGL and the radar. Prefer software
  // rasterization here: accelerated edge coverage on long road polygons
  // can vary between identical page loads. Keep the original raster and
  // pre-trail geometry for the offline tree and collision survey.
  const beds = typeof kind === "object" ? kind : undefined;
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: !beds })!;
  const surface = new Surface(context, scale);
  paint(surface, beds);
  if (!beds) paintTrails(surface);
  return canvas;
}

// Redraw the very same surveyed paths to a small, moving world-space tile.
// Sub-metre stripes, curbs and paver joints stay sharp even on a phone.
export function nearPlan(canvas: HTMLCanvasElement, center: Point) {
  const surface = new Surface(canvas.getContext("2d", { alpha: false })!, 1, center);
  paint(surface);
  paintTrails(surface);
}
const centralDrive = entranceDrive(boulevard[1]!);
function frontParking(p: Surface) {
  p.path(innerWalk, clay, 3.42);
  for (const { near, back, dividers } of gateRows) {
    p.path([...near, ...back.slice().reverse()], "#888977");
    p.path(back, "#d9d7c4", 0.24);
    p.c.save();
    p.c.lineCap = "butt";
    for (const stripe of dividers) p.path(stripe, white, 0.16);
    p.c.restore();
  }
}
function teachingWalks(p: Surface) {
  for (const { path, width } of academicWalks) p.path(path, clay, width);
  const east = blocks[3]!;
  p.frame(east.base, () => {
    p.rect(east.width / 2 + 7.4, 0, 15.2, 14.4, paved);
    for (const i of [-2, -1, 0, 1, 2]) p.rect(east.width / 2 + 7.4, i * 2.8, 15.2, 0.18, seam);
  });
}

function paint(p: Surface, beds?: Planting) {
  // Turf, outer reserve and the wooded western ridge.
  p.rect(0, 0, 3800, 3300, "#263f1b");
  p.path(ring.flat(), "#2c611b");
  p.poly(
    [
      [616, 1250],
      [890, 1110],
      [1390, 1321],
      [1670, 1280],
      [2064, 1081],
      [3176, 1227],
      [3670, 1540],
      [3430, 1995],
      [2553, 2650],
      [890, 1500],
    ],
    "#407010",
  );
  p.poly(
    [
      [942, 1119],
      [1217, 690],
      [1520, 504],
      [1901, 493],
      [2104, 561],
      [2539, 723],
      [2048, 1121],
      [1917, 1424],
      [1457, 1438],
    ],
    "#1b4014",
  );
  p.poly(
    [
      [1392, 702],
      [1651, 592],
      [1787, 702],
      [1519, 825],
    ],
    "#5e6883",
  );
  p.poly(
    [
      [1420, 694],
      [1611, 614],
      [1700, 688],
      [1503, 778],
    ],
    "#56637d",
  );
  p.line(
    [
      [1651, 592],
      [1826, 745],
    ],
    "#5f6a85",
    8.15,
  );
  p.poly(
    [
      [347, 737],
      [584, 573],
      [1087, 374],
      [1360, 678],
      [1170, 856],
      [984, 1140],
      [860, 1160],
      [520, 1293],
      [393, 1114],
    ],
    "#37581e",
  );
  p.poly(
    [
      [1976, 1136],
      [2415, 773],
      [3230, 1255],
      [3404, 1480],
      [3360, 1821],
      [2865, 1923],
      [2250, 1516],
    ],
    "#274b0d",
  );
  p.poly(
    [
      [993, 1544],
      [1440, 1603],
      [1639, 1657],
      [2108, 1888],
      [2253, 1985],
      [2223, 2189],
      [2050, 2260],
      [1510, 1926],
    ],
    "#599005",
  );
  p.poly(
    [
      [2060, 2290],
      [2266, 2192],
      [2647, 2023],
      [2801, 2044],
      [3043, 2201],
      [2516, 2562],
    ],
    "#467610",
  );
  p.poly(
    [
      [2270, 2014],
      [2501, 1921],
      [2596, 1980],
      [2661, 2017],
      [2309, 2186],
      [2261, 2193],
    ],
    "#588711",
  );
  dividedRoads(p);
  for (const [i, street] of boulevard.entries()) {
    const path = i === 1 ? centralDrive : street;
    const w = i <= 4 ? 7.15 : i === 7 ? 7.34 : 6.1;
    p.path(
      path,
      i <= 3 ? "#c38575" : i === 7 ? "#d6ddd6" : "#899587",
      w + (i === 5 ? 7.93 : i === 7 ? 0.57 : 1.46),
    );
    p.path(path, i === 7 ? "#464e64" : lane, w);
    if (i === 1 || i === 4 || i === 7) {
      p.c.setLineDash([3.4, 2.1]);
      p.path(path, "#e2dabc", 0.16);
      p.c.setLineDash([]);
    }
  }
  frontParking(p);
  if (beds) {
    for (const [i, way] of beds.clearances.entries()) p.line(way, clay, i < 3 ? 3.37 : 3.79);
  } else teachingWalks(p);
  for (const [i, way] of campusWays.entries()) p.line(way, clay, i < 2 ? 3.79 : 3.15);
  p.line(
    [
      [3043, 2221],
      [3195, 2148],
    ],
    lane,
    6.2,
  );
  p.line(
    [
      [2889, 1905],
      [2909, 1949],
      [3032, 2036],
      [3197, 2144],
    ],
    lane,
    6.4,
  );
  p.line(
    [
      [3401, 2022],
      [3512, 2097],
    ],
    lane,
    6.41,
  );

  p.line(
    [
      [2795, 1955],
      [2708, 2011],
      [2609, 2058],
    ],
    "#8c6942",
    3.4,
  );

  // West of the lecture theatre, the curved walkway divides a triangular
  // lawn from the herringbone bays of the conference centre.
  p.poly(
    [
      [621, 1310],
      [844, 1198],
      [1030, 1398],
      [883, 1509],
    ],
    "#446c0e",
  );
  p.poly(
    [
      [736, 1299],
      [818, 1338],
      [938, 1379],
      [1008, 1402],
      [974, 1475],
      [883, 1513],
      [757, 1400],
    ],
    clay,
  );
  p.line(
    [
      [813, 1198],
      [893, 1280],
      [1039, 1385],
      [1103, 1437],
    ],
    "#dddadd",
    10.4,
  );
  p.line(
    [
      [905, 1231],
      [931, 1287],
      [1143, 1401],
      [1321, 1431],
    ],
    clay,
    9.7,
  );
  p.poly(
    [
      [1080, 1426],
      [1150, 1365],
      [1316, 1407],
      [1369, 1450],
      [1169, 1454],
    ],
    clay,
  );
  p.poly(
    [
      [1230, 1440],
      [1346, 1438],
      [1388, 1402],
      [1377, 1374],
      [1329, 1367],
      [1348, 1406],
      [1322, 1421],
      [1230, 1422],
    ],
    clay,
  );
  p.poly(
    [
      [1133, 1459],
      [1192, 1449],
      [1330, 1450],
      [1361, 1441],
      [1349, 1506],
      [1140, 1498],
    ],
    "#4b4f21",
  );
  p.poly(
    [
      [1104, 1484],
      [1170, 1451],
      [1234, 1480],
      [1204, 1579],
      [1122, 1574],
    ],
    paved,
  );
  p.line(
    [
      [1157, 1661],
      [1185, 1661],
      [1243, 1671],
      [1318, 1692],
    ],
    "#72737b",
    4.7,
  );
  p.line(
    [
      [1128, 1654],
      [1140, 1677],
      [1166, 1696],
    ],
    lane,
    11.4,
  );
  p.line(
    [
      [1108, 1438],
      [1076, 1451],
      [1020, 1471],
    ],
    lane,
    6.4,
  );
  p.line(
    [
      [1032, 1613],
      [989, 1565],
      [957, 1530],
    ],
    "#38690e",
    3.6,
  );
  p.poly(
    [
      [775, 1364],
      [876, 1349],
      [961, 1377],
      [1026, 1428],
      [903, 1510],
      [814, 1422],
    ],
    "#cf8f80",
  );
  p.frame(visitorCourt, () => {
    p.rect(-10.4, 29.11, 124, 0.2, "#f1e8d4");
    p.rect(-10.4, 29.64, 124, 0.8, "#659118");
    p.rect(-10.4, 30.1, 124, 0.18, "#e7e1cb");
    p.rect(-9.64, 19.72, 115, 2.976, clay);
    p.rect(9.73, -0.62, 72.27, 11.32, clay);
    p.rect(17.42, -8.21, 52.81, 7.21, clay);
    p.rect(21.59, -11.9, 45.31, 7.27, clay);
    p.rect(24.81, -16.81, 39.68, 6.42, clay);
    p.rect(27.41, -21.16, 34.12, 7.23, clay);
    p.rect(27.82, -26.91, 13.45, 5.87, clay);
    p.rect(4.58, 11.41, 4.39, 15.48, clay);
    p.rect(46.72, 5.23, 4.41, 26.63, clay);
    p.rect(21.36, 18.54, 53.01, 3.89, clay);
  });
  for (const { frame, width, slots } of visitorRows)
    p.frame(frame, () => {
      for (let i = 0; i <= slots.length; i++) p.rect(i * width, 0, 0.15, 5.12, white);
      for (const s of [-1, 1])
        p.rect((slots.length * width) / 2, s * 2.52, slots.length * width, 0.141, white);
    });
  p.frame(visitorCourt, () => {
    for (const [x, z, w, d] of visitorBeds) p.rect(x, z, w, d, "#52771a");
  });
  for (const { base, width } of exchange) p.frame(base, () => p.rect(0, 0, width + 2, 18.2, paved));
  p.frame(concert, () => p.rect(0, 0, 42, 29.4, paved));
  p.frame(stand, () => {
    p.rect(0, 0, 68, 12.6, "#9c9d92");
    for (let j = -4; j <= 4; j++) p.rect(6.3 * j, 6.31, 4.71, 1.2, "#b9b7b1");
    // Only one service drive runs behind the stand. The lawn inside the
    // bend has diagonal markings and a path to the door nearest the aisle.
    p.path(
      [
        { x: -54, z: 28.87 },
        { x: -43, z: 31.47 },
        { x: -31, z: 30.23 },
        { x: 94, z: 1.04 },
      ],
      clay,
      2.61,
    );
    p.path(
      [
        { x: -16.36, z: 17.37 },
        { x: 30.92, z: 8.42 },
      ],
      white,
      0.26,
    );
    for (let j = -3; j <= 3; j++) {
      const x = 5.11 * j - 1.2,
        z = 14.27 - 0.189 * x;
      for (const sign of [-1, 1])
        p.path(
          [
            { x, z },
            { x: x - 3.61, z: z + sign * 4.28 },
          ],
          white,
          0.18,
        );
    }
    p.path(
      [
        { x: 10.32, z: 5.41 },
        { x: 12.32, z: 21.25 },
      ],
      paved,
      2.21,
    );
  });
  // Shared paved forecourts join the residential cores to the dining hall.
  // The aprons have squared outer corners and narrow planting islands.
  for (const { base } of towers) {
    p.frame(base, () => {
      p.rect(0, 0, 15.7, 45, "#b0b3be");
      p.rect(0, 0, 45, 15.7, "#b0b3be");
      p.circle(pose(0, 0), 16.7, "#adaeba");
    });
  }
  for (const [a, b, c, d] of [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
  ] as const) {
    for (const [i, j] of [
      [a, b],
      [c, d],
      [a, a + 4],
      [c, c + 4],
    ] as const) {
      if (j < towers.length) p.path([towers[i]!.base, towers[j]!.base], "#b9bbc4", 7.7);
    }
  }
  for (const { base } of hostels) {
    p.frame(base, () => {
      p.rect(-6, 0, 62, 15.9, "#715446");
      p.rect(0, 0, 14.52, 46.2, "#815741");
    });
  }
  const court = "#bfc0ca";
  p.line(
    [
      [2016, 1087],
      [2078, 1093],
      [2159, 1050],
      [2255, 1096],
      [2369, 1053],
    ],
    clay,
    3.84,
  );
  p.line(
    [
      [2088, 1136],
      [2128, 1099],
      [2180, 1046],
      [2294, 946],
    ],
    clay,
    3.9,
  );
  p.line(
    [
      [2108, 1101],
      [2316, 1162],
      [2434, 1222],
      [2564, 1282],
      [2796, 1411],
      [2892, 1481],
    ],
    clay,
    3.28,
  );
  // The dining terrace opens onto a curved brick drive. A continuous planter
  // separates the service lane from the lower lawn with the clipped initials.
  p.poly(
    [
      [2161, 1057],
      [2255, 1094],
      [2409, 1123],
      [2471, 1169],
      [2429, 1221],
      [2335, 1195],
      [2250, 1147],
      [2154, 1127],
    ],
    "#497512",
  );
  p.poly(
    [
      [2294, 1036],
      [2494, 1009],
      [2607, 1067],
      [2531, 1180],
      [2465, 1220],
      [2415, 1192],
      [2344, 1141],
      [2339, 1095],
    ],
    court,
  );
  p.poly(
    [
      [2153, 1056],
      [2210, 1011],
      [2330, 1053],
      [2358, 1113],
      [2274, 1128],
    ],
    court,
  );
  p.poly(
    [
      [2141, 1049],
      [2235, 1042],
      [2271, 1115],
      [2213, 1097],
      [2161, 1084],
    ],
    "#456807",
  );
  p.poly(
    [
      [2312, 1132],
      [2400, 1115],
      [2401, 1160],
      [2381, 1199],
      [2273, 1152],
    ],
    "#4e7608",
  );
  p.poly(
    [
      [2525, 1052],
      [2603, 994],
      [2701, 1038],
      [2587, 1138],
      [2524, 1110],
    ],
    "#3b6711",
  );
  p.poly(
    [
      [2918, 1317],
      [3092, 1256],
      [3240, 1300],
      [3217, 1367],
      [2999, 1441],
      [2924, 1392],
    ],
    court,
  );
  p.poly(
    [
      [2680, 1326],
      [2811, 1190],
      [3028, 1342],
      [3033, 1449],
      [2936, 1487],
      [2810, 1418],
    ],
    court,
  );
  p.poly(
    [
      [2678, 1294],
      [2735, 1326],
      [2751, 1368],
      [2730, 1383],
      [2671, 1349],
    ],
    "#34500b",
  );
  p.poly(
    [
      [2789, 1384],
      [2901, 1333],
      [2914, 1445],
      [2849, 1428],
    ],
    "#406718",
  );
  p.line(
    [
      [2285, 1127],
      [2199, 1091],
      [2136, 1098],
      [2060, 1138],
    ],
    clay,
    3.63,
  );
  p.line(
    [
      [2300, 1107],
      [2357, 1150],
      [2402, 1187],
    ],
    court,
    5.76,
  );
  p.line(
    [
      [2113, 1102],
      [2230, 1153],
      [2352, 1197],
      [2465, 1235],
      [2576, 1288],
      [2764, 1390],
      [2920, 1496],
      [2964, 1554],
    ],
    clay,
    3.64,
  );
  p.line(
    [
      [2320, 1207],
      [2395, 1256],
      [2463, 1318],
      [2583, 1365],
    ],
    clay,
    4.1,
  );
  p.line(
    [
      [2791, 1380],
      [2834, 1344],
      [2903, 1294],
    ],
    clay,
    4.22,
  );
  p.line(
    [
      [2904, 1488],
      [2969, 1433],
      [3031, 1388],
    ],
    clay,
    4.34,
  );
  p.poly(
    [
      [2398, 1233],
      [2518, 1184],
      [2713, 1296],
      [2609, 1389],
      [2511, 1365],
      [2382, 1305],
    ],
    "#365e0a",
  );
  p.poly(
    [
      [2421, 1221],
      [2482, 1180],
      [2613, 1226],
      [2695, 1282],
      [2689, 1317],
      [2598, 1374],
      [2518, 1328],
    ],
    clay,
  );
  p.poly(
    [
      [2384, 1258],
      [2448, 1206],
      [2474, 1223],
      [2401, 1272],
    ],
    clay,
  );
  p.poly(
    [
      [2430, 1238],
      [2459, 1227],
      [2601, 1304],
      [2538, 1356],
      [2408, 1273],
    ],
    "#d69585",
  );
  p.poly(
    [
      [2399, 1270],
      [2445, 1236],
      [2455, 1240],
      [2412, 1273],
    ],
    "#345e10",
  );
  p.poly(
    [
      [2601, 1304],
      [2619, 1310],
      [2565, 1359],
      [2541, 1354],
    ],
    "#355009",
  );
  p.line(
    [
      [2344, 1296],
      [2392, 1262],
      [2456, 1212],
      [2509, 1168],
    ],
    clay,
    3.72,
  );
  p.line(
    [
      [2568, 1363],
      [2638, 1316],
      [2682, 1277],
      [2714, 1259],
    ],
    clay,
    3.48,
  );
  p.frame(ly3, () => {
    p.rect(0, 0, 46.3, 61.5, court);
    p.rect(0, 30.81, 49.73, 14.2, court);
    p.rect(0, 41.2, 46.3, 6.9, clay);
    for (const i of [-1, 1]) {
      p.rect(i * 32.2, 12.9, 4.08, 29.2, "#3e5518");
      p.rect(i * 19.28, 30.87, 6.2, 9.41, "#395916");
    }
  });
  p.frame(activity, () => {
    p.rect(0, 0, 101, 41, "#777678");
    p.rect(-1.45, -23.86, 90.19, 8.13, paved);
    for (let i = -5; i <= 5; i++) if (Math.abs(i) > 2) p.rect(i * 8.7, 22.52, 6.96, 5.8, paved);
    p.rect(53.5, 0, 8.4, 37.9, paved);
  });
  p.poly(
    [
      [2900, 1428],
      [3010, 1393],
      [3181, 1327],
      [3214, 1364],
      [3132, 1388],
      [3064, 1422],
      [2953, 1462],
    ],
    court,
  );
  p.line(
    [
      [2924, 1444],
      [3014, 1399],
      [3147, 1358],
      [3209, 1323],
    ],
    court,
    6.61,
  );
  p.line(
    [
      [2926, 1431],
      [2994, 1433],
      [3090, 1405],
      [3209, 1368],
    ],
    "#996958",
    4.51,
  );
  p.line(
    [
      [3080, 1418],
      [3256, 1502],
      [3385, 1586],
    ],
    "#996958",
    4.76,
  );
  p.line(
    [
      [2989, 1588],
      [3103, 1655],
      [3266, 1729],
      [3433, 1811],
      [3516, 1843],
    ],
    "#976751",
    4.48,
  );
  p.line(
    [
      [3112, 1753],
      [3241, 1690],
      [3360, 1627],
    ],
    "#936755",
    3.8,
  );
  p.line(
    [
      [3361, 1885],
      [3410, 1932],
      [3448, 1952],
    ],
    clay,
    4.3,
  );
  p.poly(
    [
      [3038, 1776],
      [3076, 1742],
      [3317, 1871],
      [3302, 1928],
      [3199, 1897],
    ],
    "#285717",
  );
  p.circle(d6, 38.24, "#8d8e7e", 5.1);
  for (const bay of diningBays) p.frame(bay, () => p.rect(1.36, 0, 0.155, 5.06, white));
  p.circle(d6, 32.78, lane, 6.21);
  p.circle(d6, 29.7, paved);
  eastParking(p);
  const curb = raisedBorder;
  p.path(curb, clay, 6.5);
  const here = (x: number, z: number) => ({ x, z });
  p.frame(ly3, () => {
    const walk = Array.from({ length: 52 }, (_, i) => here(31 - i, nearBank(31 - i) - 0.37));
    p.path([here(-20, 57), here(31, 56), ...walk], "#cd8e7c");
    p.path(walk, "#cab99d", 0.16);
    p.path([here(-21, 60), here(-15, 60), here(-14.16, 79.25), here(-20.6, 79.8)], "#536e13");
    p.path([here(28.46, 59), here(32.5, 59), here(33.1, 79.18), here(28.95, 79.68)], "#52711c");
  });
  const edge = borders[0]!,
    right = borders[1]!;
  p.path([...curb, right[1]!, edge[0]!], "#618129");
  p.path(curb, "#e5e3cf", 0.57);
  p.path(curb, "#a7a18f", 0.36);
  p.c.setLineDash([0.084, 0.24]);
  p.path(curb, "#494849", 0.166);
  p.c.setLineDash([]);
  for (const bed of initials) p.path(bed, "#625133", 1.45);
  for (const bed of borders) p.path(bed, "#536829", 0.82);
  // Brick garden walk at the D3/D4 crossing.
  p.line(
    [
      [2892, 1481],
      [2961, 1544],
      [3002, 1621],
      [3011, 1685],
      [2998, 1753],
      [2961, 1808],
    ],
    "#ce9487",
    6.3,
  );
  p.line(
    [
      [2881, 1684],
      [2973, 1679],
      [3016, 1683],
      [3069, 1667],
    ],
    "#d69d8b",
    5.87,
  );
  p.line(
    [
      [2881, 1703],
      [2976, 1703],
      [3014, 1706],
      [3060, 1694],
    ],
    "#d69d8b",
    5.2,
  );
  p.line(
    [
      [2938, 1693],
      [2977, 1693],
    ],
    "#4a6020",
    3.12,
  );
  academics(p, beds);
  games(p);
}

// Continuous asphalt under the islands leaves the cross-aisles and
// turning areas free of paint. The moving close-up uses the same layout.
function eastParking(p: Surface) {
  const kerb = "#e9ebdf",
    blocks = "#92947f";
  p.path(eastLot, "#565f7b");
  p.c.save();
  p.c.lineCap = "butt";
  p.path(northLane, "#333853", 4.59);
  for (const { frame, width, slots } of northRows) {
    const length = slots.length * width;
    p.frame(frame, () => {
      p.rect(length * 0.5, 0, length + 6.4, 7.11, "#333853");
      p.rect(length * 0.5, 0, length, 6.75, kerb);
      p.rect(length * 0.5, 0, length - 0.36, 6.41, blocks);
      for (let i = 1; i < slots.length; i++) p.rect(i * width, 0, 0.15, 6.34, white);
      for (const end of [0.56, length - 0.56]) p.rect(end, 0, 0.91, 5.76, "#406716");
    });
  }
  p.c.restore();
  p.path(southPalmBed, kerb, 6.97);
  p.path(southPalmBed, "#3d671c", 6.42);
  p.c.setLineDash([3.03, 2.28]);
  p.path(eastDrive, "#e6e7df", 0.17);
  p.c.setLineDash([]);
  // Retain the bevel between the two rows of perimeter parking.
  const turn = [local(eastCorner, -577, 0.4), ...northEdge.slice(0, -1), ...edgeReturn];
  const edge = [...turn, ...eastEdge.slice(3)];
  p.path(edge, kerb, 5.41);
  p.path(edge, blocks, 5.08);
  p.c.save();
  p.c.lineCap = "butt";
  p.c.setLineDash([0.16, 2.5]);
  p.path(turn, white, 5.04);
  // Keep the original spacing on the straight approach to the side gate.
  const end = turn.at(-1)!;
  p.c.lineDashOffset =
    eastEdge.slice(1, 4).reduce((s, b, i) => s + distance(eastEdge[i]!, b), 0) -
    distance(end, eastEdge[3]!);
  p.path([end, ...eastEdge.slice(3)], white, 5.04);
  p.c.restore();
  p.path(cornerBed, "#436422");
  p.path(cornerBed, kerb, 0.29);
  for (const { frame, width, slots } of cornerRows)
    p.frame(frame, () => {
      p.rect((width * slots.length) / 2, 0, width * slots.length + 0.28, 5.06, blocks);
      for (let j = 0; j <= slots.length; j++) p.rect(j * width, 0, 0.152, 4.94, white);
    });
  for (const { path, bed, width, depth, at, ends, kind } of parking) {
    p.path(path, kerb, width + 0.45);
    // Rounded grass ends protect the aisle. Stop the permeable blocks
    // at the first and last stripe instead of paving over those ends.
    p.path(path, "#3c6716", width);
    p.c.save();
    p.c.lineCap = "butt";
    p.path(path, blocks, width);
    p.c.restore();
    for (const f of ends)
      p.frame(f, () => {
        p.rect(0, at, 0.17, depth, white);
        if (kind === "pair") p.rect(0, -at, 0.17, depth, white);
        else p.rect(0, -depth * 0.5, 2.8, width - depth, kind === "walk" ? "#c79386" : "#487417");
      });
    p.path(bed, "#dedbc6", 1.58);
    p.path(bed, "#3c6716", 1.24);
  }
}

function paintTrails(p: Surface) {
  // The two gap paths cross the lawns flanking A3. Widen the mouths
  // into the curved promenade, keeping both lines of palms clear.
  for (const side of [-1, 1]) {
    const x = side * 38;
    const mouth = (u: number) => arc(u) + 15.95;
    const end = mouth(x);
    const c = p.c;
    c.beginPath();
    c.moveTo(x - 2, 4.3);
    c.lineTo(x - 2, end - 1.65);
    c.quadraticCurveTo(x - 2, end, x - 3.42, mouth(x - 3.42));
    c.lineTo(x - 3.42, end + 1);
    c.lineTo(x + 3.42, end + 1);
    c.lineTo(x + 3.42, mouth(x + 3.42));
    c.quadraticCurveTo(x + 2, end, x + 2, end - 1.65);
    c.lineTo(x + 2, 4.3);
    c.fillStyle = clay;
    c.fill();
  }
  // The brick trail forks at the wooden sill. Its upper branch
  // meets the curved bank walk, clear of the entrance posts.
  const { start, z, half } = islandAccess,
    { inner, outer, angle } = islandPromenade;
  const edge = (r: number) =>
    local(island, -r * Math.sin(angle - 0.02), -r * Math.cos(angle - 0.02));
  p.path(
    [
      local(island, -29.3, z - half),
      local(island, -25.58, -7.38),
      local(island, -21.05, -7.56),
      edge(outer),
      edge(inner),
      local(island, -21.65, z - half + 0.14),
      local(island, start + 0.16, z - half),
      local(island, start + 0.16, z + half + 0.36),
      local(island, -26, z + half + 0.94),
    ],
    clay,
  );
  p.path(hillPath, "#735d48", 3.34);
  p.path(hillPath, "#ad9378", 3.01);
  p.circle(redTower, 10.79, "#a68d77");
}
