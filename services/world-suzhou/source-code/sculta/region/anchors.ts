import panmenParts from "../../../data/survey/landmarks/panmen.json" with { type: "json" };
import beisiParts from "../../../data/survey/landmarks/beisi.json" with { type: "json" };
import { fitted } from "../../frontend-web-ux/src/region/sculta-parts";
// Native assembly and the browser omit exactly the same placeholder shells.
import { resolve } from "node:path";
import { east } from "../../frontend-web-ux/src/region/east";
import { south } from "../../frontend-web-ux/src/region/south";
import { north } from "../../frontend-web-ux/src/region/north";
import { heritage } from "../../frontend-web-ux/src/region/heritage";
export const anchors = [
  ...east,
  ...north,
  ...south,
  fitted(heritage[0]!, beisiParts),
  fitted(heritage[1]!, panmenParts),
];
if (import.meta.main) {
  if (!Bun.argv[2]) throw Error("Expected a local output directory");
  await Bun.write(resolve(Bun.argv[2], "anchors.json"), JSON.stringify(anchors));
}
