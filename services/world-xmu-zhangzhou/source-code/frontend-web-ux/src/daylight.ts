import { first } from "./first-textures";
import { finishesCode } from "./surfaces";
import { readImage, resources, type Source } from "./resources";
import { attributes, faces } from "./finishes";
import * as T from "three";
import sunset from "./assets/evening.webp?url&chunks";
import sky from "./assets/heavens.webp?url&chunks";
import rock from "./assets/granite.webp?url&lite";
import tiles from "./assets/tiles.webp?url&lite";
import meadow from "./assets/meadow.webp?url&lite";
import paving from "./assets/paving.webp?url&lite";
import tar from "./assets/tar.webp?url&lite";
import bark from "./assets/bark.webp?url&lite";
import bough from "./assets/bough.webp?url&lite";
import palm from "./assets/palm.webp?url&lite";
import leaf from "./assets/leaf.webp?url&chunks";

export function daylight(renderer: T.WebGLRenderer, scene: T.Scene, small: boolean) {
  const sample = (srgb = false, repeat = true) => {
    const map = new T.Texture();
    map.anisotropy = Math.min(small ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
    map.wrapS = T.RepeatWrapping;
    if (repeat) map.wrapT = T.RepeatWrapping;
    if (srgb) map.colorSpace = T.SRGBColorSpace;
    return { value: map };
  };
  const uniforms = {
    facade: { value: new T.Texture() },
    facadePlane: { value: new T.Vector3() },
    facadeWeight: { value: 0 },
    facadeMatrix: { value: new T.Matrix4() },
    ...attributes(),
    sunsetSky: sample(true, false),
    sunsetReady: { value: 0 },
    heavens: sample(true, false),
    cloudTime: { value: 0 },
    sunVector: { value: new T.Vector3(0.54, 1.09, 0.75).normalize() },
    slate: sample(),
    tileMap: sample(),
    meadow: sample(true),
    paving: sample(),
    asphalt: sample(),
    bark: sample(),
    palmMap: sample(true, false),
    branchMap: sample(true, false),
    leafMap: sample(true, false),
    dusk: { value: 0 },
    mapMode: { value: 0 },
    inspectLayer: { value: 0 },
  };
  const base = { slate: rock, tileMap: tiles, meadow, asphalt: tar };
  const walk = {
    ...base,
    heavens: sky,
    paving,
    bark,
    palmMap: palm,
    branchMap: bough,
    leafMap: leaf,
  };
  type Surface = keyof typeof walk;
  // A survey may open during a texture upgrade. Never replace a sharper
  // surface with a late preview, or stall a foreground load behind idle work.
  const pending = new Map<Source, Promise<void>>();
  const quality = new Map<Surface, number>();
  // A slow connection or Data Saver must not turn off the compact first
  // frame. The network policy only decides whether higher tiers follow.
  const progressive = import.meta.env.PROD;
  // The full panorama takes tens of milliseconds to upload on some GPUs.
  // Decode it in the background, then commit it on the next still walk frame.
  let skyUpgrade: (() => void) | undefined;
  function paint(key: Surface, source: Source, level: number, extra = false) {
    if ((quality.get(key) ?? 0) >= level) return;
    const existing = pending.get(source);
    if (existing) {
      if (!extra) void resources.read(source).catch(() => {});
      return existing;
    }
    const task = readImage(source, extra)
      .then((image) => {
        if ((quality.get(key) ?? 0) >= level) {
          if ("close" in image) image.close();
          return;
        }
        const apply = () => {
          const map = uniforms[key].value;
          if (map.image) {
            map.dispose();
            if (typeof ImageBitmap !== "undefined" && map.image instanceof ImageBitmap)
              map.image.close();
          }
          map.image = image;
          map.needsUpdate = true;
          quality.set(key, level);
          // Opaque colour and sky changes have no influence on occluders.
          if (key === "palmMap" || key === "leafMap" || key === "branchMap") lastAngle = -100;
        };
        if (extra && key === "heavens" && level === 3) skyUpgrade = apply;
        else apply();
      })
      .finally(() => pending.delete(source));
    pending.set(source, task);
    return task;
  }
  function prepare(plan: boolean) {
    const quick = !plan && progressive;
    const sources = quick ? first : walk;
    return Promise.all(
      (Object.keys(plan ? base : sources) as Surface[]).map((key) =>
        paint(key, sources[key], quick ? 1 : 2),
      ),
    );
  }
  let evening: Promise<void> | undefined;
  function prepareEvening() {
    return (evening ??= readImage(sunset)
      .then((image) => {
        const map = uniforms.sunsetSky.value;
        map.image = image;
        map.needsUpdate = true;
        uniforms.sunsetReady.value = 1;
      })
      .catch(() => {
        evening = undefined;
      })); // Keep the analytic horizon if the optional sky is unavailable.
  }
  async function refine(invalidate: () => void) {
    if (small && !progressive) return false;
    const sources = small ? walk : { leafMap: leaf, ...(await import("./fine-textures")).detail };
    for (const key of Object.keys(sources) as Surface[]) {
      await paint(key, sources[key], small ? 2 : 3, true)?.catch(() => {});
      if (key === "heavens" && skyUpgrade) invalidate();
    }
    return true;
  }
  const skyMaterial = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 direction;
  void main(){
    direction = position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position.z=gl_Position.w;
  }`,
    fragmentShader:
      skyCode +
      `
   varying vec3 direction;
   void main(){
    vec3 rd=normalize(direction);
    vec3 sky=skyLight(rd);
    float sun=pow(max(dot(rd,sunVector),0.),960.);
    sky+=sun*vec3(.4,.35,.28);
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(10, 44, 24), skyMaterial);
  dome.frustumCulled = false;
  dome.renderOrder = 5;
  scene.add(dome);
  const hemi = new T.HemisphereLight(0xdaeaff, 0xe8c9ac, 1.68);
  const sun = new T.DirectionalLight(0xfff0d6, 2.57);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 3072);
  sun.shadow.bias = -0.000095;
  sun.shadow.normalBias = 0.075;
  sun.shadow.radius = 2.3;
  const reach = small ? 78 : 118;
  const clip = sun.shadow.camera;
  Object.assign(clip, {
    left: -reach,
    right: reach,
    bottom: -reach,
    top: reach,
    near: 1,
    far: 680,
  });
  clip.updateProjectionMatrix();
  const fog = new T.FogExp2(0xd2dee2, 0.00108);
  scene.fog = fog;
  scene.add(hemi, sun, sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const last = new T.Vector3(1e5, 1e5, 1e5);
  let lastAngle = -100,
    lastMap = false;
  return {
    uniforms,
    dome,
    prepare,
    prepareEvening,
    refine,
    settle() {
      skyUpgrade?.();
      skyUpgrade = undefined;
    },
    refresh() {
      lastAngle = -100;
    },
    update(eye: T.Vector3, t: number, evening: number, map: boolean) {
      uniforms.cloudTime.value = t;
      uniforms.dusk.value = evening;
      uniforms.mapMode.value = Number(map);
      const changed = lastAngle !== evening || map !== lastMap;
      const dir = uniforms.sunVector.value;
      if (changed) {
        dome.visible = !map;
        scene.fog = map ? null : fog;
        fog.color.setHex(0xd2dee2).lerp(new T.Color(0x9d8998), evening);
        sun.color.setHex(0xfff6ea).lerp(new T.Color(0xffae65), evening);
        sun.intensity = map ? 0 : 3.44 - evening * 0.52;
        hemi.intensity = map ? Math.PI : 1.34 - evening * 0.54;
        hemi.color.setHex(map ? 0xffffff : 0xcaddff).lerp(new T.Color(0xb3c0f5), evening);
        hemi.groundColor.setHex(map ? 0xffffff : 0xf1d7bc).lerp(new T.Color(0xdb9f87), evening);
        dir.set(0.46 - 0.138 * evening, 0.93 - 0.82 * evening, 0.89 + 0.056 * evening).normalize();
        lastAngle = evening;
        lastMap = map;
      }
      if (changed || eye.distanceToSquared(last) > 100) {
        last.copy(eye);
        const focus = sun.target.position.set(
          Math.round(eye.x / 6) * 6,
          0,
          Math.round(eye.z / 6) * 6 - (eye.z > 108 && Math.abs(eye.x) < 56 ? 60 : 0),
        );
        sun.position.copy(focus).addScaledVector(dir, 334);
        renderer.shadowMap.needsUpdate = !map;
      }
    },
  };
}
export type Light = ReturnType<typeof daylight>["uniforms"];
// Latitude/longitude texture cut just below the photographed horizon.
export const skyCode = `
uniform sampler2D heavens;
uniform sampler2D sunsetSky;
uniform float sunsetReady;
uniform vec3 sunVector;
uniform float dusk;
uniform float cloudTime;
vec3 skyLight(vec3 ray) {
 float el=asin(clamp(ray.y,-.99999,.99999));
 float u=atan(-ray.x,-ray.z)*.15915494+.229+cloudTime*.00008;
 float v=clamp((el*.318309886+.02734375)*1.8962963,.007,.998);
 vec2 st=vec2(u,v);
 vec2 dx=dFdx(st),dy=dFdy(st);
 dx.x-=round(dx.x); dy.x-=round(dy.x);
 vec3 col=textureGrad(heavens,st,dx,dy).rgb;
 col=mix(vec3(.675,.77,.83),col,smoothstep(-.01,.21,el));
 vec3 amber=mix(vec3(1.,.44,.18),vec3(.14,.15,.29),smoothstep(.005,.76,el));
 float sunward=max(0.,dot(ray,sunVector));
 float glare=pow(sunward,16.);
 vec3 evening=amber*(.49+.54*col.r)+col*vec3(.23,.15,.23)+glare*vec3(.64,.36,.15);
 if(dusk>.0001&&sunsetReady>.5){
   // Only the high sky is from the CC0 panorama. Place the measured bright
   // azimuth above the setting sun, leaving the actual shore unobstructed.
   vec2 eveningUV=vec2(u+.8185,clamp(el*.697-.07,.002,.999));
   vec3 clouds=textureGrad(sunsetSky,eveningUV,dx,dy).rgb;
   vec3 haze=mix(vec3(.424,.315,.382),vec3(.994,.457,.163),.78*glare+.16);
   evening=mix(haze,clouds,smoothstep(.015,.225,el));
   evening+=vec3(1.,.473,.137)*(.095*glare+.68*pow(sunward,186.)+1.32*pow(sunward,2600.));
 }
 return mix(col,evening,dusk);
}
`;
export const surfaceData = `
varying vec3 landPosition;
varying vec3 landNormal;
varying vec3 unitPosition;
varying vec4 partInfo;
`;
export function solids(uniforms: Light) {
  const m = new T.MeshStandardMaterial({ roughness: 0.79 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "attribute vec4 surfaceInfo;attribute float firstPanel;varying vec3 localNormal;flat varying float address;flat varying vec2 roomOrigin;\n" +
      surfaceData +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   roomOrigin=instanceMatrix[3].xz+instanceMatrix[3].yy*vec2(1.1,-1.3);partInfo=surfaceInfo;address=firstPanel;localNormal=normal;
   landPosition=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   landNormal=normalize(transformedNormal*mat3(viewMatrix));
   unitPosition=position;
  `,
      );
    shader.fragmentShader =
      skyCode +
      surfaceData +
      faces +
      `
    uniform sampler2D slate;
    uniform sampler2D tileMap;
    uniform float mapMode;
    uniform float inspectLayer;
    ${finishesCode}
    float scoreLine(float v){
     float a=max(.00001,fwidth(v));
     return (1.-smoothstep(.003,.006+a,abs(fract(v+.5)-.5)))*(1.-smoothstep(.11,.33,a));
    }
  ` +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `
   #include <normal_fragment_maps>
   float materialId=mod(partInfo.x,16.);
   vec3 an=abs(landNormal);
   vec2 uv=(an.y>.74?landPosition.xz:(an.x>an.z?landPosition.zy:landPosition.xy));
   vec3 v=normalize(cameraPosition-landPosition);
   float distanceToEye=length(cameraPosition-landPosition);
   float surfaceNoise=texture2D(slate,uv*.316).r-.5;
   float occlusion=(.74+.26*smoothstep(.0,1.12,landPosition.y))*(.79+.21*smoothstep(-.98,.01,landNormal.y));
   if(materialId<.5){
    // Dressed granite panel joints and a fine crystalline surface.
    float panel=max(scoreLine(uv.x/1.82)*.47,scoreLine(uv.y/.91));
    diffuseColor.rgb*=occlusion*(1.+surfaceNoise*.41-.135*panel);
    if(mapMode<.5){
     float broad=texture2D(slate,uv*vec2(.051,.117)).r-.5;
     float rain=texture2D(slate,uv*vec2(.34,.023)).r-.5;
     vec2 edgeMetric=(.5-abs(unitPosition.xy))*partInfo.yz;
     if(abs(localNormal.x)>.5)edgeMetric.x=(.5-abs(unitPosition.z))*partInfo.w;
     float lip=(1.-smoothstep(.0,.035,min(edgeMetric.x,edgeMetric.y)))*(1.-smoothstep(.015,.09,length(fwidth(uv))));
     float brick=step(1.48*diffuseColor.g+.025,diffuseColor.r)*step(diffuseColor.b,diffuseColor.g);
     diffuseColor.rgb*=1.+.33*broad+.17*rain+.085*lip-.09*panel;
     if(brick>.5&&an.y<.6)diffuseColor.rgb*=runningBond(uv,surfaceNoise);
    }
    roughnessFactor=.77+surfaceNoise*.33;
   }else if(materialId<1.5){
     vec3 localM=unitPosition*partInfo.yzw;
     float across=partInfo.y>partInfo.w?localM.x:localM.z;
     float down=partInfo.y>partInfo.w?localM.z:localM.x;
     float wave=cos(across*34.41);
     float fade=1.-smoothstep(65.,195.,distanceToEye);
     float pat=texture2D(tileMap,vec2(across,down)*vec2(.125,.243)).r;
     diffuseColor.rgb*=.51+.94*pat+(.125*wave-.25*scoreLine(down*3.1))*fade;
     roughnessFactor=.63;
     normal=normalize(normal+vec3(.08*wave,.031*wave,0.)*fade);
   }else if(materialId<2.5){
    if(mapMode<.5){
     vec3 radiance=glazing(v,normalize(landNormal),diffuseColor.rgb,uv,surfaceNoise+.5,distanceToEye);
     totalEmissiveRadiance+=radiance;
     diffuseColor.rgb*=.17;
    }
    roughnessFactor=.18;
    metalnessFactor=.08;
   }else if(materialId<3.5){
    metalnessFactor=.16;roughnessFactor=.33;
    diffuseColor.rgb*=occlusion;
   }else if(materialId<4.5){
    diffuseColor.rgb*=occlusion*(1.+.69*surfaceNoise);
    roughnessFactor=.58+surfaceNoise*.26;
   }else if(materialId<5.5){
    diffuseColor.rgb*=occlusion*(1.+surfaceNoise*.37);
   }else if(materialId<6.5){
    totalEmissiveRadiance=diffuseColor.rgb*(dusk*1.85+.15);
   }else if(materialId<7.5&&mapMode<.5){
    // Matt surfaces pick up colour from the sunlit stone and brick below.
    float warmth=1.-smoothstep(.34,.87,landNormal.y);
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.219,.166,.104)*warmth*(1.-.73*dusk);
   }else if(materialId>7.5&&materialId<8.5&&mapMode<.5){
    diffuseColor.rgb*=runningBond(uv,surfaceNoise)*occlusion;
    roughnessFactor=.76+.31*surfaceNoise;
   }
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
   if(mapMode>.5){
     float face=step(.43,landNormal.y);
     float skyFace=smoothstep(-.64,.84,landNormal.z+.39*landNormal.x);
     vec3 shadow=vec3(.142,.14,.159);
     vec3 wall=mix(shadow,vec3(.386,.36,.393),skyFace);
     vec3 ink=mix(wall,vec3(.655,.62,.635),face);
     if(materialId<.5||materialId>2.5){
       ink*=mix(vec3(.097),vec3(1.08),diffuseColor.rgb);
     } else if(materialId<1.5){
       bool green=diffuseColor.g>diffuseColor.r;
       vec3 tile=green?vec3(.079,.341,.173):(landPosition.x>400.||landPosition.x<-570.&&landPosition.x>-889.?
         vec3(.555,.165,.094):vec3(.766,.338,.348));
       if(landPosition.x<0.&&landPosition.x>-890.)tile=green?vec3(.093,.38,.192):vec3(.81,.386,.386);
       float line=sin((landPosition.x+landPosition.z)*6.4);
       ink=tile*(.78+.21*skyFace+.16*surfaceNoise+.054*line);
     } else ink=mix(vec3(.029,.027,.034),vec3(.076,.098,.116),skyFace);
     if(measured>.5&&address>.5) {
       int id=panel();
       int finish=int(texelFetch(schedule,ivec2(id%4096,id/4096),0).r*255.+.5);
       if(finish>0){
         vec3 base=texelFetch(pigment,ivec2(finish,0),0).rgb;
         ink=base*(.953+.069*skyFace+.19*surfaceNoise);
       }
     }
     outgoingLight=ink;
   }
   if(inspectLayer==1.)outgoingLight=diffuseColor.rgb;
   #include <opaque_fragment>
  `,
        )
        .replace(
          "#include <dithering_fragment>",
          `
    #include <dithering_fragment>
    // False colour diagnostics. R is the wing, G the material, B the face.
    if(inspectLayer==4.){
     int n=panel();
     gl_FragColor=vec4(float(n&255),float((n>>8)&255),float(n>>16),255.)/255.;
    }
    if(inspectLayer==3.){
     gl_FragColor=vec4(floor(partInfo.x/16.)/255.,materialId/255.,.5+.5*landNormal.y,1.);
    }
  `,
        );
  };
  return m;
}
