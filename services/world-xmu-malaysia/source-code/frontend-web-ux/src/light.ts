import * as T from "three";
import { Finish } from "./kit";
import type { walkFacades } from "./walk-facades";
import { vertexAddress, fragmentAddress } from "./cladding";
import { surfaces } from "./textures";
export const sun = new T.Vector3(0.443, 1.105, 0.88).normalize();

export function illumination(renderer: T.WebGLRenderer, small: boolean) {
  const pixel = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  pixel.needsUpdate = true;
  // Each mirror keeps its own last capture. A material can be installed
  // while the mirror is off screen or a map is using the same textures.
  let reflectionVersion = 0;
  function invalidateReflections() {
    reflectionVersion++;
  }
  const materials = surfaces(renderer, small, pixel, invalidateReflections);
  const uniforms = {
    ...materials.uniforms,
    uWhite: { value: 0 },
    uSelected: { value: 0 },
    uCoating: { value: 0 },
    uParcels: { value: pixel as T.Texture },
    uLettering: { value: pixel as T.Texture },
    uPost: { value: 0 },
    uCladding: { value: pixel as T.Texture },
    uSurvey: { value: 0 },
    uSun: { value: sun },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uMap: { value: 0 },
    uLayer: { value: 0 },
    uPane: { value: pixel as T.Texture },
    uPaneAmount: { value: 0 },
    uPanePlane: { value: new T.Vector4() },
    uPaneMatrix: { value: new T.Matrix4() },
    uDistantSpace: { value: new T.Matrix4() },
    uDistantDepth: { value: null as T.DepthTexture | null },
    uDistantRatio: { value: 0 },
    uDistantStep: { value: 0 },
    uLightSpace: { value: new T.Matrix4() },
    uRimOffset: { value: new T.Vector2() },
    uDepth: { value: pixel as T.Texture },
    uTexel: { value: 1 },
    uDepthOnly: { value: 0 },
    uBias: { value: 0.00012 },
    uPlaneStep: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(2100, 42, 22),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `
    varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position.z=gl_Position.w;}`,
      fragmentShader:
        common +
        `
    varying vec3 dir;
    void main(){gl_FragColor=vec4(skyColor(normalize(dir)),1.);}`,
    }),
  );
  sky.name = "Sepang sky";
  sky.renderOrder = -5;
  sky.frustumCulled = false;
  const mapSun = new T.Vector3(-0.01, 1.08, 0.623).normalize();
  const smSize = small ? 2048 : 4096;
  // We only sample the depth attachment. Use a single colour channel so
  // both shadow maps together take less memory than the previous RGBA pass.
  function depthTarget(size: number, compare = false) {
    const target = new T.WebGLRenderTarget(size, size, {
      format: T.RedFormat,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    const depth = new T.DepthTexture(size, size, T.UnsignedIntType);
    if (compare) {
      depth.compareFunction = T.LessEqualCompare;
      depth.minFilter = depth.magFilter = T.LinearFilter;
    }
    target.depthTexture = depth;
    return target;
  }
  const target = depthTarget(smSize);
  const distantRadius = small ? 184 : 238,
    farSize = small ? 1280 : 2304;
  const anchor = new T.Vector3(Infinity, 0, Infinity);
  let distant: ReturnType<typeof depthTarget> | undefined;
  const light = new T.OrthographicCamera(-90, 90, 90, -90, 1, 1600);
  const center = new T.Vector3(Infinity, 0, Infinity);
  const projected = new T.Vector3();
  // Fade around the live eye even when reusing an older depth image.
  function follow(eye: T.Vector3) {
    projected.copy(eye).applyMatrix4(uniforms.uLightSpace.value);
    uniforms.uRimOffset.value.set(projected.x * 0.5, projected.y * 0.5);
  }
  // A sharper leaf mask changes the caster silhouette. Remember the masks
  // baked into the near depth pass, independently of camera or model changes.
  const foliage = [uniforms.uRain, uniforms.uSpray, uniforms.uFrond];
  const masks = foliage.map((slot) => slot.value);
  let lastMap = false,
    lastR = 0;
  function project(at: T.Vector3, r: number, size: number, map: boolean, matrix: T.Matrix4) {
    light.left = -r;
    light.right = r;
    light.top = r;
    light.bottom = -r;
    light.position.copy(at).addScaledVector(uniforms.uSun.value, 780);
    light.lookAt(at);
    light.updateMatrixWorld();
    light.updateProjectionMatrix();
    if (!map) {
      // Move by whole texels to keep distant window reveals stationary.
      const texel = (2 * r) / size;
      const view = light.matrixWorldInverse.elements;
      light.translateX(view[12] - Math.round(view[12] / texel) * texel);
      light.translateY(view[13] - Math.round(view[13] / texel) * texel);
      light.updateMatrixWorld();
    }
    matrix.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
  }
  function shadows(
    scene: T.Scene,
    buildings: T.Group,
    eye: T.Vector3,
    map: boolean,
    force = false,
  ) {
    const r = map ? 710 : eye.y > 70 ? 255 : small ? 74 : 101;
    for (let i = 0; i < foliage.length; i++) {
      const current = foliage[i]!.value;
      if (masks[i] !== current) {
        masks[i] = current;
        force = true;
      }
    }
    // Limit drift to 4% of the texture width, inside the outer fade band.
    if (!force && lastR === r && map === lastMap && (map || center.distanceTo(eye) < r * 0.08)) {
      if (!map) follow(eye);
      return;
    }
    if (map) center.set(-59, 0, -151);
    else center.copy(eye);
    lastMap = map;
    lastR = r;
    uniforms.uSun.value = map ? mapSun : sun;
    const prior = renderer.getRenderTarget();
    uniforms.uDepth.value = pixel;
    uniforms.uDepthOnly.value = 1;
    uniforms.uDistantDepth.value = null;
    sky.visible = false;
    // Beyond the moving close-up pass, keep the eaves, arcades and tall
    // buildings shaded until the view reaches the next block. The atlas
    // and high flights already have their own wide coverage.
    const ground = !map && eye.y <= 70;
    if (ground) {
      distant ??= depthTarget(farSize, true);
      if (anchor.distanceTo(eye) > distantRadius * 0.15) {
        anchor.copy(eye);
        project(anchor, distantRadius, farSize, false, uniforms.uDistantSpace.value);
        // Keep moving fronds and their changing levels of detail in the
        // near pass. A cached leaf silhouette can outlive the branch.
        renderer.setRenderTarget(distant);
        renderer.clear();
        renderer.render(buildings, light);
      }
      uniforms.uDistantDepth.value = distant.depthTexture;
    }
    uniforms.uDistantRatio.value = ground ? r / distantRadius : 0;
    uniforms.uDistantStep.value = (2 * distantRadius) / (farSize * (light.far - light.near));
    project(center, r, smSize, map, uniforms.uLightSpace.value);
    if (map) uniforms.uRimOffset.value.set(0, 0);
    else follow(eye);
    uniforms.uTexel.value = 1 / smSize;
    uniforms.uBias.value = r / smSize / 410;
    // The XY rows already include the inverse half width. Convert one
    // texel on the receiver plane to depth units for the near filter.
    uniforms.uPlaneStep.value = (2 * r * r) / (smSize * (light.far - light.near));
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, light);
    renderer.setRenderTarget(prior);
    sky.visible = !map;
    uniforms.uDepthOnly.value = 0;
    uniforms.uDepth.value = target.depthTexture!;
  }
  return {
    uniforms,
    sky,
    materials,
    shadows,
    invalidateReflections,
    get reflectionVersion() {
      return reflectionVersion;
    },
  };
}
export type Light = ReturnType<typeof illumination>;

// Glass and luminous overlays attenuate contact shadows only on the
// light transmitted from behind them. Only the desktop obscurance pass
// stores this weight in alpha. Preserve canvas opacity on every direct draw.
export function transparentOverlay(light: Light, options: T.ShaderMaterialParameters) {
  const material = new T.ShaderMaterial({
    ...options,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  });
  material.onBeforeRender = () => {
    material.blendDstAlpha = light.uniforms.uPost.value ? T.OneMinusSrcAlphaFactor : T.OneFactor;
  };
  return material;
}

export const common = `
uniform sampler2D uSky,uStone,uTile,uPalm,uBark,uGrass,uPavers,uTarmac,uDepth;
uniform vec3 uSun;
uniform float uTime,uNight,uMap,uTexel,uDepthOnly,uBias,uPlaneStep;
uniform float uWhite,uSelected;
uniform int uLayer;
uniform mat4 uLightSpace,uDistantSpace;
uniform highp sampler2DShadow uDistantDepth;
uniform float uDistantRatio,uDistantStep;
uniform vec2 uRimOffset;
float sat(float n){return clamp(n,0.,1.);}
float grain(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
}
vec3 skyColor(vec3 d){
 float lon=atan(d.x,d.z)/6.2831853+.5206;
 float h=asin(clamp(d.y,0.,1.))*.63662;
 vec2 skyUV=vec2(lon,h);
 vec2 dx=dFdx(skyUV),dy=dFdy(skyUV);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 cloud=textureGrad(uSky,skyUV,dx,dy).rgb;
 float sun=sat(dot(d,uSun));
 // Retain the cloud highlights while scattering more short wavelengths
 // into the saturated part of the sky over the low equatorial haze.
 vec3 dome=pow(cloud,vec3(.9,.83,.81))*vec3(.86,1.,1.075);
 dome+=vec3(.071,.483,.784)*dome*max(vec3(0.),1.-dome);
 vec3 day=mix(vec3(.811,.89,.942),dome,smoothstep(-.075,.32,d.y));
 day+=vec3(1.,.85,.61)*(.12*pow(sun,22.)+.45*pow(sun,720.)+.65*pow(sun,24000.));
 vec3 evening=mix(vec3(.994,.574,.302),vec3(.072,.173,.359),pow(sat(d.y*1.7),.46));
 evening+=pow(cloud,vec3(3.))*vec3(.26,.204,.156);
 return mix(day,evening,uNight);
}
float filteredShadow(vec3 p,vec3 n,vec2 slope){
 vec4 q=uLightSpace*vec4(p,1.);
 vec3 uv=q.xyz*.5+.5;
 // Retain a narrow guard at the actual map edge for the PCF taps.
 vec2 fromEye=abs(uv.xy-.5-uRimOffset);
 float rim=max(smoothstep(.40,.498,max(fromEye.x,fromEye.y)),
               smoothstep(.48,.498,max(abs(uv.x-.5),abs(uv.y-.5))));
 float farLight=1.;
 if(rim>0.&&uDistantRatio>0.){
  // Weight both fades relative to the current eye so a cache refresh
  // cannot move a shadow boundary across the building.
  float edge=max(fromEye.x,fromEye.y)*uDistantRatio;
  if(edge<.39){
   vec3 farUV=(uDistantSpace*vec4(p,1.)).xyz*.5+.5;
   farUV.z-=uDistantStep*(.52+1.84*(1.-sat(dot(n,uSun))));
   farLight=mix(texture(uDistantDepth,farUV),1.,smoothstep(.31,.39,edge));
  }
 }
 if(rim>=1.)return farLight;
 float z=uv.z-uBias*(.42+1.4*(1.-sat(dot(n,uSun))));
 vec2 f=fract(uv.xy/uTexel-.5);
 vec2 p0=uv.xy-f*uTexel;
 float v=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 d=vec2(float(i),float(j));
   vec2 w=1.-.45*abs(d-f);
   v+=w.x*w.y*step(z+dot(slope,d-f),texture2D(uDepth,p0+d*uTexel).r);
 }
 return mix(sat(v/((2.1-.45*f.x)*(2.1-.45*f.y))),farLight,rim);
}
float shadow(vec3 p,vec3 n){
 return filteredShadow(p,n,vec2(0.));
}
// Compare each PCF tap against its point on the receiver plane. Otherwise
// the light's oblique projection stripes even perfectly level paving.
float planeShadow(vec3 p,vec3 n){
 vec2 slope=(uLightSpace*vec4(n,0.)).xy*uPlaneStep/max(.32,dot(n,uSun));
 return filteredShadow(p,n,uMap>.5?vec2(0.):slope);
}
vec3 haze(vec3 rgb,vec3 p){
 vec3 ray=p-cameraPosition;
 float distanceToEye=length(ray);
 float f=1.-exp(-.00082*max(0.,distanceToEye-21.));
 return mix(rgb,mix(vec3(.754,.825,.877),vec3(.305,.342,.456),uNight),sat(f));
}
vec3 mapAir(vec3 rgb,vec3 p){
 // The illustrated map uses a shallow aerial perspective, stronger to the
 // west and behind the treeline. Keep it independent of interactive rotation.
 vec2 chart=vec2(1865.,1789.)+vec2(3.108584*p.x-2.51728*p.z,1.45336*p.x+1.79476*p.z);
 // The narrow northern reserve sits behind the campus road. Use a low
 // horizon layer there and a separate fade into the unmodelled surroundings.
 vec2 ray=(chart-vec2(2280.,1480.))/vec2(1960.,1370.);
 float dist=length(ray);
 float west=1.-smoothstep(420.,1100.,chart.x);
 float south=smoothstep(1780.,2420.,chart.y);
 float edge=smoothstep(.75,1.33,dist)*.59;
 float north=1.-smoothstep(96.,716.,chart.y);
 float moisture=smoothstep(577.,1138.,chart.x)*(1.-smoothstep(2680.,3240.,chart.x));
 float back=1.-smoothstep(380.,870.,chart.y);
 float mist=1.-smoothstep(-44.,186.,chart.y-(.598*chart.x-1120.));
 float haze=mix(edge,min(edge,.38),back*(1.-moisture));
 haze=max(haze,.598*north*moisture);
 haze=max(haze,.58*(1.-smoothstep(0.,207.,chart.y+.255*chart.x-598.))*smoothstep(650.,1120.,chart.x)*(1.-smoothstep(1270.,1720.,chart.x)));
 float northeast=mist*smoothstep(2240.,2680.,chart.x);
 float boundary=.279+.293*(1.-smoothstep(2600.,3340.,chart.x))+.18*smoothstep(3700.,4570.,chart.x);
 haze=mix(haze,boundary,northeast);
 haze+=.029*(1.-smoothstep(560.,784.,chart.y))*moisture;
 haze+=.16*west*smoothstep(550.,754.,chart.y);
 haze+=.074*south;
 haze*=.95+.114*noise(p.xz*.024);
 return mix(mix(rgb,vec3(.653,.818,.893),min(.80,haze)),vec3(.78039,.87451,.91765),smoothstep(1.52,1.71,dist));
}
vec3 finishLight(vec3 base,vec3 p,vec3 n,float ao,float shade,float gloss,float emission){
 if(uLayer==1)return base;
 if(uLayer==2||uLayer==3)base=vec3(.73);
 if(uLayer==4)return vec3(shade);
 vec3 v=normalize(cameraPosition-p);
 float nl=max(dot(n,uSun),0.);
 vec3 ambient=mix(vec3(.18,.162,.134),vec3(.322,.386,.479),n.y*.5+.5);
 ambient*=vec3(1.18,1.16,1.07);
 if(uLayer==2)ambient*=.05;
 vec3 irradiance=ambient*ao+vec3(1.081,1.019,.899)*nl*shade;
 float spec=pow(max(0.,dot(n,normalize(uSun+v))),32.+gloss*95.)*gloss*nl*shade;
 vec3 lit=base*base*irradiance+vec3(1.,.915,.818)*spec;
 lit=mix(lit,lit*vec3(.104,.116,.183)+vec3(1.,.49,.17)*emission,uNight);
 vec3 rgb=sqrt(max(lit,vec3(0.)));
 if(uLayer==5)return rgb;
 // Soft shoulder in very bright sun, followed by atmospheric extinction.
 rgb=min(rgb,vec3(.80))+.2*(1.-exp(-5.*max(vec3(0.),rgb-.80)));
 return haze(rgb,p);
}
vec3 relief(vec3 n,vec3 v,float amount){
 vec3 t=abs(n.y)>.85?vec3(1.,0.,0.):normalize(cross(vec3(0,1,0),n));
 return normalize(n+amount*((v.r-.5)*t+(v.g-.5)*cross(n,t)));
}
`;

// A map uses the same solids as the walk. Only a walk or a diagnostic
// layer needs room projection, night lights and close stone finishes.
function stoneShaders(walk?: typeof walkFacades) {
  return {
    vertexShader:
      vertexAddress +
      (walk?.windowVertex ?? "") +
      `
    uniform float uMap;
    attribute vec3 day;
    attribute vec4 illustration;
    attribute float siteIndex;
    flat out float vSite;
    varying vec2 vWall;
    varying vec3 vP,vN,vDay;
    varying vec4 vMap;
    void main(){
     // Keep the original solid and its cladding address in the atlas.
     // The walk draws one thin transparent sheet, including in the lake.
     if(illustration.w==18.&&uMap<.5){gl_Position=vec4(2.,0.,0.,1.);return;}
     mat4 m=modelMatrix;
     #ifdef USE_INSTANCING
      m=m*instanceMatrix;
     #endif
     vWall=vec2(0.);
     ${walk?.windowLayout ?? ""}
     vec4 world=m*vec4(position,1.);
     #ifdef USE_INSTANCING
     // Wood and glass never share a finish. Reuse the window coordinate
     // pair for timber, with grain running the length of each plank.
     if(illustration.w==16.)vWall=position.xy*vec2(length(m[0].xyz),length(m[1].xyz));
     if(illustration.w==4.){
      vec2 span=vec2(length(m[0].xyz),length(m[2].xyz));
      vec2 board=position.xz*span;
      vWall=(span.x>span.y?board:board.yx)+m[3].xz;
     }
     #else
     if(illustration.w==4.)vWall=world.xz;
     if(illustration.w==3.)vWall=uv;
     #endif
     vDay=day;vMap=illustration;vBay=bay;vLocal=position;vSite=siteIndex;
     if(vMap.w==18.)vMap.w=2.;
     // Seating is granite. Each narrow riser shares a survey pixel with
     // the lighter tread, so keep their separate authored pigments.
     if(vMap.w==20.){vMap.w=1.;vBay.x=0.;}

     if(vMap.w==${Finish.WindowPier}.)vMap.w=0.;
     // The backing mesh, roof slabs and raised rail are continuous.
     // A separate sample per triangle introduces diagonal colour bands.
     if(vMap.w==${Finish.RoofScreen}.)vWall=uv;
     if(vMap.w==${Finish.RoofScreen}.||vMap.w==${Finish.Coping}.||vMap.w==${Finish.RoofDeck}.)vBay.x=0.;
     if(vMap.w==${Finish.RoofDeck}.)vMap.w=11.;
     vN=normalize(transpose(inverse(mat3(m)))*normal);
     vP=world.xyz;
     gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader:
      common +
      fragmentAddress +
      "varying vec2 vWall;\n" +
      (walk?.functions ?? "") +
      `
    uniform sampler2D uCladding,uLettering;
    uniform float uPost;
    uniform float uCoating;
    flat in float vSite;
    varying vec3 vP,vN,vDay;
    varying vec4 vMap;
    void main(){
     vec3 p=vP;int kind=int(vMap.w+.5);
     // Light passes through the same apertures as the camera. Resolve the
     // wire pitch in metres and drop fibres finer than a quarter pixel.
     if(kind==16){
       vec2 q=vec2(vWall.x+vWall.y,vWall.x-vWall.y)/.126;
       vec2 span=max(fwidth(q),vec2(.001));
       vec2 gap=abs(fract(q+.5)-.5);
       vec2 coverage=clamp((.035+.5*span-gap)/span,0.,1.)*min(vec2(1.),.07/span);
       if(max(coverage.x,coverage.y)<.265)discard;
       kind=5;
     }
     if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
     vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
     bool screen=kind==${Finish.RoofScreen};
     if(screen)kind=5;
     bool coping=kind==${Finish.Coping};
     if(coping)kind=0;
     bool liner=kind==${Finish.WindowLiner};
     if(liner)kind=5;
     // FlutedStone has granite's survey finish in both map modes.
     bool fluted=kind==23;
     if(fluted)kind=1;
     bool atrium=kind==22;
     if(atrium)kind=15;
     // The white study keeps the actual setbacks, colonnades and roof
     // pitch. Select only triangles belonging to the chosen building.
     bool chosen=uSelected>.5&&abs(vSite-uSelected)<.5;
     if(uWhite>.5||chosen){
       float lit=shadow(p,n);
       float plane=.62+.17*n.y+.19*max(dot(n,uSun),0.)+.072*n.x;
       float tone=(plane+.074)*(.82+.18*lit)*(.89+.11*smoothstep(0.,7.,p.y));
       if(kind==2||kind==15)tone*=.83;
       vec3 color=chosen?vec3(.97,.56,.20):vec3(1.,.989,.952);
       gl_FragColor=vec4(color*tone+vec3(.0,.019,.048)*(1.-tone),1.);return;
     }
     bool nameBand=kind==21;
     if(nameBand)kind=17;
     float setback=kind==15?1.:0.;
     if(kind==15)kind=2;
     vec3 eye=normalize(cameraPosition-p);
     vec3 albedo=vDay;
     vec3 scan=vec3(.5);
     vec2 uv=abs(n.y)>.6?p.xz:vec2(abs(n.z)>abs(n.x)?p.x:p.z,p.y);
     float ao=.87+.13*smoothstep(0.,1.35,p.y);
     float shine=.028,emission=.0;
     bool fan=kind==3&&any(greaterThan(vWall,vec2(0.)));
     float ties=0.,fired=0.;
     if(screen){
       // The lower screen sits in shade beneath the coping. Filter the
       // narrow seams between mesh panels by their projected width.
       vec2 panel=vWall*vec2(24.,6.);
       vec2 width=max(fwidth(panel),vec2(.001));
       vec2 gap=abs(fract(panel+.5)-.5);
       vec2 seam=clamp((.019+.5*width-gap)/width,0.,1.)*min(vec2(1.),.038/width);
       ties=max(seam.x,seam.y);
       ao*=.56+.35*vWall.y;
       albedo*=.93+.14*grain(floor(panel))+.4*ties;
       shine=.067;
     }else if(kind==3){
       vec2 ru=abs(n.x)>abs(n.z)?p.zx:p.xz;
       // The map shows the broader bands of fired clay across the roof.
       // Retain the fine, individual barrel tiles at eye level.
       // A curved roof carries continuous coordinates from the eave
       // to the ridge. The tile rolls and their normals follow that fan.
       vec2 st=fan?vWall*(uMap>.5?vec2(1.60,1.82):vec2(10.,5.2)):
                  ru/(uMap>.5?vec2(7.55,7.21):vec2(2.25,2.95));
       scan=texture2D(uTile,st).rgb;
       // The scan spans 23 tile rolls. Retain their grooves where they
       // resolve, easing contrast as a projected roll falls below 3 px.
       if(fan&&uMap>.5){
         float footprint=23.*length(vec2(dFdx(st.x),dFdy(st.x)));
         fired=1.-smoothstep(.27,.51,footprint);
       }
       albedo*=.18+1.67*scan.b;shine=.17;
       float strength=uMap>.5?.47:.96;
       if(fan){
         vec3 t=normalize(cross(vec3(0.,1.,0.),n));
         n=normalize(n+strength*((scan.r-.5)*t+(scan.g-.5)*cross(n,t)));
       }else n=relief(n,scan,strength);
     }else if(kind==2){
       ${walk?.glass ?? ""}
     }else if(kind==7){
       vec2 v=uv/vec2(.29,.112);
       v.x+=.5*mod(floor(v.y),2.);
       float fade=1.-smoothstep(.6,1.6,fwidth(v.y));
       float seam=step(fract(v.x),.051)+step(fract(v.y),.09);
       albedo*=mix(1.,.88+.23*grain(floor(v))+.19*seam,fade);
     }else if(kind==9||kind==10){
       scan=kind==9?texture2D(uPalm,uv/1.8).rgb:texture2D(uBark,uv/2.57).rgb;
       albedo*=scan.b*2.08;n=relief(n,scan,.65);
     }else if(kind==14){
       vec3 grass=texture2D(uGrass,p.xz*.605).rgb;
       albedo=mix(albedo,grass,.81)*(.67+.42*noise(p.xz*5.1));
       ao=.81;
     }else if(kind==6){emission=1.26;shine=.073;}
     else if(kind==5||kind==13){shine=.24;albedo+=.094*pow(1.-abs(dot(n,eye)),3.);}
     else if(kind==17||kind==19){
       // The granite scan has three columns and two rows of slabs. Sample
       // inside each slab, leaving joints to the actual stonework. Derive
       // the footprint from continuous metres across the cropped edges.
       vec2 grid=vec2(3.,2.);
       vec2 cell=uv*grid/3.;
       vec2 stone=(floor(cell)+.08+.84*fract(cell))/grid;
       scan=textureGrad(uStone,stone,.28*dFdx(uv),.28*dFdy(uv)).rgb;
       albedo*=1.+(scan.b-.49)*.45;
       n=relief(n,scan,.13);
       // Radial paving and the monument share the same honed finish on the map.
       ${walk?.apron ?? ""}
       kind=17;
     }
     else{
       scan=texture2D(uStone,uv/3.0).rgb;
       float amount=kind==1?.72:.255;
       albedo*=1.+(scan.b-.49)*amount;
       ${walk?.stone ?? ""}
       if(kind==4){
         vec2 grainUV=abs(n.y)>.85?vWall:uv;
         float across=length(vec2(dFdx(grainUV.y),dFdy(grainUV.y)));
         float fade=1.-smoothstep(.008,.042,across);
         albedo*=.985+.26*fade*(noise(grainUV*vec2(.84,44.))-.5);
       }
       if(kind==11)albedo*=.88+.16*texture2D(uTarmac,uv*.3).b;
       n=relief(n,scan,amount*.46);
     }
     float shade=shadow(p,n);
     ${walk ? "if(uMap>.5&&uLayer==0)" : ""}{
       vec3 paint=vMap.rgb;
       float direct=.756+.39*max(0.,dot(n,uSun))-.063*n.y;
       // Under the eaves and at the foot of a tower, less sky is visible.
       float wallFace=1.-smoothstep(.17,.74,abs(n.y));
       direct*=mix(1.,.932+.098*smoothstep(0.,48.,p.y),wallFace);
       if(kind==0||kind==1||kind==17)direct*=.975;
       if(kind==7)direct*=.97;
       if(kind==11&&n.y>.7)paint*=.91+.17*grain(floor(uv*.47));
       if(kind==3){
         float roll=fan?clamp(.982+(1.78+1.04*fired)*(scan.b-.49),.58,1.36):.112+1.806*scan.b;
         paint*=vec3(.956,1.074,1.205)*roll;
       }
       if(kind==2)paint*=.86+.38*grain(floor(uv*vec2(.53,.31)));
       vec3 lit=paint*direct*(.818+.182*shade);
       if(screen)lit=paint*(.565+.89*pow(max(0.,vWall.y),3.2))*(.92+.08*shade+.68*ties);
       if(coping)lit=paint*(.872+.11*shade+.043*n.y);
       if(uCoating>0.&&vBay.x>0.){
         int i=address();
         vec4 finish=texelFetch(uCladding,ivec2(i%1024,i/1024),0);
         // Surveyed finishes include the diagram's soft overcast exposure.
         // Keep a share of the sun, surface relief and hand-authored pigment.
         vec3 swatch=finish.rgb*(.92+.066*shade+.05*max(n.y,0.));
         float adherence=liner?.42:kind==2?.68:kind==3?.35:kind==7?.81:.84;
         // A narrow mullion measured from far away also contains its pane.
         // Retain silhouettes, roof ridges and the contrast of the recesses.
         vec3 bounded=clamp(swatch,lit-vec3(.44),lit+vec3(.43));
         // An edge sample may include both a white ridge and a red tile.
         // Keep a continuous clay course across the triangulated hip.
         if(kind==3){
           float terracotta=smoothstep(.12,.26,swatch.r-swatch.g);
           bounded=mix(lit,clamp(swatch,lit-.23,lit+.23),terracotta);
         }
         lit=mix(lit,bounded,uCoating*finish.a*adherence);
       }
       gl_FragColor=vec4(mapAir(lit,p),1.);return;
     }
     ${walk?.finish ?? ""}
    }`,
  };
}

export function prepareFacades(material: T.ShaderMaterial, walk: typeof walkFacades) {
  Object.assign(material, stoneShaders(walk));
  material.needsUpdate = true;
}

export function stoneMaterial(light: Light, walk?: typeof walkFacades) {
  const material = new T.ShaderMaterial({
    uniforms: light.uniforms,
    side: T.DoubleSide,
    ...stoneShaders(walk),
  });
  Object.assign(material.defaultAttributeValues, { bay: [0, 1, 1, 1] });
  return material;
}
