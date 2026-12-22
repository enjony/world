import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { colonnades } from "./survey";
import type { Light } from "./daylight";

// Only the nearest gallery contributes a gloss pass. A rough reflection of
// the actual pillars falls over the lit stone, leaving the grout unpolished.
export function galleryFloor(light: Light) {
  const plane = new Reflector(new T.PlaneGeometry(1, 2.646), {
    textureWidth: 420,
    textureHeight: 252,
    multisample: 0,
    clipBias: 0.00004,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: new T.Matrix4() },
      },
      vertexShader: `
     uniform mat4 textureMatrix;
     varying vec4 projected;
     varying vec3 site;
     void main(){
      projected=textureMatrix*vec4(position,1.);
      site=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
     }`,
      fragmentShader: `
     uniform sampler2D tDiffuse;
     uniform sampler2D slate;
     uniform float fade;
     varying vec4 projected;
     varying vec3 site;
     void main(){
      vec2 coord=site.xz;
      vec2 cell=coord/vec2(.86,.664);
      vec2 pixels=max(fwidth(cell),vec2(.001));
      vec2 edges=abs(fract(cell+.5)-.5);
      vec2 joint=1.-smoothstep(vec2(.001),.006+pixels*.54,edges);
      float seam=max(joint.x*min(1.,.008/pixels.x),joint.y*min(1.,.011/pixels.y));
      float grain=texture2D(slate,coord*.286).r;
      float reflection=pow(1.-max(0.,normalize(cameraPosition-site).y),4.);
      vec2 grit=texture2D(slate,coord*.094).rg-.5;
      vec2 st=projected.xy/projected.w+grit*.009;
      vec2 r=vec2(.0041,.007)*(.72+grain);
      vec3 colour=texture2D(tDiffuse,st).rgb*2.;
      colour+=texture2D(tDiffuse,st+r).rgb+texture2D(tDiffuse,st-r).rgb;
      colour+=texture2D(tDiffuse,st+r*vec2(-1.,1.)).rgb+texture2D(tDiffuse,st+r*vec2(1.,-1.)).rgb;
      gl_FragColor=vec4(mix(colour/6.,vec3(.052,.035,.019),seam),fade*(.04+.31*reflection+.07*grain+.22*seam));
      #include <colorspace_fragment>
     }`,
    },
  });
  plane.name = "Polished gallery stone";
  const mat = plane.material as T.ShaderMaterial;
  const fade = { value: 0 };
  Object.assign(mat.uniforms, { slate: light.slate, fade });
  mat.transparent = true;
  mat.depthWrite = false;
  plane.rotation.x = -Math.PI / 2;
  plane.visible = false;
  return {
    plane,
    update(eye: T.Vector3, beauty: boolean) {
      plane.visible = false;
      if (!beauty || eye.y > 4 || eye.y < 0.15) return;
      for (const [left, right, z] of colonnades) {
        const d = Math.max(0, Math.abs(eye.z - z) - 1.47, left - eye.x, eye.x - right);
        if (d > 6) continue;
        fade.value = 1 - T.MathUtils.smoothstep(d, 0.6, 6);
        plane.position.set((left + right) / 2, 0.04, z);
        plane.scale.x = right - left - 0.42;
        plane.visible = true;
        break;
      }
    },
  };
}
