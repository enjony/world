import { readFinishes } from "./finishes";
import finishesUrl from "./assets/finishes.bin?url&chunks";
import { resources } from "./resources";
import * as T from "three";
import { hill, decode, width, height, resolution, xMin, zMin } from "./land";
import type { Light } from "./daylight";
import surveyUrl from "./assets/cover.bin?url&chunks";

// One land-use code per ground cell. The tree canopy is symbolised at
// cartographic scale. All the walls, arcades and roofs remain actual meshes.
export const inks = [
  0xeae5db, 0x162b10, 0x334b26, 0x496239, 0x637b4d, 0x819469, 0xb3baa2, 0x436927, 0x23470e,
  0x83a345, 0x437b76, 0x5e9699, 0x72a8ad, 0x34a2c7, 0x606475, 0xaea0a0, 0xd0c7c4, 0xf8f2f2,
  0x332e30, 0x73696c, 0x877e84, 0xf3535e, 0xe18b74, 0x80ca75, 0xe8bf95, 0xe8be90, 0x896737,
  0x46e595, 0xad7679, 0xa1b780, 0x634d32, 0xe8caae,
];
export async function chartGround(uniforms: Light, panels: number) {
  const [survey] = await Promise.all([
    resources.read(surveyUrl),
    readFinishes(uniforms, panels, finishesUrl),
  ]);
  const cells = decode(survey, 5, inks.length - 1);
  const rgb = new Uint8Array(cells.length * 4);
  for (let i = 0; i < cells.length; i++) {
    const code = cells[i]!;
    const value = inks[code]!;
    rgb[i * 4] = value >> 16;
    rgb[i * 4 + 1] = value >> 8;
    rgb[i * 4 + 2] = value;
    rgb[i * 4 + 3] =
      code === 0 ? 0 : code <= 9 || code === 29 ? 255 : code >= 10 && code <= 13 ? 125 : 48;
  }
  const cover = new T.DataTexture(rgb, width, height);
  cover.magFilter = T.LinearFilter;
  cover.minFilter = T.LinearMipmapLinearFilter;
  cover.generateMipmaps = true;
  cover.needsUpdate = true;
  const mat = new T.ShaderMaterial({
    uniforms: { cover: { value: cover }, meadow: uniforms.meadow, grain: uniforms.asphalt },
    vertexShader: `
    varying vec2 site;varying float slope;
    void main(){
      site=position.xz+vec2(position.y,-position.y);
      slope=dot(normal,normalize(vec3(.62,.76,.25)))-.76;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    varying vec2 site;varying float slope;
    uniform sampler2D cover;
    uniform sampler2D grain;
    uniform sampler2D meadow;
    float ripple(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float wavelet(vec2 p){
      vec2 cell=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(ripple(cell),ripple(cell+vec2(1,0)),f.x),
                 mix(ripple(cell+vec2(0,1)),ripple(cell+1.),f.x),f.y);
    }
    float stripe(float a,float width,float pixel){
      return (1.-smoothstep(max(.0,width-.5*pixel),width+.5*pixel,abs(a)))*min(1.,width*2./pixel);
    }
    void main(){
      vec2 uv=(site+vec2(1536.,1152.))/vec2(3072.,1536.);
      vec4 land=texture2D(cover,uv);
      vec2 p=site;
      // Frequencies are in local metres. Filter the engraved marks back
      // into their base inks before they become subpixel in an overview.
      float footprint=length(fwidth(p));
      float close=1.-smoothstep(.56,1.67,footprint);
      float grainA=texture2D(grain,p*.043).r-.5;
      float grainB=texture2D(grain,p*.083).r-.5;
      float trees=texture2D(meadow,p*.071).g-.18;
      float forest=smoothstep(.69,.91,land.a);
      float wet=smoothstep(.36,.454,land.a)*(1.-smoothstep(.533,.613,land.a));
      float mask=smoothstep(0.,.18,land.a);
      vec3 color=land.rgb*(1.+mask*(.059*grainA+.085*grainB));
      float crowns=sin(.87*p.x+.74*p.y+15.*grainA)*sin(.95*p.y-.42*p.x+18.*grainB);
      color*=1.+forest*(.57*trees+.11*slope+.145*close*crowns);
      // A wind-streak pattern on the lakes, quiet within the square pools.
      vec2 water=vec2(p.x+p.y,p.x-p.y);
      if(wet>0. && close>0.){
        float tilt=wavelet(water*.31);
        water.y+=.11*water.x+tilt*.87;
        float height=wavelet(water*vec2(.58,1.18))+.24*wavelet(water*vec2(.9,2.01));
        float reflection=smoothstep(.54,.83,height)-.39;
        color+=wet*close*(1.-smoothstep(.06,.136,land.b-land.g))*reflection*vec3(.166,.197,.211);
      }
      // Lanes in the same local frame as the walkable running tracks.
      bool north=p.x>0.;
      vec2 field=p-(north?vec2(724.,-219.):vec2(-564.,79.));
      float radius=length(vec2(max(0.,abs(field.x)-(north?42.:34.)),field.y));
      float lane=radius-(north?33.:22.);
      float px=max(fwidth(radius),.01);
      if(lane>-.33 && lane<10.2 && land.r>land.g+.21){
        float line=abs(fract(lane/1.22+.5)-.5)*1.22;
        color=mix(color,vec3(.995,.946,.903),.91*stripe(line,.096,px)*close);
      }
      vec2 distanceToJoint=abs(fract(p*.5+.5)-.5);
      float joints=1.-smoothstep(.0,.107,min(distanceToJoint.x,distanceToJoint.y));
      float paving=mask*(1.-forest)*(1.-wet)*smoothstep(.59,.79,land.r);
      color-=paving*(.006+close*.055*joints);
      gl_FragColor=vec4(color,1.);
    }`,
  });
  const rect = new T.PlaneGeometry(width * resolution, height * resolution, 512, 256);
  rect.rotateX(-Math.PI / 2);
  rect.translate(xMin + (width * resolution) / 2, -0.05, zMin + (height * resolution) / 2);
  const vertices = rect.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    const code =
      cells[Math.floor((z - zMin) / resolution) * width + Math.floor((x - xMin) / resolution)] ?? 0;
    // Isometric key: a horizontal contour moves towards the observer by
    // (-y,+y) when it is lifted onto the terrain. Preserve paths at grade.
    if (code >= 1 && code <= 5) {
      const y = Math.min(42, hill(x, z) * 0.37);
      vertices.setXYZ(i, x - y, y - 0.05, z + y);
    }
  }
  rect.computeVertexNormals();
  const mesh = new T.Mesh(rect, mat);
  mesh.name = "校区林地与水系";
  return mesh;
}
