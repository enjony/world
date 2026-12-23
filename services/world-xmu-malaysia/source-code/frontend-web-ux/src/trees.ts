import * as T from "three";
import { type PlantType, plantSchedule, type Plant } from "./planting";
import { local, project, statue } from "./survey";
import { lampReach, medianLights } from "./perimeter";
import { type Light, common } from "./light";
import {
  broadleaf,
  mapPalm,
  cypress,
  distantPlant,
  medianTree,
  willow,
  boxHedge,
  vergeTree,
} from "./botany";
const V = T.Vector3;
export function garden(light: Light, plan: ArrayBuffer, small: boolean) {
  const { plants, obstacles } = plantSchedule(plan);
  const coverage = { value: false };
  const shader = new T.ShaderMaterial({
    uniforms: { ...light.uniforms, uLeafCoverage: coverage },
    vertexShader: `
   uniform float uTime,uMap;
   attribute vec3 botany;
   varying vec3 vTag,vP,vN;
   varying float vTint,vWoodland,vAge;
   varying vec2 vUV;
   void main(){
    mat4 m=modelMatrix*instanceMatrix;
    vec3 local=position;
    vAge=0.;
    if(botany.x==3.&&uMap<.5){
      // A compact fan hangs lower than a spreading one. Vary only
      // the blades, keeping the petioles attached at the trunk.
      float fan=instanceColor.b;
      local.xz-=(position.xz-vec2(.061,-.029))*fan*.19;
      local.y+=botany.z*(.5-fan)*(.218+.295*position.x);
      vAge=smoothstep(-.016,.251,.94-local.y+.141*(fan-.51));
    }
    vec4 p=m*vec4(local,1.);
    vTag=botany;vUV=uv;
    vTint=instanceColor.x;vWoodland=instanceColor.y;
    // The petiole is fixed. Shadow caster and lit pass use the same displacement.
    float amount=(1.-uMap)*botany.z;
    p.xz+=amount*vec2(.064,.033)*sin(dot(p.xz,vec2(.65,.31))+uTime*1.9+1.3*position.y);
    vP=p.xyz;vN=normalize(transpose(inverse(mat3(m)))*normal);
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
    fragmentShader:
      common +
      `
   uniform sampler2D uSpray,uFrond,uRain;
   uniform bool uLeafCoverage;
   varying vec3 vTag,vP,vN;
   varying float vTint,vWoodland,vAge;
   varying vec2 vUV;
   void main(){
    int kind=int(vTag.x+.5);
    vec3 n=normalize(vN);vec3 c;
    float factor=1.,alpha=1.;
    if(kind==2||kind==3||kind==5){
     vec4 leaf=kind==5?texture2D(uRain,vUV):kind==2?texture2D(uSpray,vUV):texture2D(uFrond,vUV);
     float cutoff=mix(.41,.25,smoothstep(.001,.16,fwidth(vUV.y)));
     if(kind==5)cutoff=mix(.452,.135,smoothstep(.002,.158,fwidth(vUV.y)));
     if(uLeafCoverage){
       // Keep the half-covered contour at the same threshold as the
       // shadow. The filtered alpha already measures area inside a pixel.
       alpha=min(1.,.5*leaf.a/cutoff);
       if(alpha<=0.)discard;
     }else if(leaf.a<cutoff)discard;
     c=leaf.rgb*vTag.y*vTint;
     if(kind==3&&uMap<.5){
       // Older fans fade from olive to pale straw towards their tips.
       vec3 green=mix(leaf.rgb,leaf.ggg,.175)*vec3(.957,.942,1.043);
       vec3 straw=vec3(1.297,1.145,.74)*leaf.g;
       c=mix(green,straw,vAge)*vTag.y*vTint;
     }
     if(kind==5)c*=vec3(.977,1.019,.96);
     if(kind==2)c*=vec3(.924,1.01,1.069);
     factor=kind==3?.82:.73;
     if(uMap<.5&&kind==2){
       // Diffuse transmission through a thin compound leaf, with a
       // different balance of young and mature leaves at each branch.
       c*=mix(vec3(.87,.96,1.24),vec3(1.071,1.023,.97),smoothstep(.47,1.32,vTag.y));
       factor=.84;
     }
    }else if(kind==4){
     c=mix(vec3(.925,.178,.06),vec3(.979,.589,.243),vTag.y);
    }else{
     vec3 data=kind==0?texture2D(uBark,vec2(vUV.x,vP.y*.43)).rgb:texture2D(uPalm,vec2(vUV.x,vP.y*.64)).rgb;
     c=(kind==1?vec3(.52,.455,.338):vec3(.29,.228,.162))*data.b*1.9;
     n=relief(n,data,.66);
    }
    if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
    float shade=shadow(vP,n);
    if(uWhite>.5){
     float shape=.79+.21*sat(dot(n,uSun));
     vec3 tint=kind<2?vec3(.467,.491,.452):vec3(.636,.754,.668);
     gl_FragColor=vec4(tint*shape*(.78+.22*shade),1.);return;
    }
    if(uMap>.5&&uLayer==0){
     if(kind==2||kind==3||kind==5){
      float facing=sat(dot(n,uSun));
      c*=mix(vec3(.624,.952,.64),vec3(.45,.68,.43),vWoodland)*(.61+.684*facing);
      if(kind==3)c*=vec3(1.035,.94,1.04);
      c+=mix(vec3(.031,.048,.028),vec3(.0,.004,.019),vWoodland);
     }
     gl_FragColor=vec4(mapAir(c*(.61+.41*shade),vP),1.);return;
    }
    vec3 rgb=finishLight(c,vP,n,factor,shade,.032,0.);
    if(kind==2||kind==3||kind==5){
     float back=max(0.,dot(-n,uSun));
     if(uLayer==0||uLayer==5||uLayer==7)
      rgb+=vec3(.41,.32,.093)*shade*(.125+back)*c*(1.-.9*uNight);
    }
    gl_FragColor=vec4(rgb,alpha);
   }`,
    side: T.DoubleSide,
    // Replace covered samples while keeping the destination alpha. Three
    // requests an alpha channel even for an opaque canvas. Writing partial
    // alpha here would expose the page behind fine leaves on phones.
    blendSrc: T.OneFactor,
    blendDst: T.ZeroFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  });
  const chartPalm = mapPalm(),
    spire = cypress(2),
    cone = cypress(1);
  const bush = broadleaf("bush"),
    flower = broadleaf("flower");
  const clump = broadleaf("woodland");
  const rain = distantPlant("rain"),
    shrub = distantPlant("shrub");
  const sapling = medianTree(2),
    avenue = medianTree(1);
  const hedge = boxHedge(true),
    trim = boxHedge(false);
  const weeping = willow(2),
    bank = willow(1);
  const tiers: Record<PlantType, [T.BufferGeometry, T.BufferGeometry, T.BufferGeometry]> = {
    verge: [vergeTree(2), vergeTree(1), vergeTree(0)],
    rain: [clump, clump, rain],
    forest: [clump, clump, rain],
    palm: [chartPalm, chartPalm, chartPalm],
    cypress: [spire, cone, cypress(0)],
    bush: [bush, bush, shrub],
    flower: [flower, flower, distantPlant("flower")],
    median: [sapling, avenue, medianTree(0)],
    hedge: [hedge, trim, trim],
    willow: [weeping, bank, willow(0)],
  };
  const zones = new Map<string, Plant[]>();
  for (const p of plants) {
    const t = p.type;
    const step =
      t === "median"
        ? 34
        : t === "verge"
          ? 53
          : t === "cypress"
            ? 50
            : t === "forest"
              ? 184
              : t === "bush"
                ? 105
                : t === "flower"
                  ? 36
                  : t === "palm"
                    ? 72
                    : 86;
    const bed = t === "flower" && Math.hypot(p.x - statue.x, p.z - statue.z) < 3;
    const id = p.parkingShade
      ? "rain/dining"
      : bed
        ? "flower/plinth"
        : [t, Math.floor((p.x + step / 2) / step), Math.floor((p.z + step / 2) / step)].join("/");
    let batch = zones.get(id);
    if (!batch) {
      batch = [];
      zones.set(id, batch);
    }
    batch.push(p);
  }
  const root = new T.Group();
  const lod: {
    variant: number;
    mesh: T.InstancedMesh;
    high: T.BufferGeometry;
    low: T.BufferGeometry;
    bounds: T.Sphere;
    type: PlantType;
    tier: number;
    grove?: (eye: T.Vector3, map: boolean) => void;
  }[] = [];
  const matrix = new T.Matrix4(),
    color = new T.Color(),
    q = new T.Quaternion();
  for (const [name, items] of zones) {
    const type = items[0]!.type;
    const [high, low] = tiers[type];
    const mesh = new T.InstancedMesh(high, shader, items.length);
    items.forEach(({ size, width, x, y, z, rotation, tone }, i) => {
      matrix.compose(
        new V(x, y, z),
        q.setFromAxisAngle(new V(0, 1, 0), rotation),
        new V(width, size, width),
      );
      mesh.setMatrixAt(i, matrix);
      const fan = type === "palm" ? rotation / 6.284 : 1;
      mesh.setColorAt(i, color.setRGB(tone, type === "forest" ? 1 : 0, fan));
    });
    mesh.computeBoundingSphere();
    mesh.name = name;
    root.add(mesh);
    lod.push({
      variant: Math.floor((3 * items[0]!.rotation) / 6.284),
      mesh,
      high,
      low,
      bounds: mesh.boundingSphere!,
      type,
      tier: -1,
    });
  }
  let shade:
    | { close: T.BufferGeometry; street: T.BufferGeometry; far: T.BufferGeometry }[]
    | undefined;
  let palms = tiers.palm;
  function prepare({
    shadeTree,
    groveLevels,
    flowerLevels,
    palmTree,
  }: typeof import("./shade-trees")) {
    if (shade) return;
    const blossoms = flowerLevels(flower, broadleaf("buds"));
    palms = [palmTree(0), palmTree(1), palmTree(2)];
    shade = [6821, 377510, 1699].map((seed) => ({
      close: shadeTree(seed, 2),
      street: shadeTree(seed, 1),
      far: shadeTree(seed, 0),
    }));
    for (const batch of lod)
      if (batch.type === "rain") {
        const forms =
          batch.mesh.name === "rain/dining"
            ? {
                close: shadeTree(1699, 2, true),
                street: shadeTree(1699, 1, true),
                far: shadeTree(1699, 0, true),
              }
            : shade[batch.variant]!;
        batch.grove = groveLevels(batch.mesh, forms.close, forms.street, forms.far, small);
      } else if (batch.type === "flower" && batch.mesh.name !== "flower/plinth") {
        batch.grove = blossoms.levels(batch.mesh, tiers.flower[2], small);
      }
  }
  // Keep the original chart geometry and all surveyed instance positions.
  function dressBed(bed: ReturnType<typeof import("./memorial").coralShrub>) {
    for (const batch of lod)
      if (batch.mesh.name === "flower/plinth")
        batch.grove = bed.levels(batch.mesh, tiers.flower[2], small);
  }
  return {
    root,
    obstacles,
    count: plants.length,
    plants,
    prepare,
    rain,
    shader,
    multisample(enabled: boolean) {
      coverage.value = enabled;
      shader.blending = enabled ? T.CustomBlending : T.NoBlending;
      shader.alphaToCoverage = enabled;
    },
    dressBed,
    update(eye: T.Vector3, map: boolean) {
      for (const batch of lod) {
        const { mesh, high, low, bounds, type } = batch;
        if (batch.grove) {
          batch.grove(eye, map);
          if (!map) continue;
        }
        if (map) {
          mesh.geometry = low;
          batch.tier = -1;
          continue;
        }
        const distance = bounds.distanceToPoint(eye);
        const horizon =
          type === "flower"
            ? 13
            : type === "bush"
              ? 34
              : type === "palm"
                ? 105
                : type === "forest"
                  ? 60
                  : 95;
        const close = (small ? 0.68 : 1) * (type === "palm" ? 41 : type === "median" ? 21 : 27);
        const far = horizon * (small ? 0.63 : 1);
        // Keep the active detail level over a six-metre turn-around band.
        const tier =
          distance > far + (batch.tier === 1 || batch.tier === 2 ? 6 : 0)
            ? 0
            : distance < close + (batch.tier === 2 ? 6 : 0)
              ? 2
              : 1;
        mesh.geometry =
          type === "palm" ? palms[tier] : tier === 2 ? high : tier === 1 ? low : tiers[type][2];
        batch.tier = tier;
      }
    },
  };
}

// A soft contact term for the ground. This low-frequency layer is independent
// of the directional shadow map, so distant crowns remain rooted in the aerial view.
export function plantContact(plants: Plant[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1216;
  canvas.height = 768;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f00";
  ctx.fillRect(0, 0, 1216, 768);
  ctx.scale(1, 1 / Math.sqrt(3));
  for (const p of plants) {
    if (p.type === "bush" && p.y > 5) continue;
    const [u, v] = project(p.x, p.z);
    const x = u / 4,
      y = (v * Math.sqrt(3)) / 4,
      r = p.width * (p.type === "palm" ? 1.02 : 1.36);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(0,0,0,.62)");
    grad.addColorStop(0.35, "rgba(0,0,0,.33)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // The red channel holds canopy contact. The spare green channel
  // accumulates downward light cones on the road surface at dusk.
  ctx.globalCompositeOperation = "lighter";
  const reach = 14.8;
  for (const f of medianLights)
    for (const side of [-1, 1]) {
      const p = local(f, 0, side * (lampReach + 1.32));
      const [u, v] = project(p.x, p.z);
      const x = u / 4,
        y = (v * Math.sqrt(3)) / 4;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, reach);
      for (const [d, value] of [
        [0, 146],
        [0.21, 134],
        [0.5, 76],
        [0.77, 23],
        [1, 0],
      ] as const) {
        gradient.addColorStop(d, "rgb(0," + value + ",0)");
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    }
  return new T.CanvasTexture(canvas);
}
