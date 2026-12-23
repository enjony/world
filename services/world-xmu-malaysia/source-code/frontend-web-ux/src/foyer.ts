import * as T from "three";
import { Model, Finish as F, ivory, marble, type Kit } from "./kit";
import { common, transparentOverlay, type Light } from "./light";
import { reflectionShader } from "./glazing";
import { bays, reception, safetyBand, screens } from "./reception";
import { hallPlan } from "./hall-plan";
import { galleries } from "./gallery";
import { fadeShell } from "./walk-facades";
import { planar } from "./planar";
import { foyer, gallery, nearEntrance, pose, random, type XYZ } from "./survey";

// Based on the university's panoramic view of the public entrance. The
// freestanding displays, plants and lighting are seen through a second glass wall.
// All lengths and the sliding action are approximations for this walk.
const { ceiling, wall, door, halfDoor } = foyer;
const floorY = 0.028;
const honey = 0xb0885e;
const enamel = 0x303238;
const strip = 0xfff3d5;

function interior(light: Light) {
  return new T.ShaderMaterial({
    uniforms: light.uniforms,
    side: T.DoubleSide,
    vertexShader: `
   attribute vec3 day;
   attribute vec4 illustration;
   varying vec3 p,n,base;
   varying float finish;
   void main(){
    mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
     m=m*instanceMatrix;
    #endif
    p=(m*vec4(position,1.)).xyz;
    n=normalize(transpose(inverse(mat3(m)))*normal);
    base=day;finish=illustration.w;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader:
      common +
      `
   varying vec3 p,n,base;
   varying float finish;
   void main(){
    if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
    vec3 face=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec2 uv=abs(face.y)>.7?p.xz:vec2(abs(face.z)>.7?p.x:p.z,p.y);
    vec3 pigment=base;
    int kind=int(finish+.5);
    if(kind==1)pigment*=.82+.34*texture2D(uStone,uv*.47).b;
    if(kind==4)pigment*=.81+.32*noise(uv*vec2(2.,62.));
    float edge=min(${gallery.end}-abs(p.x),min(p.z+13.95,p.y));
    float contact=.68+.32*smoothstep(-.1,.66,edge);
    if(p.z< -9.&&kind==14)contact*=.64+.45*smoothstep(.59,1.92,p.y);
    float fill=1.-smoothstep(0.,6.,-p.z-3.);
    float lit=smoothstep(7.,11.,-p.z);
    float outer=sat(face.z*.76+.43);
    float top=sat(face.y*.55+.62);
    vec3 sun=vec3(.56,.62,.73)*fill*(.21+.61*outer)*(1.-uNight*.91);
    vec3 warm=vec3(1.,.82,.68)*(.24+.78*lit+.38*top);
    // Wall washers below the shelf and a pool of light at the arch.
    float wash=exp(-1.64*abs(p.y-2.54)-2.4*abs(p.z+13.79));
    float kick=exp(-1.25*abs(p.y-2.11)-2.6*abs(p.z+12.7));
    warm+=vec3(1.,.841,.702)*(wash+.56*kick);
    warm*=1.-.45*smoothstep(4.06,4.29,p.y);
    float wing=smoothstep(6.15,7.4,abs(p.x));
    float endLight=smoothstep(14.,20.,abs(p.x));
    float rooms=wing*smoothstep(8.75,9.1,-p.z);
    sun+=vec3(.81,.9,1.)*wing*endLight*(.34+.33*abs(face.x))*(1.-.9*uNight);
    // The lighting in the glazed rooms falls off beyond the strip lights.
    // Under the edge of the slab the piers are back-lit from the court.
    float pier=smoothstep(3.54,3.8,-p.z)*(1.-smoothstep(5.38,5.53,-p.z))*step(4.5,abs(p.x))*(1.-abs(face.y));
    warm*=1.-.17*wing-.45*rooms;
    warm*=1.-.58*pier;
    sun*=1.-.89*pier*(1.-sat(face.z));
    float rim=pow(max(0.,face.z),2.);
    sun+=vec3(.54,.60,.73)*rim*pier*(1.-uNight);
    vec3 albedo=pigment;
    if(uLayer==2||uLayer==3)albedo=vec3(.74);
    vec3 colour=albedo*sqrt(sun+warm)*contact;
    if((kind==5||kind==13)&&uLayer!=2&&uLayer!=3){
     vec3 reflected=reflect(normalize(p-cameraPosition),face);
     float gleam=pow(sat(reflected.y),6.)+pow(sat(reflected.z),5.);
     // Satin aluminium and the dark powder coating return different highlights.
     if(p.z< -7.&&pigment.b>.58){
       float rim=smoothstep(.12,.97,abs(reflected.x));
       colour*=.32+.59*rim;
       gleam+=1.51*pow(abs(reflected.x),19.);
     }
     colour+=vec3(.35,.34,.32)*gleam*mix(.05,1.,smoothstep(.17,.51,pigment.r));
    }
    if(kind==2&&uLayer!=2&&uLayer!=3){
     float light=smoothstep(.61,2.86,p.y)*(.46+.54*noise(p.xy*vec2(.85,.22)));
     colour=mix(pigment*.46,vec3(.973,.952,.959),light*smoothstep(.25,.69,pigment.r));
    }
    if(kind==6&&uLayer!=2&&uLayer!=3)colour=pigment*1.24;
    if(uLayer==1)colour=pigment;
    if(uLayer==4)colour=vec3(contact);
    // Adapt to the interior as the eye passes into the shaded portico.
    // The ceiling and marble are dimmer than the sunlit forecourt outside.
    if(uLayer==0||uLayer==5||uLayer==7){
     float exterior=smoothstep(-1.8,8.2,cameraPosition.z)*(1.-uNight);
     colour*=mix(1.,kind==6?.65:.28,exterior);
    }
    gl_FragColor=vec4(colour,1.);
   }`,
  });
}

function plant(m: Model, sign: number) {
  m.frame(pose(2.535 * sign, -10.95));
  // A terracotta pot with a tapered body, raised lip and inset compost.
  m.place("flared", 0, 0.286, 0, 0.592, 0.516, 0.592, 0x79513a, F.Granite, 0, Math.PI);
  m.column(0, 0.529, 0, 0.636, 0.078, 0xa7744b, F.Granite, "annulus");
  m.column(0, 0.536, 0, 0.583, 0.021, 0x402d25, F.Earth, "drum");
  const rng = random(sign > 0 ? 371 : 502);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996;
    const spread = 0.148 + rng() * 0.226;
    const y = 0.726 + rng() * 1.17;
    const x = Math.cos(a) * spread,
      z = Math.sin(a) * spread;
    m.beam([x * 0.24, 0.515, z * 0.24], [x, y, z], 0.024, 0x594533, F.Bark);
    // Short, narrow leaves growing in a spiral around each cane.
    for (let j = 0; j < 15; j++) {
      const b = a + j * 2.39996,
        height = 0.07 + rng() * 0.39;
      const reach = 0.151 + rng() * 0.22;
      const tip = (t: number, w: number): XYZ => [
        x + Math.cos(b) * t * reach - Math.sin(b) * w,
        y + t * height - 0.33 * t * t * reach - 0.31 * Math.abs(w),
        z + Math.sin(b) * t * reach + Math.cos(b) * w,
      ];
      const tint = [0x39571f, 0x354517, 0x74853f, 0x486429][(i + j) % 4]!;
      for (const edge of [-0.031, 0.031]) {
        const middle = tip(0.44, edge);
        m.face(tip(0, 0), middle, tip(0.44, 0), tint, F.Turf);
        m.face(tip(0.44, 0), middle, tip(1, 0), tint, F.Turf);
      }
    }
  }
}

function hall(m: Model) {
  // Suspended ceiling with recessed downlights and two return air registers.
  m.box(0, ceiling + 0.09, -8.5, 12.8, 0.18, 11, ivory);
  m.box(0, 2.2, -13.98, 12.8, 4.44, 0.12, marble, F.Granite);
  for (const s of [-1, 1]) {
    const rear = -12.82;
    m.column(s * 5.11, ceiling * 0.5, rear, 0.68, ceiling, marble, F.Granite);
    for (let i = 1; i < 6; i++)
      m.column(s * 5.11, (ceiling * i) / 6, rear, 0.684, 0.013, 0x805d4e, F.Granite);
    m.column(s * 5.11, 0.088, rear, 0.695, 0.12, 0x806e5f, F.Steel);
    for (const z of [-4.55, -6.94, -9.19, -11.41]) {
      for (const x of [1.87, 4.98]) {
        m.column(x * s, ceiling - 0.017, z, 0.18, 0.038, enamel, F.Steel, "pole");
        m.column(x * s, ceiling - 0.035, z, 0.129, 0.015, 0x7d6f64, F.Steel, "pole");
      }
    }
    m.box(s * 3.41, ceiling - 0.012, -6.47, 0.69, 0.035, 0.51, enamel, F.Steel);
    for (let i = -4; i <= 4; i++)
      m.box(s * 3.41 + i * 0.072, ceiling - 0.038, -6.47, 0.039, 0.018, 0.5, marble);
  }
  m.box(0, 1.31, -13.83, 11.36, 2.58, 0.07, 0xe7d3bc, F.Granite);
  for (let i = -5; i <= 5; i++) m.box(i * 1.01, 1.31, -13.79, 0.014, 2.55, 0.019, honey, F.Steel);
  for (const s of [-1, 1]) {
    m.box(s * 4.49, 2.62, -13.58, 2.69, 0.13, 0.48, strip, F.Light);
  }
  for (const s of [-1, 1]) plant(m, s);
}

function glazing(light: Light) {
  const material = transparentOverlay(light, {
    uniforms: { ...light.uniforms, uBand: { value: safetyBand() } },
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
    varying vec3 p,n;
    varying vec2 panel;
    void main(){
     p=(modelMatrix*vec4(position,1.)).xyz;
     n=mat3(modelMatrix)*normal;
     panel=uv;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:
      common +
      reflectionShader +
      `
    varying vec3 p,n;
    varying vec2 panel;
    uniform sampler2D uBand;
    void main(){
     if(uDepthOnly>.5||uLayer==2||uLayer==3)discard;
     vec3 face=normalize(n)*(gl_FrontFacing?1.:-1.);
     vec3 v=normalize(cameraPosition-p);
     bool side=abs(p.x)>${wall}-.06;
     bool inner=p.z< -7.&&!side;
     float fresnel=pow(1.-sat(dot(v,face)),4.);
     vec4 sampleView=portalReflection(p,face);
     vec3 reflected=reflect(-v,face);
     float band=smoothstep(-.3,.22,reflected.y);
     vec3 room=mix(vec3(.15,.128,.099),vec3(.71,.65,.526),band);
     float mullion=abs(fract((p.x+reflected.x*7.)*.63)-.5);
     room*=.86+.14*smoothstep(.01,.045,mullion);
     vec3 tone=inner?room:vec3(.147,.189,.205);
     vec3 color=mix(tone,sampleView.rgb,sampleView.a*.87);
     float alpha=mix(inner?.135:.29,.88,fresnel);
     if(side){
       bool outside=abs(p.z-(${gallery.front}))<.1||abs(p.x)>${gallery.end}-.55;
       vec3 tint=outside?vec3(.156,.19,.22):room;
       color=mix(tint,sampleView.rgb,.88*sampleView.a);
       alpha=mix(outside?.19:.15,.71,fresnel);
       if(!outside&&reflected.z>0.){
         // Follow the reflection of the arcade into the dark partition.
         // Project both rows of frames onto their own depths.
         vec3 ray=reflected/max(.01,reflected.z);
         vec2 at=p.xy+ray.xy*(-3.19-p.z);
         float x=at.x+2.73*ray.x;
         float arch=1.-smoothstep(1.17,1.56,abs(mod(x+2.22,4.44)-2.22));
         float frame=smoothstep(.023,.09,abs(mod(at.x,1.48)-.74));
         float open=smoothstep(.04,.18,min(at.y,4.21-at.y))*frame;
         open*=smoothstep(.04,.14,abs(at.y-3.13));
         open*=1.-smoothstep(19.79,20.17,abs(at.x));
         float radiance=(.13+.87*arch)*open*(1.-.92*uNight);
         color=mix(color,vec3(.81,.88,.97),radiance);
         alpha=mix(alpha,.31,radiance);
       }
     }
     if(inner&&reflected.z>0.){
       // Intersect the reflected ray with the actual entrance screen.
       // Only light from its opening tints the inner glass.
       vec2 at=p.xy+reflected.xy*((-3.06-p.z)/max(.01,reflected.z));
       vec2 opening=vec2(3.08,1.59)-abs(at-vec2(0.,1.69));
       float clear=smoothstep(-.16,.16,min(opening.x,opening.y));
       float bars=abs(abs(at.x)-1.69);
       float sky=clear*smoothstep(.046,.128,bars);
       color=mix(color, vec3(.803,.881,1.), sky*(1.-.92*uNight));
       // Blue spill falls off at the floor of the portico.
       float spill=sky*smoothstep(-.41,.74,at.y)*(1.-.94*uNight);
       alpha+=.228*spill*(1.-alpha);
     }
     // A pale safety band follows the moving pane rather than the doorway.
     float stripe=abs(p.y-1.32);
     float edge=max(.001,fwidth(p.y));
     float film=1.-smoothstep(.055-edge,.055+edge,stripe);
     film=max(film,1.-smoothstep(.004-edge,.004+edge,abs(stripe-.071)));
     if(side)film=0.;
     // From the shade, a bright portico lifts scattered light on the
     // outside glazing. Retain the reflection of the ceiling lights.
     if(!inner&&(p.z> -3.35||abs(p.x)>19.49)){
       float within=smoothstep(2.85,4.34,-cameraPosition.z)*(1.-smoothstep(19.75,20.25,abs(cameraPosition.x)));
       float daylight=within*(1.-uNight);
       float end=smoothstep(19.46,19.75,abs(p.x));
       float spill=daylight*mix(.22,.41,end)*(.71+.29*smoothstep(.68,2.65,p.y));
       // Project through the stone arcade. Sunlit edges scatter more
       // than the shaded backs of the piers and the upper mouldings.
       float through=p.x-v.x*((-.42-p.z)/max(.05,-v.z));
       float aperture=1.-smoothstep(1.24,1.62,abs(mod(through+2.22,4.44)-2.22));
       spill*=mix(.52+1.11*aperture,1.,end);
       color=mix(color,vec3(.88,.938,1.),daylight);
       alpha+=spill*(1.-alpha);
       if(reflected.y>0.02){
         vec2 at=p.xz+reflected.xz*((4.16-p.y)/reflected.y);
         float span=abs(at.x)-7.14;
         float phase=mod(span+1.48333,2.96667)-1.48333;
         float lamp=max(.012,fwidth(span));
         float lum=clamp(.5+(.037-abs(phase))/lamp,0.,min(1.,.074/lamp));
         lum*=smoothstep(-13.7,-13.5,at.y)*(1.-smoothstep(-9.1,-8.95,at.y))*step(-.1,span)*step(span,12.1);
         color+=vec3(.83,.73,.61)*lum*within;
       }
     }
     if(inner){
       // Keep the lettering at a consistent height along all the panes.
       vec2 uv=vec2(panel.x*${bays}.0,(p.y-1.55)/.244+.5);
       vec3 print=texture2D(uBand,uv).rgb;
       float mask=1.-smoothstep(.122-edge,.122+edge,abs(p.y-1.55));
       float adaptation=smoothstep(-1.8,8.2,cameraPosition.z)*(1.-uNight);
       print*=vec3(.72,.69,.72)*(1.-.77*adaptation);
       color=mix(color,print,mask);
       alpha=mix(alpha,.983,mask);
       film=0.;
     }
     gl_FragColor=vec4(mix(color,vec3(.83,.824,.773),film*.86),mix(alpha,.68,film));
    }`,
  });
  return (x: number, z: number, w: number, top: number, yaw = 0) => {
    const pane = new T.Mesh(new T.PlaneGeometry(w, top - 0.08), material);
    pane.name = "A3 glazing";
    pane.position.set(x, (top + 0.08) / 2, z);
    pane.rotation.y = yaw;
    return pane;
  };
}

// The floor mirror preserves X and Z. If all four corner rays head
// towards the reception and hit its rear plane inside the two returns,
// neither the camera nor its reflection can see the outside arcade.
function facesReception(camera: T.PerspectiveCamera) {
  const { x, z } = camera.position;
  const bound = gallery.end - gallery.jamb / 2;
  if (Math.abs(x) >= bound) return false;
  const e = camera.matrixWorld.elements;
  const height = Math.tan((camera.fov * Math.PI) / 360);
  const reach = Math.max(0, z - gallery.back);
  for (let i = 0; i < 4; i++) {
    const u = (i & 1 ? 1 : -1) * height * camera.aspect;
    const v = (i & 2 ? 1 : -1) * height;
    const depth = e[10] - u * e[2] - v * e[6];
    if (depth <= 0.01) return false;
    const side = u * e[0] + v * e[4] - e[8];
    if (Math.abs(x + (side * reach) / depth) >= bound) return false;
  }
  return true;
}

// A real, clipped reflected view keeps the base of the mullions in contact
// with the tiles as the visitor walks past them, including on touch screens.
function polishedFloor(light: Light, small: boolean) {
  // The structural slab ends only 8 mm below this finish. Clip just above
  // the tile surface so that the substrate cannot obscure the reflected view.
  const mirror = planar("Polished floor", small ? 372 : 744, small, -0.004);
  const origin = new T.Vector3(0, floorY, 0),
    normal = new T.Vector3(0, 1, 0);
  const amount = { value: 0 };
  const floor = new T.Mesh(
    new T.PlaneGeometry(2 * gallery.end - gallery.jamb, 11),
    new T.ShaderMaterial({
      uniforms: {
        ...light.uniforms,
        uReflection: { value: mirror.texture },
        uProject: { value: mirror.transform },
        uAmount: amount,
      },
      vertexShader: `
   varying vec3 p;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
      fragmentShader:
        common +
        `
   varying vec3 p;
   uniform mat4 uProject;
   uniform sampler2D uReflection;
   uniform float uAmount;
   void main(){
    vec2 uv=p.xz/.91;
    vec2 seam=abs(fract(uv+.5)-.5);
    vec2 aa=max(vec2(.0003),fwidth(uv));
    vec2 inside=smoothstep(-aa,aa,seam-.00123);
    float joint=1.-inside.x*inside.y;
    vec3 grainTex=texture2D(uStone,uv*.31).rgb;
    vec3 pigment=vec3(.744,.653,.561)*(.981+.034*grain(floor(uv+.5))+.081*(grainTex.b-.5));
    float ax=abs(p.x);
    float rear=abs(p.z+8.26+ax*.20625);
    float edge=min(${gallery.end - gallery.jamb / 2}-ax,min(p.z+14.,ax>${wall}?abs(p.z-(${gallery.back})):rear));
    float pillar=length(vec2(ax-5.11,p.z+12.82))-.34;
    ${gallery.columns.map(({ x, z, radius }) => `pillar=min(pillar,length(vec2(ax-${x},p.z-(${z})))-${radius});`).join("\n")}
    float contact=.68+.32*smoothstep(-.075,.71,min(edge,pillar));
    if(p.z< -9.){
      float base=length(vec2(abs(p.x)-2.535,p.z+10.95))-.285;
      float seats=min(length(p.xz-vec2(3.42,-11.73)),length(p.xz-vec2(4.86,-11.86)))-.26;
      float counter=max(abs(abs(p.x+4.26)-.93)-.05,abs(p.z+11.31)-.37);
      float stands=max(abs(abs(p.x)-4.77)-.34,abs(p.z+10.19)-.25);
      counter=min(counter,stands);
      float legs=min(base,min(seats,counter));
      contact*=.54+.46*smoothstep(-.05,.53,legs);
    }
    float outside=smoothstep(-1.8,8.2,cameraPosition.z)*(1.-uNight);
    float lightWell=(1.-smoothstep(1.42,4.6,abs(p.x)))*smoothstep(8.9,11.8,-p.z);
    vec3 colour=pigment*vec3(.563,.531,.517)*contact*(1.-.72*outside)*(1.+.97*lightWell);
    // Contact below the furniture visible through the glass screen.
    if(p.z< -8.92&&ax>6.25) {
      float row=length(vec2((ax-8.26)*.43,p.z+10.26));
      float table=length(vec2((ax-12.66)*.5,p.z+10.55));
      float bench=length(vec2((ax-17.3)*.35,p.z+13.04));
      colour*=.52+.48*smoothstep(.04,1.03,min(bench,min(table,row)));
    }
    colour*=1.-.156*smoothstep(4.,8.,ax);
    vec3 v=normalize(cameraPosition-p);
    vec4 q=uProject*vec4(p,1.);
    vec2 tc=.5+.5*q.xy/max(.001,q.w);
    vec2 guard=smoothstep(vec2(.0),vec2(.041),min(tc,1.-tc));
    float spec=(.174+.482*pow(1.-sat(v.y),3.))*guard.x*guard.y*uAmount;
    vec2 tap=tc+.0011*(grainTex.rg-.5);
    vec2 rough=vec2(.0009,.00144)*(.64+sat(q.w*.142));
    vec3 reflection=texture2D(uReflection,tap).rgb*.36;
    reflection+=.16*(texture2D(uReflection,tap+rough).rgb+texture2D(uReflection,tap-rough).rgb
                +texture2D(uReflection,tap+rough*vec2(1.,-1.)).rgb+texture2D(uReflection,tap-rough*vec2(1.,-1.)).rgb);
    // Bright diffusers are clipped to display white in the mirror target.
    // Lift highlights without brightening the frames or furniture.
    reflection*=1.+.64*smoothstep(.78,1.,reflection.g);
    colour=sqrt(mix(colour*colour,reflection*reflection,spec))*(1.-joint*.19);
    if(uLayer==1)colour=pigment;
    if(uLayer==2||uLayer==3)colour=vec3(.702)*contact;
    if(uLayer==4)colour=vec3(contact);
    gl_FragColor=vec4(colour,1.);
   }`,
    }),
  );
  floor.name = "Porcelain tiles";
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, floorY, -8.5);
  function reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    now: number,
    exterior: T.Group,
  ) {
    amount.value = 0;
    const { x, z, y } = camera.position;
    const range = Math.hypot(Math.max(0, Math.abs(x) - gallery.end), z + 6, y - 1.69);
    const layer = light.uniforms.uLayer.value;
    if (
      range > 13 ||
      y > 4.7 ||
      y <= floorY ||
      z < -10 ||
      (layer !== 0 && layer !== 7 && layer !== 5)
    )
      return;
    // An oblique approach can reveal a side arch in the tiles.
    const outside = exterior.visible;
    const sill = floor.position.z + floor.geometry.parameters.height / 2;
    if (z > sill + 0.08 && facesReception(camera)) exterior.visible = false;
    floor.visible = false;
    try {
      mirror.capture(renderer, scene, camera, now, light, origin, normal);
    } finally {
      floor.visible = true;
      exterior.visible = outside;
    }
    amount.value = 1 - T.MathUtils.smoothstep(range, 9, 13);
  }
  return { floor, reflect };
}

export function entranceHall(parts: Kit, light: Light, small: boolean, shell: T.Mesh) {
  const group = new T.Group();
  group.name = "A3 public foyer";
  const details = new Model();
  hall(details);
  galleries(details);
  reception(details);
  const finish = interior(light);
  const { floor, reflect } = polishedFloor(light, small);
  group.add(details.build(parts, finish).root, floor);
  const pane = glazing(light);
  const fade = fadeShell(light, shell);
  for (const sign of [-1, 1]) {
    const span = gallery.end - wall - gallery.jamb / 2;
    const x = sign * (wall + span / 2);
    const end = gallery.end * sign;
    const turn = foyer.lobby - foyer.setback;
    group.add(
      pane(x, gallery.front, span, ceiling),
      pane(end, gallery.axis, 3.09, ceiling, Math.PI / 2),
      pane(x, gallery.back, span, ceiling),
      pane(wall * sign, (turn + gallery.back) / 2, gallery.back - turn, ceiling, Math.PI / 2),
    );
  }
  // Each half of the fixed wall needs only one draw for the glazing.
  for (const { frame, span } of screens)
    group.add(pane(frame.x, frame.z, span, ceiling, frame.yaw));
  const leaves = [-1, 1].map((sign) => {
    group.add(pane((sign * (wall + halfDoor)) / 2, -2.935, wall - halfDoor, 4.94));
    const frame = new Model();
    const mid = sign * halfDoor * 0.5;
    frame.box(sign * 0.029, 1.598, door, 0.058, 3.018, 0.078, enamel, F.Steel);
    frame.box(sign * (halfDoor - 0.018), 1.598, door, 0.035, 3.018, 0.076, enamel, F.Steel);
    frame.box(mid, 0.11, door, halfDoor, 0.084, 0.078, enamel, F.Steel);
    frame.box(mid, 3.068, door, halfDoor, 0.082, 0.078, enamel, F.Steel);
    frame.box(sign * 0.061, 1.46, door + 0.042, 0.012, 2.52, 0.007, honey, F.Bronze);
    const leaf = frame.build(parts, finish).root;
    leaf.name = "Sliding leaf";
    leaf.add(pane(mid, door, halfDoor, 3.1));
    group.add(leaf);
    return { sign, leaf };
  });
  function reset() {
    group.visible = false;
    fade(0);
  }
  function update(eye: T.Vector3, open: number) {
    if (!nearEntrance(eye)) return;
    group.visible = true;
    fade(1 - T.MathUtils.smoothstep(Math.hypot(eye.x, eye.y, eye.z + 6), 40, 54));
    const layer = light.uniforms.uLayer.value;
    finish.side = layer === 2 || layer === 3 ? T.FrontSide : T.DoubleSide;
    for (const { sign, leaf } of leaves) leaf.position.x = sign * open * halfDoor;
  }
  // Frustum rays lie between the four corner rays. Only cull the exterior
  // if the entire view is inside the hall and directed away from the exit.
  function enclosed(camera: T.PerspectiveCamera) {
    const { x, y, z } = camera.position;
    if (
      z > gallery.front - 0.07 ||
      z < foyer.lobby - foyer.setback ||
      Math.abs(x) >= gallery.end - gallery.jamb / 2 ||
      y >= ceiling ||
      y < floorY
    )
      return false;
    return facesReception(camera);
  }
  return { group, reset, update, reflect, enclosed, hallPlan };
}
