import * as T from "three";
import { Campus } from "./campus";
import { noise } from "./noise";
import { studyLight } from "./light-study";

// Gate stone is cut in local courses. A separate small batch lets the lettering,
// flower beds and foliage keep their usual materials and shadow settings.
export function gateStone(
  c: Campus,
  draw: (g: Campus) => void,
  x: number,
  z: number,
  axis: number,
  kind: number,
) {
  const group = new Campus(c.scene, c.game, c.high);
  group.lot = c.lot;
  group.finishKey = "gate" + kind;
  group.seed = c.seed;
  group.place(x, z, axis);
  draw(group);
  c.seed = group.seed;
  group.flush();
}

export function gateFinish(kind: number) {
  const [x, z, axis] = (
    [
      [-745.8, -510, -1.972],
      [-1160.8, -308.2, -2.026],
      [-283.3, 155, 0.113],
    ] as const
  )[kind]!;
  const material = new T.MeshLambertMaterial({ flatShading: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightWeight = studyLight.nightWeight;
    shader.uniforms.grain = { value: noise };
    shader.uniforms.gate = { value: new T.Vector4(x, z, Math.cos(axis), Math.sin(axis)) };
    shader.uniforms.style = { value: kind };
    shader.vertexShader =
      "uniform vec4 gate; varying vec3 localGate;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec3 w=(instanceMatrix*vec4(transformed,1.)).xyz;
      vec2 d=w.xz-gate.xy;
      localGate=vec3(dot(d,vec2(gate.z,-gate.w)),w.y,dot(d,gate.wz));
      #include <project_vertex>
    `,
      );
    shader.fragmentShader =
      "uniform float nightWeight,style; uniform sampler2D grain; varying vec3 localGate;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec3 q=localGate;
      vec2 g=vec2(q.x+.73*q.z,q.y);
      float scale=style>1.5?.72:style>.5?1.19:.64;
      vec2 cell=vec2((g.x+.9*mod(floor(g.y/scale),2.))/(scale*2.5),g.y/scale);
      vec2 seam=min(fract(cell),1.-fract(cell))*vec2(scale*2.5,scale);
      float grout=1.-smoothstep(.005,.022,min(seam.x,seam.y));
      float flecks=texture2D(grain,g*.29).r;
      float veins=texture2D(grain,g*.023).r;
      float age=texture2D(grain,(floor(cell)+.5)/256.).r;
      float ashlar=step(.19,vColor.r)*step(.17,vColor.g)*step(.09,vColor.b)*step(.035,q.y);
      float edge=max(fwidth(g.y),fwidth(g.x));
      float contact=smoothstep(0.,.83,q.y);
      diffuseColor.rgb*=mix(1.,(.65+.27*flecks+.22*veins+.17*age)*(1.-.53*grout*(1.-smoothstep(.035,.135,edge)))*(.74+.26*contact),ashlar);
    `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
      #include <emissivemap_fragment>
      float side=abs(q.x);
      float flood=0.;
      if(style>1.5){
        float spread=.54+.115*q.y;
        float dist=min(abs(side-5.),abs(side-14.2));
        flood=(.11+1.4*exp(-pow(dist/spread,2.)))*exp(-q.y*.14);
        flood+=.43*exp(-abs(q.y-11.3)*1.2)*step(side,4.1);
        flood+=.75*exp(-abs(q.y-5.66)*1.2)*step(7.,side);
      }else if(style>.5){
        float beam=exp(-abs(7.-q.y)*.38);
        flood=.14+.86*beam+.33*exp(-abs(7.5-side)*2.)*exp(-.1*q.y);
      }else{
        flood=.14+.62*exp(-abs(4.8-side)*1.2)+.18*exp(-abs(q.y-11.));
      }
      totalEmissiveRadiance+=diffuseColor.rgb*ashlar*(vec3(.165,.157,.145)+nightWeight*(vec3(1.,.52,.18)*flood-.14));
    `,
        );
  };
  return material;
}
