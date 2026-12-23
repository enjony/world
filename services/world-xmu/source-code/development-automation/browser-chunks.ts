import { packOutlines } from "./map-outlines";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { packGround } from "./ground";

const strip = "\0xmu-terrain-";

// Keep the full grid behind its existing dynamic import. Static imports
// within that module let Vite preload every strip in the same request wave.
export function browserChunks(): Plugin {
  const parts = new Map<string, string>();
  return {
    name: "browser-chunks",
    apply: "build",
    enforce: "post",
    config() {
      // Use the package's ES modules so Rollup can split the renderer and
      // share one instance with GLTFLoader, the game and the campus viewer.
      return { resolve: { alias: [{ find: /^three$/, replacement: "three/src/Three.js" }] } };
    },
    resolveId(id) {
      if (parts.has(id)) return id;
    },
    load(id) {
      if (id.endsWith("/pages/home/map-survey.ts"))
        return (
          'import {expandOutlines} from "./outline-transfer";' +
          "export default expandOutlines(JSON.parse(" +
          JSON.stringify(packOutlines()) +
          "))"
        );
      if (parts.has(id)) return "export default " + JSON.stringify(parts.get(id));
    },
    transform(source, id) {
      if (id.includes("/node_modules/three/src/renderers/shaders/") && id.endsWith(".glsl.js")) {
        // Restrict this to plain GLSL literals. Keep line breaks for preprocessor
        // directives and leave all tokens, include markers and pragmas intact.
        return source.replace(/\/\* glsl \*\/`([^`]+)`/g, (literal, code: string) => {
          if (code.includes("\\") || code.includes("${")) return literal;
          const compact = code
            .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, " ")
            .replace(/^[ \t]+|[ \t]+$/gm, "")
            .replace(/\n\n+/g, "\n");
          return "`" + compact + "`";
        });
      }
      // This hook runs after Vite's JSON plugin. Pack the original file
      // and replace its JS export, keeping the same default import shape.
      if (!id.endsWith("/data/survey/terrain/ground.json")) return;
      const { cm, ...grid } = packGround(JSON.parse(readFileSync(id, "utf8")));
      const metadata = JSON.stringify(grid);
      // The packed grid is printable ASCII. Leave headroom for escapes,
      // imports and the module wrapper in the 100,000-byte budget.
      const width = 98_000;
      const first = Math.max(0, width - metadata.length);
      const imports: string[] = [];
      const terms = [JSON.stringify(cm.slice(0, first))];
      for (let i = first; i < cm.length; i += width) {
        const name = "p" + terms.length;
        const key = strip + terms.length;
        parts.set(key, cm.slice(i, i + width));
        imports.push("import " + name + " from " + JSON.stringify(key));
        terms.push(name);
      }
      return imports.join(";") + ";export default {..." + metadata + ",cm:" + terms.join("+") + "}";
    },
  };
}

// Keep dependencies below their consumers. In particular, the GLSL strings
// do not import the shader registry or the renderer that consumes them.
function threeChunk(file: string) {
  if (
    file.startsWith("renderers/shaders/ShaderChunk/") &&
    /\/(lights|shadow|envmap|transmission|tonemapping|uv_)/.test(file)
  )
    return "lighting";
  if (file.startsWith("renderers/shaders/")) return "shaders";
  if (file.startsWith("renderers/webgl/")) {
    if (
      /WebGL(Textures|State|Uniforms|BindingStates|Capabilities|Extensions|Utils)\.js$/.test(file)
    )
      return "gpu";
    return "programs";
  }
  if (/^renderers\/webxr\/WebXR(Controller|DepthSensing)/.test(file)) return "objects";
  if (/^renderers\/(WebGLRenderer|webxr\/)/.test(file)) return "three";
  if (/^(math\/|constants\.js|utils\.js)/.test(file)) return "math";
  if (
    /^(core\/|textures\/|extras\/(ImageUtils|TextureUtils)|renderers\/WebGLRenderTarget)/.test(file)
  )
    return "core";
  if (/^(objects|scenes|lights|cameras|materials)\//.test(file)) return "objects";
  if (/^(extras\/PMREMGenerator|renderers\/WebGLCubeRenderTarget)/.test(file)) return "programs";
  // GLTFLoader reads animation tracks in both views. Only the game plays
  // them, and only the game builds roads, wheels and arches from curves.
  if (/^animation\/(AnimationAction|AnimationMixer|PropertyMixer)\.js$/.test(file)) return "actors";
  if (file === "geometries/TubeGeometry.js") return "east";
  // Let the viewer own its selection outlines and orbit controls, and
  // keep the cone used by the valley with the district that displays it.
  if (/^(geometries\/(Edges|Cone)Geometry|extras\/Controls)\.js$/.test(file)) return;
  if (
    /^(extras\/(core\/|curves\/|lib\/earcut|Earcut|ShapeUtils)|geometries\/)/.test(file) &&
    !/^geometries\/(Box|Plane|Polyhedron|Icosahedron)Geometry\.js$/.test(file)
  )
    return "gates";
  if (/^(animation|loaders|geometries|extras)\//.test(file)) return "shapes";
}

// Only group modules used together. Let Rollup place optional features
// such as the desktop compositor, orbit controls, guide and map on demand.
export function moduleGroup(id: string) {
  if (id.startsWith(strip)) return "terrain" + id.slice(strip.length);
  const three = id.split("/node_modules/three/")[1];
  if (three?.startsWith("src/")) return threeChunk(three.slice(4));
  if (three?.endsWith("/loaders/GLTFLoader.js") || three?.includes("/jsm/utils/")) return "three";
  // Let the small entry read the outfit without importing the renderer.
  // Save validation and landmark bounds are also used by the game.
  if (
    /\/backend-service\/(save|landmarks)\.ts$/.test(id) ||
    /\/pages\/home\/(persistence|outfits)\.ts$/.test(id)
  )
    return "save";
  if (id.endsWith("/geometries/RoundedBoxGeometry.js")) return "actors";
  // Vite also adds its modulepreload polyfill to the issue board.
  // Leave that module shared so it cannot pull in the game decoder.
  if (
    /\/shared\/(site|quality|telemetry|warm|parts|read-model|expand-model|download|geometry-transfer)\.ts$/.test(
      id,
    ) ||
    id.startsWith("\0vite/preload-") ||
    id.includes("/node_modules/fzstd/")
  )
    return "launch";
  if (id.endsWith("/shared/background-model.ts")) return "mooring";
  if (id.endsWith("/data/survey/east-neighbors/footprints.json")) return "east";

  const file = id.split("/pages/home/")[1];
  if (!file) return;
  if (["east-plan.ts", "gates.ts", "mooring.json"].includes(file)) return "mooring";
  if (/^(model|siming|hero)-transfer\.ts$/.test(file)) return "launch";
  // Both camera and chassis motion run with the streets loaded from the first frame.
  if (/^(map-survey|outline-transfer|chase-motion|drive-motion)\.ts$/.test(file)) return "streets";
  if (
    /^(draw-scene|gate-clearance|road-markings|gate-gardens|foundation|building-grades|relief|kindergarten-bank|kindergarten-ground|terrain|grades|noise|beach-profile|swans|atmosphere|campus|detail-shapes|static-batches|plants|gate-stone|signs)\.ts$/.test(
      file,
    )
  )
    return "gates";
  // Small, immediately usable hull and parachute. The detailed models
  // and effects are still independent, on-demand downloads.
  if (file === "travel-gear.ts") return "gates";
  // The entrance uses the whole crowd simulation and its visibility checks.
  // The graduation portrait reuses the same face and limb geometry.
  if (
    /^(pedestrians|pedestrian-(shapes|gait)|crowd(-contact)?|walking-routes|standby)\.ts$/.test(
      file,
    )
  )
    return "pedestrians";
  // The motorcycle chassis has to be available before the district arrives.
  if (file === "bike-chassis.ts") return "actors";
  // The opening minimap uses the shoreline path. Walking and driving also
  // need the stair profiles before the district meshes arrive. Only the
  // car parts belong here. Sports cameras read the full grid on first use.
  if (
    /^(game|obstacle-grid|college-steps|nanguang-plan|furong-plan|hillside-steps|fengyu-plan|kindergarten-steps|library-steps|reservoir-path|reservoir-loop|actors|hero|sport-(panels|plate|trim|wheels)|vehicle|details)\.ts$/.test(
      file,
    )
  )
    return "actors";
  if (
    /^(net-courts|haiyun-sports|districts|living|living-kit|luxun|academic|library-forecourt|dining|furong-walks)\.ts$/.test(
      file,
    )
  )
    return "gardens";
  if (/^reservoir-(garden|shore)\.ts$/.test(file)) return "gardens";
  if (
    /^(furong-shops|furong-arcades|interior-finish|shop-interiors|classroom|teaching-halls)\.ts$/.test(
      file,
    )
  )
    return "interiors";
  // Only the assembled district builds entrances and dining interiors.
  // Keep their shared support index out of the gate's movement module.
  if (
    /^(campus-approaches|science-stone|science-portico|science-roof|walk-surfaces|landmark-stairs|housing-steps|stairwell|lianxing-stairs|porch-plan|haiyun-neighbors|dining-rooms|furong-dining|nanguang-dining)\.ts$/.test(
      file,
    )
  )
    return "building-access";
  if (
    /^(east-.+|faculties|faculty-annexes|haiyun-life|haibin-dining|law-approach|arts-passage|sea-front|baicheng-bridge|baicheng-walk)\.ts$/.test(
      file,
    )
  )
    return "east";
  if (/^(dusk|postcard|nature)-/.test(file) && !file.endsWith("-scenes.ts")) return "gardens";
  // The campus buildings and sports grounds are drawn together. Share
  // one existing district chunk and keep room for new scenery.
  if (/^(athletic-grounds|yanwu-basket|sports-halls|golf)\.ts$/.test(file)) return "colleges";
  if (
    /^(college-.+|architecture|fengyu|historic|songen|jiannan|ziqin|frontage)\.ts$/.test(file) &&
    file !== "college-scenes.ts"
  )
    return "colleges";
}
