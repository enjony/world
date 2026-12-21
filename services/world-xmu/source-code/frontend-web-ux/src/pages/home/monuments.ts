import { modelBytes } from "./model-transfer";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { daylight, surroundings } from "./daylight";
import { studyLight } from "./light-study";
import { terrainHeight } from "./relief";

// Grain is evaluated in model space so it stays fixed to the casting or stone
// when walking around the statue. It needs no photos, UVs or network textures.
const grain = `
varying vec3 vSculpt;
uniform float nightWeight;
float crystal(vec3 p) {
  vec3 q=fract(p*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float fleck(vec3 v) {
  vec3 p=floor(v);
  vec3 f=fract(v); f=f*f*(3.-2.*f);
  vec3 s=vec3(0.,1.,0.);
  return mix(
    mix(mix(crystal(p),crystal(p+s.yxx),f.x),mix(crystal(p+s.xyx),crystal(p+s.yyx),f.x),f.y),
    mix(mix(crystal(p+s.xxy),crystal(p+s.yxy),f.x),mix(crystal(p+s.xyy),crystal(p+s.yyy),f.x),f.y),f.z);
}
`;
const relief = `
float pitch=max(length(dFdx(vSculpt)),length(dFdy(vSculpt)));
float fine=(fleck(vSculpt*286.)-.5)*(1.-smoothstep(.002,.008,pitch));
float mid=(fleck(vSculpt*97.)-.5)*(1.-smoothstep(.006,.025,pitch));
float coarse=fleck(vSculpt*14.)-.5;
vec3 grit=vec3(fine,mid,coarse);
float reliefValue=dot(grit,vec3(.46,.72,.26));
vec3 tangent=dFdx(-vViewPosition),bitangent=dFdy(-vViewPosition);
vec3 grad=normalize(tangent+vec3(1e-8))*dFdx(reliefValue)+normalize(bitangent+vec3(1e-8))*dFdy(reliefValue);
normal=normalize(normal-grad*PERTURB);
diffuseColor.rgb *= clamp(1.+dot(grit,GRAINS),.33,1.7);
`;
const patina = `
vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
vec3 reflectedSky=skyColor(ray,vec3(.49,.56,.71));
outgoingLight+=mix(vec3(.29,.24,.2),reflectedSky,smoothstep(-.2,.42,ray.y))
  *(.048+.15*rim)*(.88+reliefValue*.66)*(1.-nightWeight*.93);
`;

function finish(m: T.MeshStandardMaterial, bronze: boolean) {
  if (m.name === "Letters" || m.name === "gold") return;
  if (!bronze && m.map) {
    // Smooth the contrast of the fine grains in the daylight pass.
    m.normalScale.multiplyScalar(0.47);
    m.customProgramCacheKey = () => "carved-stone";
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        "vec3 baseStone=diffuseColor.rgb;\n#include <map_fragment>\ndiffuseColor.rgb=mix(baseStone,diffuseColor.rgb,.54);",
      );
    };
    return;
  }
  const metal = bronze && m.name !== "Stone" && m.name !== "Basalt";
  const variant = metal ? "bronze" : bronze ? "plinth" : "granite";
  if (metal) m.roughness = Math.max(0.47, m.roughness);
  m.customProgramCacheKey = () => "sculpture-" + variant;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, daylight, studyLight);
    shader.vertexShader =
      "varying vec3 vSculpt;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvSculpt=position;",
      );
    const normal = relief
      .replace("PERTURB", metal ? ".62" : ".34")
      .replace(
        "GRAINS",
        metal ? "vec3(.39,.31,.26)" : bronze ? "vec3(1.16,.82,.24)" : "vec3(.41,.31,.18)",
      );
    shader.fragmentShader =
      surroundings +
      grain +
      shader.fragmentShader
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + normal)
        .replace(
          "#include <opaque_fragment>",
          (metal ? patina : "") + "\n#include <opaque_fragment>",
        );
  };
}

export async function loadMonuments(scene: T.Scene) {
  const loader = new GLTFLoader();
  const collection = [
    ["chen-jiageng", -986.0569786, -230.6110563, -0.437],
    ["luxun", -752, -71, -3.04],
  ] as const;
  await Promise.all(
    collection.map(async ([name, x, z, yaw]) => {
      if (scene.getObjectByName(name)) return;
      const bytes = await modelBytes(name + ".glb");
      const { scene: sculpture } = await loader.parseAsync(bytes, "/assets/");
      sculpture.name = name;
      sculpture.position.set(x, terrainHeight(x, z), z);
      sculpture.rotation.y = yaw;
      const seen = new Set<T.MeshStandardMaterial>();
      sculpture.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.castShadow = o.receiveShadow = true;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!(m instanceof T.MeshStandardMaterial) || seen.has(m)) continue;
          seen.add(m);
          finish(m, name === "chen-jiageng");
        }
      });
      scene.userData.lightAddedMeshes?.(sculpture);
      scene.add(sculpture);
    }),
  );
}
