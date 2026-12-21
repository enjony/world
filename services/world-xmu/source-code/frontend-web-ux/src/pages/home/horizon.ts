import * as T from "three";
import { noise } from "./noise";
import samples from "./hills.json" with { type: "json" };
import { bounds } from "../../../../backend-service/landmarks";

// Local metre grid resampled from the Mapzen Terrarium tiles. Blend out the
// height field inside the playable map so no route disappears below the DEM.
export function hills(scene: T.Scene) {
  const geo = new T.PlaneGeometry(3200, 3200, 64, 64)
    .rotateX(-Math.PI / 2)
    .translate(-200, 0, -800);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const outside = Math.max(pos.getX(i) - bounds.east, bounds.north - pos.getZ(i));
    const fade = T.MathUtils.smoothstep(outside, 0, 363);
    pos.setY(i, -3 + Math.max(0, samples[i]! - 6) * fade);
  }
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, hillsideMaterial());
  mesh.userData.ground = true;
  scene.add(mesh);
}

function hillsideMaterial() {
  const mat = new T.MeshLambertMaterial({ color: "#355c36", side: T.DoubleSide });
  mat.fog = false;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    shader.vertexShader =
      "varying vec3 slope;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n slope=position;",
      );
    shader.fragmentShader =
      "uniform sampler2D grain; varying vec3 slope;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 at=slope.xz+vec2(.35,.55)*slope.y;
      float belt=texture2D(grain,at*.00016).r;
      float trees=texture2D(grain,at*.00091).r;
      float canopy=texture2D(grain,at*.004).r;
      float rock=smoothstep(.61,.85,.45*belt+.32*trees+.23*canopy);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.194,.116),rock);
      diffuseColor.rgb*=.15+.38*belt+.51*trees+.74*canopy;
    `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float haze=1.-exp(-length(cameraPosition-slope)*.00031);
      outgoingLight=mix(outgoingLight,vec3(.26,.417,.534),haze);
      #include <opaque_fragment>
    `,
    );
  };
  return mat;
}
