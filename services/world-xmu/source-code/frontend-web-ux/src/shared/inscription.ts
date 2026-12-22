import type { MeshStandardMaterial } from "three";

export const inscription = "陈嘉庚铜像 · 铭文";

// The raised gold letters sit in the plinth's shadow on some devices.
// Reflect the existing sky and ground light where no environment map is present.
export function gild(m: MeshStandardMaterial, night = { value: 0 }) {
  m.customProgramCacheKey = () => "sculpture-gilding";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.plazaNight = night;
    shader.fragmentShader =
      "uniform float plazaNight;\n" +
      shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `
        #if NUM_HEMI_LIGHTS > 0 && !defined(USE_ENVMAP)
          vec3 reflected = reflect(-geometryViewDir, geometryNormal);
          radiance += getHemisphereLightIrradiance(hemisphereLights[0], reflected);
          // Approximate warm plaza light in the gold's specular reflection.
          radiance += vec3(.65, .53, .38) * plazaNight;
        #endif
        #include <lights_fragment_end>`,
      );
  };
}
