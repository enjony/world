import { places } from "./geography";
import { skyView } from "@libraries/city-runtime/sky-view";

skyView({
  places,
  title: "长沙",
  region: "湘江两岸与橘子洲",
  limits: [22, 4800],
  overview: (portrait) => ({
    x: -275,
    z: -735,
    angle: portrait ? 1.48 : -0.28,
    distance: portrait ? 2870 : 2700,
    tilt: portrait ? 0.89 : 0.76,
  }),
  focus: ({ id, x, z }) => ({
    x: id === "jiangge" ? 11 : x,
    z: id === "jiangge" ? 2 : z,
    angle: id === "jiangge" ? 1.18 : 1.36,
    distance: id === "bridge" || id === "island" ? 1510 : id === "jiangge" ? 186 : 149,
  }),
  whitebox: async () => ({ root: await (await import("./massing")).whiteModel() }),
  sandbox: async () => (await import("./sandbox")).sandboxModel(),
});
