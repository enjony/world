import { mapCentre, officeAxis } from "./region/office-axis";
import { skyView } from "@libraries/city-runtime/sky-view";
import {
  allPlaces,
  cityBounds,
  gateAxis,
  inTown,
  regions,
  selectDestination,
  stops,
} from "./region/stops";
import { quayAngle } from "./region/gate-axis";
import { cityModel } from "./region/aerial";

const targets: Record<string, [number, number]> = {
  orient: [gateAxis.x, gateAxis.z],
  ifs: [7863.8, -1018],
  scac: [6472, -944.5],
  skywalk: [7555, -897],
  "suzhou-north": [846, -12047],
  "museum-west": [-8212, 2606],
  "tiger-hill": [-5106, -2549],
  yan: [-11954, 6668],
  bay: [-4573, 20045],
  tongli: [8211, 17206],
  ciyun: [-12290, 44105],
  beisi: [-1389, -1058],
  panmen: [-1482, 2624],
  baodai: [1852, 6260],
};
const places = allPlaces.map(mapCentre);
const areas = regions.map((r, i) => {
  const start = places.find((s) => i === 0 || s.district === r.name)!;
  const [x, z] = [
    [-2700, 150],
    [12650, 500],
    [-6750, -17000],
    [-18400, -2150],
    [-15900, 13700],
    [1200, 36100],
  ][i]!;
  return {
    id: r.id,
    name: r.name,
    short: r.short,
    district: r.name,
    x: x!,
    z: z!,
    description: r.lead + "　从" + start.name + "出发",
    start,
    contains: (site: { x: number; z: number; district: string }) =>
      site.district === r.name || (i === 0 && inTown(site)),
  };
});
skyView({
  places,
  areas,
  bounds: cityBounds,
  selection: (search) => {
    const stop = selectDestination(search, true);
    return places.find((p) => p.id === stop?.id) ?? stop;
  },
  perspectives: ({ id }) => {
    const office = officeAxis(id);
    if (office) {
      // Look along the local axes used by Sculta. The roof is oriented with
      // the entrance down, as in the offline projection sheets.
      const { x, z, angle } = office;
      const wide = id === "zhongmeng",
        front = -angle;
      // The west entrance faces a block across the street. Elevate the
      // viewpoint there so its parapet clears the lobby.
      const face = {
        x,
        z,
        tilt: wide ? 0.455 : 0.29,
        targetHeight: wide ? 16 : 17,
        distance: wide ? 152 : 111,
      };
      const end = { ...face, tilt: 0.41, distance: wide ? 164 : 111 };
      return [
        { id: "front", label: "入口", view: { ...face, angle: front } },
        { id: "back", label: "背面", view: { ...face, angle: front + Math.PI, tilt: 0.46 } },
        { id: "left", label: "左侧", view: { ...end, angle: front - Math.PI / 2 } },
        { id: "right", label: "右侧", view: { ...end, angle: front + Math.PI / 2 } },
        {
          id: "roof",
          label: "屋顶",
          view: { x, z, angle: front, tilt: Math.PI / 2 - 0.0001, distance: wide ? 174 : 130 },
        },
      ];
    }
    if (id !== "orient") return [];
    // Axis perpendicular to the curtain wall. The camera vector in skyView is
    // (sin(angle), cos(angle)) on the projected east/south map plane.
    const { x, z, angle: a } = gateAxis;
    const across = { x, z, tilt: 0.255, distance: 725, targetHeight: 177 };
    return [
      { id: "east", label: "东面", walk: true, view: { ...across, angle: Math.PI - a } },
      {
        id: "west",
        label: "西面",
        walk: true,
        view: { ...across, angle: -a, tilt: 0.43, targetHeight: 165 },
      },
      {
        id: "quay",
        label: "湖滨",
        walk: true,
        view: {
          x: x + 179,
          z: z + 20,
          angle: Math.PI - quayAngle - 0.17,
          tilt: 0.54,
          distance: 899,
          targetHeight: 163,
        },
      },
      {
        id: "south",
        label: "南侧",
        view: {
          ...across,
          x: x - 65 * Math.sin(a),
          z: z + 65 * Math.cos(a),
          angle: Math.PI / 2 - a,
          tilt: 0.45,
          targetHeight: 164,
        },
      },
      {
        id: "plan",
        label: "总平",
        view: { x: x - 21, z: z + 4, angle: 0, tilt: Math.PI / 2 - 0.0001, distance: 1125 },
      },
    ];
  },
  title: "苏州",
  region: "苏州六区",
  limits: [12, 148000],
  overview: (portrait) => ({
    x: -21095,
    z: portrait ? 16300 : 12100,
    angle: -0.09,
    distance: portrait ? 109000 : 102000,
    tilt: portrait ? 1.19 : 0.91,
  }),
  focus: ({ id, x, z }) => {
    const region = regions.find((r) => r.id === id);
    if (region)
      return { x: region.center[0], z: region.center[1], angle: 0, distance: region.span * 1.12 };
    const office = officeAxis(id);
    if (office)
      return {
        x,
        z,
        angle: -office.angle + 0.48,
        distance: id === "zhongmeng" ? 212 : 170,
        targetHeight: 14,
      };
    if (id === "museum") return { x: -611.2, z: -1130.4, angle: -0.24, distance: 183 };
    const stop = stops.find((s) => s.id === id);
    if (!stop) return { x, z, angle: 0.38, distance: id === "pin" ? 790 : z < -1050 ? 145 : 99 };
    const [u, v] = targets[id] ?? [x, z];
    return { x: u, z: v, angle: -stop.yaw + 0.27, distance: stop.width };
  },
  whitebox: async () => cityModel("whitebox"),
  sandbox: async () => cityModel("sandbox"),
});
