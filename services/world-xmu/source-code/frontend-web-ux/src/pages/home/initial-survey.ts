// Development, tests and terrain tools use the complete local grid. The
// release build supplies only the exact gate region to this module.
export { default } from "../../../../../data/survey/terrain/ground.json" with { type: "json" };
