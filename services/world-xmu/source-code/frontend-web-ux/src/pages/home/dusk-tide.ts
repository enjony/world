import * as T from "three";
import type { Campus } from "./campus";
import { seaLevel, tideStations, tideTime } from "./beach-profile";
import { noise } from "./noise";
import { terrainHeight } from "./relief";

// Distances across the sand in metres. A 4 m terrain cell can leave a
// corner up to 1.3 m beyond the shoreline above sea level. Keep the wash
// opaque over that corner, then fade it where the lip meets the water.
const profile = [
  -1.87, -1.32, -0.62, -0.21, 0, 0.32, 0.9, 1.8, 2.7, 3.8, 5, 6.4, 8, 10, 12, 14, 16,
];
export function tideGeometry(high: boolean) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const width = profile.length;
  for (const { x, z, scale, depth } of tideStations(high)) {
    const edge = Math.max(seaLevel + 0.025, terrainHeight(x, z) + 0.012);
    const stretch = T.MathUtils.clamp(depth / profile.at(-1)!, 0.002, 1);
    for (const offset of profile) {
      const d = offset > 0 ? offset * stretch : offset;
      const pz = z - d / scale;
      const height =
        d < 0
          ? T.MathUtils.lerp(edge, seaLevel - 0.045, d / profile[0]!)
          : Math.max(seaLevel + 0.025, terrainHeight(x, pz) + 0.012);
      const k = positions.length / 3;
      if (k >= width && offset !== profile[0])
        indices.push(k - width - 1, k - 1, k, k - width - 1, k, k - width);
      positions.push(x, height, pz);
      uv.push(x, d, offset);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("wash", new T.Float32BufferAttribute(uv, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function tideLine(c: Campus) {
  const geometry = tideGeometry(c.high);

  // Damp sand is darker and smoother than the rippled dry foreshore. A
  // single noise field breaks up the water mark and the finer grains.
  const material = new T.MeshLambertMaterial({ transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    shader.uniforms.time = tideTime;
    shader.vertexShader =
      "attribute vec3 wash; varying vec3 tide;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n tide=wash;",
      );
    shader.fragmentShader =
      "varying vec3 tide; uniform sampler2D grain; uniform float time;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      float ripple=texture2D(grain, tide.xy*vec2(.0024,.014)).r;
      float fleck=texture2D(grain,tide.xy*.173).r;
      float grit=texture2D(grain,tide.xy*.034).r;
      float edge=tide.y + .53*sin(tide.x*.26)+.23*sin(tide.x*.73)+1.89*ripple;
      float wet=1.-smoothstep(3.2,7.2,edge);
      vec3 sand=mix(vec3(.61,.451,.282), vec3(.315,.222,.155),wet);
      diffuseColor.rgb=sand*(.55+.27*ripple+.29*grit+.34*fleck);
      diffuseColor.a=(1.-smoothstep(8.,15.,tide.z+edge-tide.y))*smoothstep(-1.48,-1.29,tide.y);
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      float grazing = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=wet*grazing*vec3(.19,.234,.264)*(.53+.47*grit)*length(outgoingLight);
      float runup=.52+.36*sin(time*1.48+tide.x*.105)+.18*sin(tide.x*.37+time);
      float swash=tide.y-runup-.88*(ripple-.5)-.34*(grit-.5);
      float foam=1.-smoothstep(-.12,.18,swash);
      float froth=smoothstep(.29,.83,fleck*.51+grit*.49);
      float lace=1.-smoothstep(.04,.22,abs(swash));
      float seaward=1.-smoothstep(-1.27,-.28,tide.y);
      vec3 whitewater=mix(vec3(.28,.51,.55),vec3(.9,.97,.98),min(1.,froth+.26*lace));
      whitewater=mix(whitewater,vec3(.21,.34,.34)+.24*grit,seaward);
      whitewater*=clamp(length(outgoingLight)*2.,.03,1.);
      outgoingLight=mix(outgoingLight,whitewater,foam*mix(.47+.44*froth,.99,seaward)+.11*lace);
      #include <opaque_fragment>
      `,
        );
  };
  const surface = new T.Mesh(geometry, material);
  surface.receiveShadow = surface.userData.ground = true;
  c.scene.add(surface);
}
