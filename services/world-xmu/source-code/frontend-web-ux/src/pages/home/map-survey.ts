import siming from "./siming.json" with { type: "json" };
import layout from "../../../../../data/osm/white-layout.json" with { type: "json" };

// The calibrated layout replaces the original building outlines. Development
// and offline tools use the source arrays, the build packs the merged data.
export default { ...siming, ...layout };
