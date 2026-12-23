import { whenWarm } from "../../shared/warm";
import { afterPlayable, daylight, surroundings } from "./daylight";
import * as T from "three";

// Two 4 x 2 atlases. The first carries relative albedo, the second packs
// tangent normals in RG and roughness in B. Preserve hand-picked base tints.
const library =
  surroundings +
  `
uniform sampler2D surfaces;
uniform sampler2D relief;
uniform float detailWeight;
vec3 surfaceCoordinates(vec3 p,vec3 n,vec3 tint) {
  vec3 a=abs(n);
  vec2 uv=a.y>.65?p.xz:(a.x>a.z?vec2(p.z,p.y):p.xy);
  if(p.y<.04 && tint.g>tint.r*1.7 && tint.g>tint.b*1.4) return vec3(p.xz/6.,1.);
  if(p.y<.007 && tint.r<.28 && tint.b>.08) return vec3(p.xz/6.,0.);
  if(p.y<.04 && tint.r>.32) return vec3(p.xz/4.,5.);
  if(p.y>.4 && n.y>.35 && n.y<.99 && (tint.r>tint.g*2. || (tint.g>tint.r*2.1 && tint.b>tint.g*.49)))return vec3(p.xz/4.,4.);
  if(p.y>.045 && tint.b>tint.r*1.55 && tint.g<tint.b*1.2) return vec3(0.,0.,-2.);
  if(p.y>.12 && tint.r>.086 && tint.g<tint.r*.54 && tint.g>.055 && tint.b>.024) return vec3(uv/2.8,6.);
  if(p.y>.12 && tint.r>.31 && tint.g>.14 && tint.g<tint.r*.68) return vec3(uv/2.35,7.);
  if(p.y>.1 && tint.r>.2 && tint.b>.09 && tint.g>.14) return vec3(uv/2.9,3.);
  return vec3(0.,0.,-1.);
}
`;
const lookup = `
float gloss=0.;
vec3 wn=inverseTransformDirection(normal,viewMatrix);
vec3 coord=SURFACE_COORD;
vec2 tiled=coord.xy;
vec2 grid=vec2(.25,.5);
vec2 dx=dFdx(tiled)*grid,dy=dFdy(tiled)*grid;
vec3 dpX=dFdx(-vViewPosition),dpY=dFdy(-vViewPosition);
vec2 texUV=(vec2(mod(coord.z,4.),floor(coord.z/4.))+fract(tiled)*.994+.003)*grid;
if(coord.z>=0. && detailWeight>0.){
  vec3 albedo=textureGrad(surfaces,texUV,dx,dy).rgb;
  vec3 nr=textureGrad(relief,texUV,dx,dy).rgb;
  float fade=detailWeight*(1.-smoothstep(.006,.09,max(length(dx),length(dy))));
  vec3 t=normalize(dpX*dy.y-dpY*dx.y);
  vec3 b=normalize(dpY*dx.x-dpX*dy.x);
  vec2 tilt=(nr.xy*2.-1.)*sign(dx.x*dy.y-dx.y*dy.x);
  normal=normalize(normal+(t*tilt.x+b*tilt.y)*fade*(coord.z==3.?.31:.95));
  diffuseColor.rgb*=mix(vec3(1.),clamp(albedo*2.,.27,1.87),fade*.89);
  gloss=(1.-nr.b)*fade*.28;
}else if(coord.z < -1.5){
  gloss=.43;
  vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  vec3 sky=skyColor(refl,vec3(.131,.31,.49));
  vec3 glass=mix(vec3(.012,.029,.031),sky,smoothstep(-.08,.29,refl.y));
  diffuseColor.rgb=mix(diffuseColor.rgb,glass,.68);
  WINDOW_PANES
}
`;
const shine = `
vec3 reflected=reflect(-normalize(vViewPosition),normal);
float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
float glint=max(dot(reflected,normalize(mat3(viewMatrix)*vec3(14.,43.,49.))),0.);
outgoingLight+=gloss*(.26*pow(glint,23.)+rim*.12);
#include <opaque_fragment>
gl_FragColor.a=1.-gloss;
`;

// Procedural muntins, interior blinds and reflected tree line, at metre scale.
const windows = `
  vec3 p=vStone;
  float u=dot(p.xz,vec2(wn.z,-wn.x));
  if(abs(wn.y)<.1 && p.y>1.2) {
    vec2 aperture=vec2(u/.928,p.y/1.137);
    float pixelSpan=length(fwidth(aperture));
    float mask=1.-smoothstep(.14,.85,pixelSpan);
    float room=texture2D(grain,(floor(aperture*vec2(.34,.314))+.5)/256.).r;
    vec2 seam=abs(fract(aperture)-.5);
    float metal=smoothstep(.452,.49,max(seam.x,seam.y))*mask;
    float blinds=step(.67,room)*step(fract(p.y/3.62),room*.68);
    diffuseColor.rgb*=mix(.86,.44+room*.65,mask);
    diffuseColor.rgb+=vec3(.21,.169,.107)*blinds*mask;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.247,.25),metal);
    gloss*=1.-metal;
  }
`;

type Shader = Parameters<T.Material["onBeforeCompile"]>[0];
export function surfaceMaps(renderer: T.WebGLRenderer) {
  const base = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  base.needsUpdate = true;
  const surfaces = { value: base as T.Texture },
    relief = { value: base as T.Texture },
    detailWeight = { value: 0 };

  // Wait for the district transfer. Decode in parallel with indexing the
  // roofs instead of delaying the first frame or competing with geometry.
  const canvas = renderer.domElement;
  const schedule = () => {
    requestAnimationFrame(async () => {
      try {
        const maps = await readMaps(renderer);
        surfaces.value = maps[0]!;
        relief.value = maps[1]!;
        const start = performance.now();
        document.getElementById("world")!.dataset.materials = "ready";
        function fade(t: number) {
          detailWeight.value = T.MathUtils.clamp((t - start) / 580, 0, 1);
          if (detailWeight.value < 1) requestAnimationFrame(fade);
        }
        requestAnimationFrame(fade);
      } catch {
        document.getElementById("world")!.dataset.materials = "fallback";
      }
    });
  };
  // An early menu visit can finish the district download before the first
  // frame. Listen before input starts and wait for both milestones.
  const start = () => afterPlayable(() => whenWarm(schedule));
  if (canvas.dataset.buildings === "gate")
    canvas.addEventListener("districtdownload", start, { once: true });
  else start();
  return (shader: Shader, type: string) => {
    Object.assign(shader.uniforms, { ...daylight, surfaces, relief, detailWeight });
    const coords = coordinates(type);
    shader.fragmentShader =
      library +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          lookup
            .replace("SURFACE_COORD", coords)
            .replace("WINDOW_PANES", type === "masonry" ? windows : ""),
        )
        .replace("#include <opaque_fragment>", shine);
  };
}

// Decode off the main thread, then stage uploads in separate frames.
// The scene remains playable with the original tints on a failed download.
async function readMaps(renderer: T.WebGLRenderer) {
  const { imageBlob } = await import("../../shared/images");
  const maps: T.Texture[] = [];
  async function upload(blob: Blob) {
    const image = await createImageBitmap(blob, {
      imageOrientation: "flipY",
      colorSpaceConversion: "none",
    });
    await new Promise(requestAnimationFrame);
    const map = new T.Texture(image);
    map.addEventListener("dispose", () => image.close());
    maps.push(map);
    map.flipY = false;
    map.anisotropy = 4;
    map.needsUpdate = true;
    renderer.initTexture(map);
  }
  const controller = new AbortController();
  try {
    // Use the same two optional slots for both atlases. The second one can
    // start downloading while the first is decoded and uploaded to the GPU.
    const surfaces = await imageBlob("/assets/materials/surfaces-v1.webp");
    const relief = imageBlob("/assets/materials/relief-v1.webp", controller.signal);
    // Observe early network failures while the first upload is running.
    void relief.catch(() => {});
    await upload(surfaces);
    await upload(await relief);
    return maps;
  } catch (error) {
    controller.abort();
    for (const map of maps) map.dispose();
    throw error;
  }
}

function coordinates(type: string) {
  // The south wall of the College of Arts is rendered plaster. Preserve
  // the subtle grain, studio glazing and hand-built mullions without a
  // second layer of stone blocks or procedurally generated window frames.
  if (type === "plaster") return "(vColor.b>vColor.r*1.55?vec3(0.,0.,-2.):vec3(0.,0.,-1.))";
  if (type === "masonry") return "surfaceCoordinates(vStone,wn,vColor.rgb)";
  // Atlas rows are flipped at upload. Roads, grass, sand and pavers
  // occupy cells 0, 1, 2 and 5 respectively. Keep paint lines untextured.
  return type === "grass"
    ? "vec3(lawnWorld.xz/(campusFinish==5.?3.6:5.4),campusFinish)"
    : "vec3(lawn/4.,2.)";
}
