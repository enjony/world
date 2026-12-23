import * as T from "three";
import { lakeLevel, lakeDistance } from "./landform";
import { common, type Light } from "./light";

// A shallow, opaque bed under a wind-ruffled surface. The bank is the same
// signed distance field used by the terrain and the player's collision test.
// Limit the mesh to the basin so it never leaks across the lower entry lawn.
function basin() {
  const g = new T.PlaneGeometry(272, 186, 224, 156);
  g.rotateX(-Math.PI / 2);
  g.translate(71, lakeLevel, -164);
  const vertices = g.getAttribute("position");
  const bank = new Float32Array(vertices.count);
  for (let i = 0; i < vertices.count; i++)
    bank[i] = -lakeDistance(vertices.getX(i), vertices.getZ(i));
  g.setAttribute("basin", new T.BufferAttribute(bank, 1));
  const indices = g.getIndex()!;
  const kept: number[] = [];
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i),
      b = indices.getX(i + 1),
      c = indices.getX(i + 2);
    if (Math.max(bank[a]!, bank[b]!, bank[c]!) >= -0.7) kept.push(a, b, c);
  }
  g.setIndex(kept);
  g.computeBoundingBox();
  return g;
}

// The maps need the same shoreline and shadows, but no camera mirror.
export function lakeShader(optics?: { waves: string; finish: string }) {
  return (
    common +
    `
   varying float bank;
   varying vec3 p;
   ${optics?.waves ?? ""}
   void main(){
    if(uDepthOnly>.5||bank<-.7)discard;
    if(uWhite>.5){
     vec3 pool=mix(vec3(.62,.779,.81),vec3(.386,.648,.71),smoothstep(0.,8.,bank));
     gl_FragColor=vec4(pool*(.8+.2*shadow(p,vec3(0,1,0))),1.);return;
    }
    ${optics ? "if(uMap>.5&&uLayer==0)" : ""}{
     vec2 q=p.xz-vec2(71.,-164.);
     vec2 uv=vec2(dot(q,vec2(.777146,-.62932)),dot(q,vec2(.62932,.777146)));
     float ripple=noise(vec2(uv.x*.52,(uv.y+uv.x*.78)*1.25));
     vec3 blue=mix(vec3(.022,.259,.345),vec3(.082,.598,.716),smoothstep(0.,14.,bank)*(.68+.32*max(0.,1.-abs(length(q)-48.)*.02)));
     blue+=vec3(-.002,.086,.075)*exp(-.0005*dot(q-vec2(49.,30.),q-vec2(49.,30.)));
     blue*=.93+.12*ripple;
     gl_FragColor=vec4(blue*(.71+.29*shadow(p,vec3(0,1,0))),1.);return;
    }
    ${optics?.finish ?? ""}
   }`
  );
}

export function lake(light: Light) {
  const surface = new T.Mesh(
    basin(),
    new T.ShaderMaterial({
      uniforms: { ...light.uniforms },
      vertexShader: `
    attribute float basin;
    varying float bank;
    varying vec3 p;
    void main(){
     p=position;bank=basin;
     gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
      fragmentShader: lakeShader(),
    }),
  );
  surface.name = "Twin lakes";
  return surface;
}
