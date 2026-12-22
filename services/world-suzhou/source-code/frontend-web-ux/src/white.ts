import { places } from "./geography";
import { skyView } from "@libraries/city-runtime/sky-view";

skyView({
  places,
  title: "苏州",
  region: "平江河畔与拙政园",
  limits: [12, 3300],
  overview: (portrait) => ({
    x: -229,
    z: -507,
    angle: portrait ? 0.34 : 1.91,
    distance: portrait ? 1100 : 1340,
    tilt: portrait ? 0.66 : 0.82,
  }),
  focus: ({ id, x, z }) =>
    id === "museum"
      ? { x: -611.2, z: -1130.4, angle: -0.24, distance: 183 }
      : { x, z, angle: 0.38, distance: z < -1050 ? 145 : 99 },
  whitebox: async () => ({ root: (await import("./massing")).whiteModel() }),
  sandbox: async () => (await import("./sandbox")).sandboxModel(),
});
