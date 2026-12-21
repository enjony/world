import { yardIn, yardOut, turnAtFlats, turnAtGym, institute, teachingDrive } from "./transit-lots";
import { coastalDeck, type Outline } from "./geography";
import { road, terrainHeight } from "./relief";
import { rampSections, rampVertex } from "./baicheng-ramps";
import { viaductHeight, yanwuProfile, type SurfacePoint } from "./yanwu-ramps";

export type Position = SurfacePoint & { deck?: boolean };
const surface = (x: number, z: number) => terrainHeight(x, z) + 0.006;
const at = (x: number, z: number, y = surface(x, z)): Position => ({ x, z, y });
export const gap = (a: Position, b: Position) => Math.hypot(b.x - a.x, b.z - a.z);
const way = (id: number) => (id < 0 ? road(-id).slice().reverse() : road(id));

function lane(points: Outline, offset = 0, overhead = false) {
  // +Z faces south. In the direction of travel (-dz, dx) points to the doors.
  return points.map(([x, z], i) => {
    const a = points[Math.max(0, i - 1)]!,
      b = points[Math.min(points.length - 1, i + 1)]!;
    const scale = offset / Math.hypot(b[0] - a[0], b[1] - a[1]);
    return at(
      x + (a[1] - b[1]) * scale,
      z + (b[0] - a[0]) * scale,
      overhead ? viaductHeight : undefined,
    );
  });
}
function down(south: boolean) {
  const p = rampSections(south).map((r) => {
    // Start on the through lane, then take the full-width portion of the slip.
    const [x, y, z] = rampVertex(r, 0.61);
    const t = Math.min(1, r.s / (south ? 54 : 43));
    // Keep sub-decimetre deck elevations until the tie-in. Otherwise a
    // threshold on height alone drops the wheels before the ramp ends.
    const q = at(x * t + r.x * (1 - t), z * t + r.z * (1 - t));
    return { ...q, y: Math.max(q.y, y), deck: r.end > 0 };
  });
  return south ? p : p.reverse();
}

// Road IDs refer to the Siming survey. Only joins, depot circulation, clipped
// exits and the lane offsets are authored. Heights follow the game surface.
export function corridors() {
  const east = way(1329802046),
    west = way(1329802045);
  const north = way(167145464),
    into = way(472081158);
  const loop = way(551716658),
    off = way(151338205);
  const coastToEast = lane(east, 1.89),
    coastToWest = lane(west, 2.35);
  const fromSea = lane(way(127162296), 2.05);
  const toSea = lane(way(-127162296), 2.05);
  const shapo = way(1080160246);
  const pier = way(911417985);
  const a = way(167145465),
    garden = way(127162425),
    b = way(129281220);
  const split = b.findIndex(([x, z]) => x === 204.8 && z === 220.1);
  const campusEntry = way(151338226);
  // The green bus is parked in the southbound kerb lane. Both lanes move
  // over to the north, returning to their normal offsets beyond the bay.
  function danan(inbound: boolean) {
    const [p, q] = north.slice(1, 3) as [Outline[number], Outline[number]];
    const centre = (x: number) => q[1] + ((p[1] - q[1]) * (x - q[0])) / (p[0] - q[0]);
    const path = lane(north.slice(0, -1), inbound ? 2.07 : -2.1);
    const shift = inbound ? -1.02 : -4.44;
    path.splice(
      2,
      0,
      ...[-951, -929, -900, -878].map((x, i) =>
        at(x, centre(x) + (i === 0 || i === 3 ? (inbound ? 2.25 : -2.3) : shift)),
      ),
    );
    return inbound ? path : path.reverse();
  }
  return {
    // Siming South Road is one-way south of the museum. The north arm
    // and its two tunnel mouths are boundary crossings of this little world.
    city: lane(into, 2.0),
    museum: lane(into.slice(0, 4), 1.4),
    honey: [
      ...lane([[-1569, -843], ...way(183556673).slice(1)], 1.6).slice(0, -1),
      at(-1776.3, -629.28),
    ],
    fromHarbour: lane(
      [...way(-436816940), ...way(-183556673).slice(1, -1), [-1569, -843], ...into.slice(5, 6)],
      1.87,
    ),
    fromMuseum: lane(into.slice(6), 2),
    minzu: lane(way(436816940), 1.88),
    south: lane([...loop.slice(6), ...way(551716657).slice(1)], 1.35),
    liToDan: lane([...way(551716656), ...off.slice(-1)], 0.65),
    clockIn: lane(way(127162480), 1.45),
    clockOut: lane(way(127162470), 1.5),
    clockToWest: lane([...way(551716659), ...loop.slice(1, 6)], 1.2),
    westToClock: lane([...way(436816941), ...off.slice(1)], 1.3),
    interchange: lane([
      [-1028, -642],
      [-1036, -644],
      [-1041, -649],
    ]),
    // The terminal has waiting buses. Follow the open aisle between the
    // marked bays, then return to the northbound lane via the actual exit.
    danIn: [...danan(true), at(-773, -524.6), at(-764, -522.2), at(-757, -519.7), at(-752, -519.7)],
    terminal: lane([
      [-746, -532],
      [-741.3, -545.3],
      [-741.8, -549.5],
      [-748.6, -552.4],
      [-756.8, -555.2],
      [-763.8, -556.6],
      [-768.8, -549.7],
      [-774.3, -535.1],
      [-778.8, -523.6],
    ]),
    danOut: danan(false),
    yanwu: lane(way(472075000), 1.45),
    yanwuBack: lane([...way(127162344), ...way(72233670).slice(1)], 1.65),
    harbour: lane(way(183328694), 2.05),
    hospital: lane(way(-183328694), 2.05),
    shapo: lane(shapo.slice(0, -1), 1.75),
    artMuseum: lane([shapo.at(-1)!, ...way(1080160247).slice(1), ...way(911417984).slice(1)], 1.7),
    detour: lane([...pier.slice(0, -1), [-1390, -9], [-1388, 10]], 1.05),
    detourExit: lane(way(472075000).slice(-2), 1.45),
    // The four movements at Yanwu and both outer Baicheng slips.
    bridgeIn: lane(way(1551188280), 1.92, true),
    bridgeOut: lane(way(127162259), 1.92, true),
    viaductEast: lane(way(1551188286).slice(0, 7), 1.92, true),
    viaductWest: lane(way(1551188281), 1.92, true),
    upEast: yanwuProfile("fromYanwu"),
    upWest: yanwuProfile("westbound"),
    downEast: yanwuProfile("toYanwu"),
    downWest: yanwuProfile("eastbound"),
    seaEast: [
      ...lane([...way(1551188286).slice(6), ...way(1551188288).slice(1)], 1.92, true),
      ...down(true),
      ...lane(way(560160679).slice(1), 1.5),
    ],
    seaWest: [
      ...lane([[-283, 185], ...way(166294755)], 1.2),
      ...down(false),
      ...lane(way(177861871).slice(1), 1.92, true),
    ],
    tunnelEast: lane(
      [
        ...way(1551188286).slice(6),
        ...way(1551188288).slice(1),
        ...coastalDeck(152446096, way(152446096)).slice(1),
      ],
      1.92,
      true,
    ),
    tunnelWest: lane(
      [
        ...coastalDeck(152446094, way(152446094)),
        ...way(1551188283).slice(1),
        ...way(177861871).slice(1),
      ],
      1.92,
      true,
    ),
    daxueEast: lane(way(106280904), 1.4),
    daxueWest: lane(way(127162345), 1.5),
    beachEast: coastToEast.slice(0, 10),
    beachWest: coastToWest.slice(-5),
    hulishanEast: coastToEast.slice(10, 33),
    hulishanWest: coastToWest.slice(7, -5),
    pearlEast: coastToEast.slice(33),
    pearlWest: coastToWest.slice(0, 7),
    yardIn: lane(yardIn),
    yardOut: lane([...yardOut, ...way(1486350762)]),
    // Access road beside the Haiyun teaching park. The depot turn stays
    // south of the first student building at the end of the avenue.
    zengNorth: fromSea.slice(0, 4),
    zengSouth: [...toSea.slice(-4, -1), at(955, 581)],
    turnPolice: lane(
      [
        [999.8, 234.1],
        [993.5, 260],
      ],
      2.05,
    ),
    policeOut: lane([[992, 269.9], [1006, 271.6], ...way(106281025).slice(1)], 2.05),
    flatsIn: [...fromSea.slice(4), ...lane(way(308027980).slice(1), 2.05), at(1138, -187.2)],
    flatsOut: [...lane(turnAtFlats.slice(2)), ...toSea.slice(0, -4)],
    toCity: lane(way(437444555).slice(-5), 1.8),
    toInstitute: lane([...institute, ...way(127162296).slice(3, 9).reverse()], 2.05),
    // Campus shuttles use the interior roads, never the public beach or
    // the pedestrian-only Furong tunnel.
    gym: lane([...turnAtGym.slice(4, -1), ...campusEntry], 1.6),

    southVillage: lane(a.slice(4, 11), 1.55),
    reservoir: lane(
      [
        ...garden.slice(0, -1),
        ...way(152575077),
        ...way(152575078).slice(1),
        ...way(127162282).slice(1, -1),
        ...way(127162412).slice(1),
      ],
      1.4,
    ),
    kindergarten: lane(b.slice(0, split + 1).reverse(), 1.42),
    toVillage: lane(a.slice(10, 23).reverse(), 1.58),
    toGym: lane([...way(-152570675), ...way(-151338226), ...turnAtGym.slice(1, 5)], 1.6),
    kelihall: lane([...way(-152570698), ...way(152570699).slice(1), ...a.slice(2, 4)], 1.43),
    teaching: lane([way(127162296)[3]!, ...teachingDrive], 1.46),
    toFlats: lane([...teachingDrive.slice().reverse(), way(127162296)[3]!], 1.46),

    toGardens: lane(
      [
        [809, 432],
        [809, 387],
        [816, 342],
        [798, 337],
        [735, 282],
        [717, 225],
        [557, 227],
        [541, 230],
        [532, 256],
      ],
      1.5,
    ),
    gardenEast: lane(b.slice(split), 1.54),
    gardenWest: lane(b.slice(split).reverse(), 1.54),
    fromGardens: lane(
      [
        [532, 256],
        [541, 230],
        [557, 227],
        [717, 225],
        [735, 282],
        [798, 337],
        [816, 342],
        [809, 387],
        [809, 432],
      ],
      1.5,
    ),
    classroom: lane(b.slice(0, split + 1), 1.52),
    toHaibin: lane(a.slice(10, 23), 1.58),
  };
}
export type Corridor = keyof ReturnType<typeof corridors>;
