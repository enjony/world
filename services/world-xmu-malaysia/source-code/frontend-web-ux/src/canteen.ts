import { menuBoards } from "./menu-boards";
import * as T from "three";
import { Model, Finish as F, frames, ivory, zinc, type Kit } from "./kit";
import { common, type Light } from "./light";
import { fadeShell } from "./walk-facades";
import { reflectionShader } from "./glazing";
import { doorStation, pose, type Canteen } from "./survey";

// The walk stops at the glazing. The room and its furniture are in local
// metres behind it, so a side step reveals a different view between seats.
function front(site: Canteen, light: Light) {
  const geo = new T.BufferGeometry();
  const faces: number[] = [];
  const arc = site.code === "D6";
  const points = arc
    ? Array.from({ length: 73 }, (_, i) => doorStation(site, i))
    : [-20.73, 20.73].map((x) => ({ x, z: site.front }));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      top = arc ? 4.71 : 3.48;
    faces.push(a.x, 0, a.z, b.x, 0, b.z, b.x, top, b.z, a.x, 0, a.z, b.x, top, b.z, a.x, top, a.z);
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(faces, 3));
  geo.computeVertexNormals();
  const material = new T.ShaderMaterial({
    uniforms: light.uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 p,n,q;
      void main(){
       q=position;p=(modelMatrix*vec4(position,1.)).xyz;
       n=mat3(modelMatrix)*normal;
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:
      common +
      reflectionShader +
      `
      varying vec3 p,n,q;
      void main(){
       vec3 eye=normalize(cameraPosition-p);
       vec3 ray=reflect(-eye,n);
       vec4 local=portalReflection(p,n);
       vec3 hood=mix(vec3(.18,.19,.19),skyColor(ray)*.55,smoothstep(.05,.38,ray.y));
       vec3 env=mix(hood*(1.-.69*uNight),local.rgb,local.a);
       float f=.045+.955*pow(1.-sat(dot(eye,n)),5.);
       float coat=.065+.935*2.*f/(1.+f);
       float edge=1.-smoothstep(.002,.004+fwidth(q.x),abs(q.x));
       float gasket=edge*step(0.,q.z)*step(q.y,2.58);
       float contact=1.-smoothstep(0.,.1,q.y);
       float tint=(1.-coat)*(.098+.52*gasket+.25*contact);
       float alpha=coat+tint;
       vec3 glass=mix(vec3(.19,.32,.31),vec3(.06,.13,.11),gasket);
       gl_FragColor=vec4((env*coat+glass*tint*(1.-.53*uNight))/alpha,alpha);
      }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.name = site.code + " windows";
  return mesh;
}

function finish(light: Light, round: boolean, map: T.DataTexture) {
  return new T.ShaderMaterial({
    uniforms: { ...light.uniforms, uContact: { value: map }, uRound: { value: round } },
    vertexShader: `
    attribute vec3 day;
    attribute vec4 illustration;
    varying vec3 p,n,base;
    varying float kind;
    void main(){
     mat4 m=mat4(1.);
     #ifdef USE_INSTANCING
       m=instanceMatrix;
     #endif
     p=(m*vec4(position,1.)).xyz;
     n=normalize(transpose(inverse(mat3(m)))*normal);
     base=day;kind=illustration.w;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:
      common +
      `
    varying vec3 p,n,base;
    varying float kind;
    uniform bool uRound;
    uniform sampler2D uContact;
    void main(){
     vec3 normal=normalize(n);
     vec3 pigment=base;
     int k=int(kind+.5);
     if(k==4){
       vec2 board=vec2(p.x,abs(normal.y)>.6?p.z:p.y);
       float fade=1.-smoothstep(.006,.04,fwidth(board.y));
       pigment*=1.+.24*fade*(noise(board*vec2(1.3,83.))-.5);
     }
     float z=uRound?abs(p.z):p.z-9.37;
     float edge=uRound?15.11-length(p.xz*vec2(1.075,1.)):20.81-p.z;
     float ao=.63+.37*smoothstep(0.,.81,p.y);
     if(k==17){
       vec2 g=p.xz/.63;
       vec2 span=max(vec2(.001),fwidth(g));
       vec2 joint=(1.-smoothstep(vec2(0.),span+.004,abs(fract(g+.5)-.5)))*min(vec2(1.),.012/span);
       vec2 tile=floor(g);
       if(uRound){
         pigment*=mix(.72,1.,step(1.,mod(tile.x+2.,8.)));
       }else if(abs(abs(tile.x+.5)-3.)<1.&&p.z>15.){
         float i=mod(tile.y+floor(tile.x*.5),6.);
         if(i<1.)pigment=vec3(.63,.38,.16);
         else if(i<3.)pigment=vec3(.26,.267,.265);
       }
       pigment*=.94+grain(tile)*.096-.32*max(joint.x,joint.y);
       ao=texture2D(uContact,p.xz/48.+.5).r;
     }
     float pool=exp(-1.1*abs(z-2.24))*(1.-smoothstep(1.76,2.9,p.y));
     float window=1.-smoothstep(.0,7.,edge);
     float line=abs(fract(p.x/4.1+.5)-.5);
     float soffit=exp(-6.*line)*smoothstep(2.52,3.2,p.y);
     float ceiling=1.-smoothstep(.1,.75,abs(z-4.));
     float returnLight=.16*soffit+(.21+.16*normal.y)*pool;
     vec3 light=vec3(1.,.895,.737)*(.36+.26*normal.y+returnLight);
     light+=vec3(.41,.51,.62)*(.29+.14*normal.x+.42*window+.21*normal.z)*(1.-uNight*.91);
     if(normal.y<-.9&&p.y>3.)light+=vec3(.19,.18,.165)+vec3(.53,.38,.166)*ceiling;
     vec3 colour=pigment*sqrt(light)*ao;
     if(k==5)colour+=.21*abs(normal.x)+.11*normal.y;
     if(k==6)colour=pigment*1.4;
     if(uLayer==1)colour=pigment;
     if(uLayer==2||uLayer==3)colour=vec3(.75)*sqrt(light)*ao;
     if(uLayer==4)colour=vec3(ao);
     gl_FragColor=vec4(colour,1.);
    }`,
  });
}

const oak = 0xd9b784,
  white = 0xefece1,
  iron = 0x434846;
function table(m: Model, x: number, z: number, wood: boolean, booth = false) {
  const top = wood ? oak : 0xe3d3b4;
  m.box(x, 0.753, z, 1.78, 0.05, 0.81, top, F.Wood);
  m.box(x, 0.713, z, 1.71, 0.042, 0.69, iron, F.Steel);
  for (const s of [-1, 1]) {
    const tx = x + s * 0.61;
    m.box(tx, 0.37, z, 0.072, 0.7, 0.19, iron, F.Steel);
    m.box(tx, 0.045, z, 0.096, 0.051, 0.7, zinc, F.Steel);
    if (booth && s === -1) {
      const fabric = x < 0 ? 0x555824 : 0x293544;
      m.box(x, 0.246, z - 0.73, 1.79, 0.44, 0.56, fabric);
      m.box(x, 0.72, z - 0.982, 1.79, 0.72, 0.146, fabric);
      continue;
    }
    for (const j of [-1, 1]) {
      const px = x + j * 0.419,
        pz = z + s * 0.727;
      const chair = wood ? 0xc5a171 : j === 1 ? white : 0xffc132;
      const mat = wood ? F.Wood : F.Plaster;
      m.box(px, 0.464, pz, 0.474, 0.056, 0.44, chair, mat);
      m.box(px, 0.645, pz + s * 0.213, 0.468, 0.361, 0.038, chair, mat, 0, s * 0.105);
      m.box(px, 0.943, pz + s * 0.244, 0.461, 0.101, 0.034, chair, mat, 0, s * 0.105);
      for (const leg of [-0.209, 0.209]) {
        m.box(px + leg, 0.868, pz + s * 0.237, 0.044, 0.148, 0.034, chair, mat, 0, s * 0.105);
        for (const dir of [-1, 1]) {
          m.box(
            px + leg,
            0.239,
            pz + dir * 0.184,
            0.022,
            0.45,
            0.022,
            iron,
            F.Steel,
            0,
            -dir * 0.087,
          );
        }
      }
    }
  }
}

// The central food island at D6 has two service fronts. At LY3 the stalls
// line the back wall, with a mixture of booth seating and loose chairs.
function stalls(m: Model, round: boolean, count: number, width: number) {
  const back = round ? 0 : 9.37;
  m.box(0, 1.6, back, width * count, 3.2, 0.32, 0xaaa697);
  for (const side of round ? [0, Math.PI] : [0]) {
    m.frame(pose(0, back, side));
    for (let i = 0; i <= count; i++) {
      const x = (i - count * 0.5) * width;
      m.box(x, 1.61, 1.087, 0.246, 3.22, 1.98, ivory);
      if (i === count) break;
      const a = x + width * 0.5;
      m.box(a, 0.43, 1.51, width - 0.24, 0.86, 0.87, round && i % 2 ? 0x54524d : 0xe3ded2);
      m.box(a, 0.091, 1.945, width - 0.24, 0.16, 0.02, iron, F.Steel);
      m.box(a, 0.928, 1.53, width - 0.2, 0.142, 0.965, iron, F.Granite);
      m.box(a, 2.56, 1.49, width - 0.22, 1.22, 0.72, frames, F.Steel);
      const dir = i % 2 ? -1 : 1;
      m.box(a + dir * 0.87, 1.176, 1.43, 1.38, 0.39, 0.52, 0x586467, F.Steel);
      m.box(a + dir * 0.87, 1.17, 1.71, 1.24, 0.26, 0.045, 0x95c8c4, F.Glass);
      m.box(a - dir * 0.68, 1.155, 1.61, 0.38, 0.32, 0.24, frames, F.Steel);
      for (const y of [1.06, 1.55]) {
        m.box(a, y, 0.489, width - 0.246, 0.035, 0.569, zinc, F.Steel);
        for (let j = 0; j < 6; j++) {
          const h = 0.15 + 0.042 * ((i * 3 + j) % 5);
          m.box(
            x + 0.53 + j * 0.57,
            y + h * 0.5 + 0.017,
            0.49,
            0.16,
            h,
            0.16,
            (i + j) % 2 ? 0xaa7654 : white,
          );
        }
      }
    }
  }
}

// A small floor-space occlusion field keeps table and pillar contact on
// compact devices, where the desktop screen-space pass is disabled.
function contactField() {
  const size = 384,
    density = 8,
    data = new Uint8Array(size * size).fill(255);
  function footprint(x: number, z: number, width: number, depth: number, strength: number) {
    const tx = (x + 24) * density,
      tz = (z + 24) * density;
    const w = width * density,
      d = depth * density;
    for (let j = Math.floor(tz - d); j < tz + d; j++)
      for (let i = Math.floor(tx - w); i < tx + w; i++) {
        const falloff = Math.max(0, 1 - ((j + 0.5 - tz) / d) ** 2 - ((i + 0.5 - tx) / w) ** 2);
        data[i + j * size] = Math.round(data[i + j * size]! * (1 - strength * falloff));
      }
  }
  const map = new T.DataTexture(data, size, size, T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return { map, footprint };
}

export function canteen(site: Canteen, parts: Kit, light: Light, shell: T.Mesh) {
  const m = new Model(),
    round = site.code === "D6";
  const { base, floor, front: z } = site;
  const { map, footprint } = contactField();
  const width = round ? 4.2 : 4.42,
    count = round ? 5 : 9;
  const ceiling = round ? 3.45 : 3.15;
  if (round) {
    for (let i = 0; i < 72; i++) {
      const a = doorStation(site, i),
        b = doorStation(site, i + 1);
      m.face([0, 0.016, 0], [a.x, 0.016, a.z], [b.x, 0.016, b.z], 0xafa89f, F.HonedStone);
      m.face([0, ceiling, 0], [b.x, ceiling, b.z], [a.x, ceiling, a.z], white);
      // Inset the spandrel behind the coarsest drum chord, including
      // at oblique approaches. A flush fascia punches through the glass.
      const k = 0.989;
      m.quad(
        [a.x * k, ceiling, a.z * k],
        [b.x * k, ceiling, b.z * k],
        [b.x * k, 4.75, b.z * k],
        [a.x * k, 4.75, a.z * k],
        0x535957,
        F.Steel,
      );
    }
    for (const s of [-1, 1]) {
      m.box(0, 3.285, s * 2, 21.4, 0.33, 4.1, white);
      m.box(0, 3.133, s * 3.947, 20.86, 0.055, 0.12, 0xffefc5, F.Light);
      m.box(0, 3.32, s * 8.42, 20.74, 0.26, 0.8, white);
      for (const side of [-1, 1]) {
        for (const x of [2.82, 4.64, 7.47, 9.29]) {
          for (const row of [5.54, 8.41, 11.18]) {
            if (row + 1 > Math.sqrt(z * z - ((x + 0.9) / 0.93) ** 2)) continue;
            table(m, x * s, row * side, true);
            footprint(x * s, row * side, 1.85, 1.67, 0.54);
          }
        }
        m.column(6.01 * s, 1.724, 7.14 * side, 0.55, 3.46, white, F.Plaster);
        footprint(6.01 * s, 7.14 * side, 0.85, 0.85, 0.48);
      }
    }
  } else {
    m.box(0, -floor * 0.5, 15.05, 41.46, floor + 0.032, 11.52, 0xc3bfb6, F.HonedStone);
    m.box(0, 3.345, 14.81, 41.46, 0.39, 11.12, white);
    m.box(0, 3.31, 20.37, 41.46, 0.345, 0.04, 0x48494b, F.Steel);
    for (const s of [-1, 1]) {
      for (const x of [4.06, 11.24, 17.9]) {
        m.box(s * x, 1.63, 15.3, 0.56, 3.26, 0.55, white);
        footprint(x * s, 15.3, 0.94, 0.91, 0.49);
      }
      for (const x of [3.12, 4.94, 8.06, 9.88, 12.45, 14.27, 17.38, 19.2]) {
        for (const row of [13.82, 16.99]) {
          table(m, x * s, row, false, row > 15 && x < 15);
          footprint(x * s, row, 1.68, 1.74, 0.55);
        }
      }
    }
  }
  stalls(m, round, count, width);
  m.frame();
  for (let i = -4; i <= 4; i++) {
    for (const row of round ? [-11.8, -6, 6, 11.8] : [12.8, 16.14, 19.15]) {
      const x = i * 4.1;
      if (round && Math.hypot((Math.abs(x) + 0.8) / 0.93, Math.abs(row) + 0.3) > z) continue;
      if (round) {
        m.box(x, ceiling - 0.024, row, 0.645, 0.064, 0.62, ivory);
        m.box(x, ceiling - 0.057, row, 0.54, 0.022, 0.48, zinc);
        for (const dx of [-1.27, 1.27])
          m.column(x + dx, ceiling - 0.024, row, 0.148, 0.065, 0xfff2d6, F.Light, "pole");
      } else {
        m.box(x, ceiling - 0.018, row, 1.29, 0.056, 0.48, ivory);
        m.box(x, ceiling - 0.048, row, 1.195, 0.022, 0.412, 0xfff3d9, F.Light);
      }
    }
  }
  const { root } = m.build(parts, finish(light, round, map));
  root.name = site.code + " dining room";
  root.position.set(base.x, floor, base.z);
  root.rotation.y = base.yaw;
  root.add(front(site, light), menuBoards(round, light, width, count));
  // Over the last 12 metres of the approach the original opaque
  // facade dissolves into the real glass. Keep it in the depth pass
  // with its original material so the cached shadows never change.
  const fade = fadeShell(light, shell);
  function show(t: number) {
    root.visible = t > 0;
    fade(t);
  }
  show(0);
  return { group: root, show };
}
