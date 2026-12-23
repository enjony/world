import * as T from "three";
import { azimuth, tilt } from "./survey";
import { pitchLayout, courtLayout } from "./sports-layout";
import type { mapSurface } from "./map-ground";
import { relief } from "./relief";
import { groundPlan, nearPlan } from "./paving";
import { type Light, common } from "./light";
import type { walkSurface } from "./walk-ground";

function surfaceShader(walk?: typeof walkSurface, map?: typeof mapSurface) {
  return (
    common +
    pitchLayout +
    courtLayout +
    (map?.functions ?? "") +
    (walk?.functions ?? "") +
    `
   uniform sampler2D uPlan,uContact,uClose,uParcels,uDistrict;
   uniform float uSepang;
   uniform float uSurvey,uStones,uTrees,uParcelDetail;
   uniform vec2 uTileCenter;
   varying vec3 p,vNormal;
   void main(){
    if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
    vec3 n=normalize(vNormal);
    vec2 uv=p.xz;
    vec2 chart=vec2(1865.,1789.)+4.*vec2(dot(uv,vec2(${Math.cos(azimuth)},-${Math.sin(azimuth)})),
     ${Math.sin(tilt)}*dot(uv,vec2(${Math.sin(azimuth)},${Math.cos(azimuth)})));
    vec2 st=vec2(chart.x/4864.,1.-chart.y/3072.);
    vec3 c=texture2D(uPlan,st).rgb;
    vec4 outside=texture2D(uDistrict,.5+uv*vec2(1.,-1.)/3000.);
    float region=uSepang*outside.a;
    c=mix(c,outside.rgb,region);
    ${walk?.sample ?? ""}
    float green=smoothstep(.047,.124,c.g-max(c.r,c.b));
    float pink=smoothstep(.048,.155,c.r-c.g);
    float road=(1.-green)*(1.-pink)*(1.-smoothstep(.31,.435,c.r))*smoothstep(.001,.032,c.b-c.r);
    vec2 lighting=texture2D(uContact,st).rg;
    float contact=mix(1.,lighting.r,uTrees*(1.-region));
    float sunlit=planeShadow(p,n);
    ${map?.sample ?? ""}
    if(uWhite>.5){
      vec3 card=mix(vec3(.88,.871,.839),vec3(.704,.763,.723),green);
      card=mix(card,vec3(.535,.593,.597),road);
      card=mix(card,vec3(.791,.739,.676),pink);
      ${map?.white ?? ""}
      float diffuse=.81+.19*sat(dot(n,uSun));
      vec3 shaded=card*diffuse*(.72+.28*sunlit)*(.88+.12*contact);
      float margin=smoothstep(.87,1.33,length((chart-vec2(2320.,1480.))/vec2(2140.,1460.)));
      float water=region*smoothstep(.052,.19,c.b-c.r);
      shaded=mix(shaded,vec3(.62,.78,.81),water);
      gl_FragColor=vec4(mix(shaded,vec3(.914,.92,.897),margin*(1.-region)),1.);return;
    }
    float grainA=noise(uv*.105),grainB=noise(uv*.034),dt=noise(uv*.324);
    float stain=(grainA*.62+grainB*.45+dt*.28-.676);
    vec3 grass=texture2D(uGrass,uv*.274).rgb;
    vec3 stone=texture2D(uStone,uv*.292).rgb;
    vec3 rough=texture2D(uPavers,uv*.338).rgb;
    vec3 asphalt=texture2D(uTarmac,uv*.48).rgb;
    // The warm grey of the open-cell blocks is distinct from the
    // granite and the blue asphalt on the survey plan. Allow the paint
    // strokes to blend away at low zoom without erasing the material.
    float gridMask=(1.-smoothstep(.009,.021,abs(c.g-c.r)))*smoothstep(.023,.041,c.r-c.b)
                   *smoothstep(.40,.51,c.r)*(1.-smoothstep(.632,.83,c.r));
    ${walk ? "if(uMap>.5&&uLayer==0)" : ""}{
     vec3 mapped=c*(1.+(stain*.41+grass.g*.48-.24)*green+(.54*stone.b-.27)*(1.-green));
     vec2 flag=mat2(.707,.707,-.707,.707)*uv;
     vec2 joint=abs(fract(flag/1.71)-.5);
     float seam=smoothstep(.397,.499,max(joint.x,joint.y));
     float paving=(1.-green)*(1.-road)*smoothstep(.36,.48,c.g);
     mapped*=1.+paving*(.026-seam*.120+.085*(grain(floor(flag/1.71))-.5));
     mapped+=green*vec3(.005,.012,.025);
     mapped*=(.79+.21*sunlit)*(.51+.49*contact);
     if(uSurvey>0.&&region<.5){
       vec2 lookup=(p.xz+vec2(640.,685.))/vec2(1152.,960.);
       vec4 cover=texture2D(uParcels,lookup);
       vec3 parcel=cover.rgb/max(cover.a,.0001);
       float planted=smoothstep(.01,.08,parcel.g-max(parcel.r,parcel.b));
       float field=.855+.20*grass.g+stain*.31;
       float granite=.94+.135*stone.b-seam*.085;
       parcel*=mix(granite,field,planted)*(.935+.065*sunlit)*(.94+.06*contact);
       float district=smoothstep(548.,743.,chart.y)*(1.-smoothstep(2360.,2740.,chart.y));
       // Ground stripes and the median stay continuous under overhanging leaves.
       if(road>.8&&planted>.4)district*=.24;
       // Preserve thin lane dividers and parking stripes in the middle
       // of a coarser material survey patch.
       if(c.r>.85&&c.g>.84&&c.b>.73)district*=.33;
       if(green<.12&&c.r>.72&&c.g>.72&&planted>.5)district*=.43;
       // A land-use mark can include nearby foliage. On a bare
       // plan keep the model's paving and lawn boundaries visible.
       float match=1.-abs(planted-green);
       district*=mix(mix(match,1.,uTrees),.24*match,uParcelDetail);
       mapped=mix(mapped,parcel,uSurvey*cover.a*district*.87);
     }
     // The university chart draws these permeable bays as an enlarged
     // lattice (~2.4 by 3.3 chart pixels). Keep the lines attached to
     // the ground when orbiting and average them out below resolution.
     vec2 blocks=chart/vec2(2.4,3.3);
     vec2 footprint=sqrt(dFdx(blocks)*dFdx(blocks)+dFdy(blocks)*dFdy(blocks));
     vec2 weight=1.-smoothstep(vec2(.31),vec2(.58),footprint);
     vec2 ribs=weight*cos(6.2831853*blocks);
     vec3 ribsTint=vec3(.081,.067,.106)*(ribs.x+ribs.y);
     mapped+=gridMask*ribsTint*(.69+.31*sunlit)*(.76+.24*contact);

     ${map?.finish ?? ""}
     gl_FragColor=vec4(mapAir(mapped,p),1.);return;
    }
    ${walk?.finish ?? ""}
   }`
  );
}

// One watertight grid with denser rows at the water's edge and front steps.
function meshGrid(small: boolean) {
  const { vertices, faces } = relief(small);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeGround(light: Light, small: boolean) {
  const plan = groundPlan(small ? "compact" : "full");
  const texture = new T.CanvasTexture(plan);
  texture.anisotropy = small ? 2 : 4;
  let detail: T.CanvasTexture<HTMLCanvasElement> | undefined;
  const center = new T.Vector2(4000, 4000);
  let district: ReturnType<typeof import("./sepang-surface").regionalSurface> | undefined;
  function detailAt(eye: T.Vector3) {
    if (
      !detail ||
      eye.y > 70 ||
      Math.max(Math.abs(center.x - eye.x), Math.abs(center.y - eye.z)) < 21
    )
      return;
    center.set(Math.round(eye.x), Math.round(eye.z));
    nearPlan(detail.image, { x: center.x, z: center.y });
    if (district && (center.y > 48 || center.y < -440 || Math.abs(center.x) > 349))
      district.paint(detail.image, { x: center.x, z: center.y });
    detail.needsUpdate = true;
  }
  const material = new T.ShaderMaterial({
    uniforms: {
      ...light.uniforms,
      uStones: { value: 0 },
      uTrees: { value: 1 },
      uParcelDetail: { value: 0 },
      uPlan: { value: texture },
      uDistrict: { value: null as T.Texture | null },
      uSepang: { value: 0 },
      uClose: { value: null },
      uTileCenter: { value: center },
      uContact: { value: texture },
    },
    vertexShader: `
   varying vec3 p,vNormal;
   void main(){
    p=position; vNormal=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader: surfaceShader(),
  });
  const mesh = new T.Mesh(meshGrid(small), material);
  mesh.name = "Campus relief";

  // The chart's line work and the walk's moving 84 m tile each arrive
  // with their scene. Install them only once in either visit order,
  // keeping the same ground mesh, plan and contact shadows.
  let walk: typeof walkSurface | undefined;
  let map: typeof mapSurface | undefined;
  function updateSurface() {
    material.fragmentShader = surfaceShader(walk, map);
    material.needsUpdate = true;
  }
  function prepareMap(surface: typeof mapSurface) {
    if (map) return;
    map = surface;
    updateSurface();
  }
  function prepareWalk(surface: typeof walkSurface) {
    if (!detail) {
      const close = document.createElement("canvas");
      close.width = close.height = small ? 1024 : 1536;
      detail = new T.CanvasTexture(close);
      detail.anisotropy = small ? 2 : 6;
      material.uniforms.uClose!.value = detail;
      walk = surface;
      updateSurface();
    }
    return { detail, center };
  }
  function join(overlay: NonNullable<typeof district>) {
    district = overlay;
    material.uniforms.uDistrict!.value = overlay.texture;
    material.uniforms.uSepang!.value = 1;
    center.set(4000, 4000);
  }
  const chart = {
    plan,
    get district() {
      return district?.texture.image;
    },
  };
  return { mesh, plan, chart, detailAt, prepareMap, prepareWalk, join };
}
