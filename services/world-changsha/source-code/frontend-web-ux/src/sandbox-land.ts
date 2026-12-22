import * as T from "three";
import type { Street } from "./district-data";
import { Sheet, backing } from "./survey-sheet";
import { westRoad } from "./skyline";
import { land, roads, waterMesh } from "./terrain";

function riverMaterial(grain: T.Texture) {
  const water = new T.MeshLambertMaterial({ color: 0x509ba4, side: T.DoubleSide });
  water.name = "湘江 · 水纹";
  water.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.vertexShader =
      "varying vec2 reach;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nreach = position.xz;",
      );
    shader.fragmentShader =
      "uniform sampler2D grain; varying vec2 reach;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 uv = reach + vec2(5.0 * sin(reach.y * 0.025), 2.0 * sin(reach.x * 0.033));
      vec4 flow = texture2D(grain, uv * vec2(0.004,0.0011));
      vec4 chop = texture2D(grain, uv * vec2(0.006,0.024));
      float light = smoothstep(0.60,0.87, chop.r * 0.46 + chop.b * 0.54);
      diffuseColor.rgb *= mix(vec3(0.77,0.88,0.98),vec3(1.16,1.18,1.05), flow.r);
      diffuseColor.rgb += vec3(0.11,0.16,0.16) * light;`,
      );
  };
  return water;
}

export function base(streets: Street[], material: T.Material, grain: T.Texture) {
  const plate = new T.Group();
  plate.name = "长沙 · 湘江两岸";
  const ground = new Sheet(),
    river = new Sheet(),
    rim = backing();
  land(ground);
  roads(ground, streets);
  westRoad(ground);
  waterMesh(river);
  const water = river.finish("湘江", riverMaterial(grain));
  water.castShadow = false;
  const terrain = ground.finish("两岸、橘子洲与路网", material);
  terrain.castShadow = false;
  const edge = rim.finish("沙盘底座", material);
  edge.castShadow = false;
  plate.add(edge, terrain, water);
  return plate;
}
