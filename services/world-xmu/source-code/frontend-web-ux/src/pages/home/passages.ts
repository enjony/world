import * as T from "three";
import { canopy, flowers } from "./plants";
import { Campus, roof, post } from "./campus";
import { road, tunnelYaw, tunnelZ, terrainHeight, tunnelFloor } from "./relief";
import { segments } from "./terrain";
import { paintings } from "./furong-art";
import { noise } from "./noise";
const spring = 1.24;
// The vault and portal structures are part of the Blender master.
function shell(c: Campus, length: number, pitch: number) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      paint: { value: paintings(c.high) },
      grain: { value: noise },
      pitch: { value: pitch },
      halfLength: { value: length / 2 },
    },
    vertexShader: `
 varying vec3 v;

 void main(){
 v=position;

 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 varying vec3 v;

 uniform sampler2D paint;
 uniform sampler2D grain;
 uniform float pitch;
 uniform float halfLength;
 uniform mat4 modelMatrix;
 float n(vec2 p){return texture2D(grain,p).r-.5;}
 void main(){
 float across=abs(v.z);
 float x=v.x+halfLength;
 float h=v.y;
 float toEnd=halfLength-abs(v.x);
 vec2 q=vec2(x,v.y+v.z);
 float grit=n(q*.56)*.08+n(q*.017)*.10+n(q*.0046)*.16;
 float phase=abs(fract(x/pitch)-.5);
 float light=.5+.5*cos(6.283185*phase);
 float distanceToEye=length(cameraPosition-(modelMatrix*vec4(v,1.)).xyz);
 vec3 col;
 if(h<.02&&across<3.9999){
 // Slab joints, chipped centre marking and darkened shoulders.
 float side=abs(fract(x*.207)-.5);
 float joint=1.-smoothstep(.001,.003+fwidth(x)*.27,side);
 col=vec3(.258,.231,.193)*(.77+.17*light+grit*1.9);
 col*=1.-.43*smoothstep(2.5,3.6,across);
 float ink=1.-smoothstep(.04,.065+fwidth(v.z)*.45,across+n(q*.14)*.009);
 col=mix(col,mix(vec3(.77,.67,.27),vec3(.74,.73,.69),step(.55,fract(x*.14))),ink*(.76+grit*2.));
 col*=1.-.4*joint*(1.-smoothstep(.02,.6,fwidth(x)));
 }else if(h<2.37){
 float t=clamp(x/(2.*halfLength),0.,.999999)*floor(2.*halfLength/4.72+.5);
 float i=floor(t);
 float k=mod(v.z<0.?i*17.+floor(i/40.)*9.:i*13.+floor(i/40.)*7.+19.,40.);
 vec2 mural=vec2((mod(k,5.)+.01+.98*(v.z<0.?fract(t):1.-fract(t)))/5.,
 1.-(floor(k/5.)+.99-.98*min(1.,v.y/2.37))/8.);
 vec3 art=texture2D(paint,mural).rgb;
 float damp=1.-smoothstep(.05,.88,h+grit*1.2);
 col=mix(art,vec3(.68,.61,.52),.07+grit*.4);
 col*=(.61+.13*light+grit)*(.58+.42*h/2.37)*(1.-.76*damp);
 }else{
 // Soft pools cast onto the curved soffit by the suspended fixtures.
 float glow=exp(-phase*phase*26.);
 float shadow=smoothstep(.43,.84,across);
 float falloff=smoothstep(2.35,4.6,h);
 col=vec3(.65,.709,.74)*(.39+grit+falloff*(.04+.35*glow));
 col*=.50+.50*shadow;
 col+=vec3(.18,.23,.29)*glow*exp(-1.82*(across-1.12)*(across-1.12));
 }
 float daylight=1.-smoothstep(.0,8.,toEnd);
 col*=.98+daylight*.54;
 // Preserve a dark mouth when looking into the bore from daylight.
 float exterior=smoothstep(halfLength-2.,halfLength+5.,abs((cameraPosition-modelMatrix[3].xyz).x*modelMatrix[0].x+(cameraPosition-modelMatrix[3].xyz).z*modelMatrix[0].z));
 
 col=mix(col,vec3(.14,.155,.16),smoothstep(36.,180.,distanceToEye)*.68);
 col*=(1.-.88*exterior*smoothstep(-1.,6.,toEnd))*(1.-.47*exterior);
 gl_FragColor=vec4(max(col,vec3(.001)),1.);
 #include <colorspace_fragment>
 }`,
  });
  c.scene.userData.tunnelFinishes = { vault: mat };
}
function equipment(c: Campus, length: number, pitch: number) {
  for (const side of [-1, 1]) {
    c.box(0, 4.4, 0.36 * side, length, 0.052, 0.08, "#3c4244");
    c.box(0, 4.36, 0.25 * side, length, 0.075, 0.077, side > 0 ? "#ad3a2b" : "#48555c");
    c.box(0, 0.07, 3.756 * side, length, 0.134, 0.5, "#827b70");
  }
  const count = Math.round(length / pitch);
  const emit = new T.InstancedMesh(
    new T.BoxGeometry(0.88, 0.06, 0.23),
    new T.MeshBasicMaterial({ color: "#fbfdff", fog: false }),
    count,
  );
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + (i + 0.5) * pitch;
    c.box(x, 4.31, 0, 1.11, 0.16, 0.33, "#525455");
    const point = c.project(x, 0);
    emit.setMatrixAt(
      i,
      new T.Matrix4().makeRotationY(c.axis).setPosition(point.x, tunnelFloor + 4.214, point.z),
    );
    c.box(x + 0.67, 4.415, 0, 0.042, 0.045, 1.6, "#505259");
    for (const side of [-1, 1]) {
      c.box(x + 0.67, 4.553, 0.6 * side, 0.033, 0.27, 0.033, "#48494f");
      for (let j = -2; j < 2; j++) {
        const u = x + ((j + 0.5) * pitch) / 4;
        c.box(u, 0.07, side * 3.48, pitch / 4, 0.138, 0.058, j % 2 ? "#c59839" : "#292929");
        c.box(u, 0.14, side * 3.75, 0.027, 0.008, 0.5, "#343638");
      }
      if (i % 2 === 0) {
        c.box(x, 0.144, 3.76 * side, 0.62, 0.018, 0.43, "#292c2b");
        for (let j = -3; j <= 3; j++)
          c.box(x + j * 0.08, 0.155, 3.76 * side, 0.024, 0.022, 0.42, "#727575");
      }
    }
  }
  c.scene.add(emit);
}
// A true open-backed arch: matching inner and outer sweeps keep the lining,
// portal reveals and stone surround coincident along their seams.
function* portalSkin(c: Campus, west: boolean) {
  const height = west ? 9.4 : 6.8,
    width = west ? 13.6 : 16;
  const canvas = document.createElement("canvas");
  canvas.width = c.high ? 1536 : 896;
  canvas.height = Math.round((canvas.width * height) / width);
  const p = canvas.getContext("2d")!;
  const scale = canvas.width / width;
  p.scale(scale, scale);
  p.translate(width / 2, height);
  const grad = p.createLinearGradient(0, -height, 0, 0);
  grad.addColorStop(0, west ? "#d4c5b5" : "#86975b");
  grad.addColorStop(0.58, west ? "#edddca" : "#899549");
  grad.addColorStop(1, west ? "#bcaa9a" : "#657341");
  p.fillStyle = grad;
  p.fillRect(-width / 2, -height, width, height);
  let seed = 1;
  const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  if (west) {
    for (let i = 0; i < 47; i++) {
      const x = (r() - 0.5) * width;
      const stain = p.createLinearGradient(x, -height, x, -height + r() * 9);
      stain.addColorStop(0, "rgba(75,52,27,0.17)");
      stain.addColorStop(1, "rgba(75,52,27,0)");
      p.fillStyle = stain;
      p.fillRect(x, -height, 0.025 + r() * 0.2, height);
    }
    for (let j = 0; j < 90; j++) {
      if (j % 12 === 0) yield;
      let x = width / 2 - r() * 2.8,
        y = -height + r() * 5.9;
      if (j < 16) {
        x = -width / 2;
        y = -height + r() * 5;
      }
      const sign = x < 0 ? 1 : -1;
      const tilt = r() * 0.65;
      for (let k = 0; k < 95; k++) {
        const X = x + sign * r() * 0.075,
          Y = y + 0.067 * (r() - tilt);
        if (Math.hypot(X / 4.7, (Y + spring) / 4.12) < 1.03) break;
        p.strokeStyle = "#503d33";
        p.lineWidth = 0.013;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(X, Y);
        p.stroke();
        x = X;
        y = Y;
        if (j % 4 !== 1) {
          for (let l = 0; l < 4; l++) {
            p.fillStyle = ["#385424", "#638031", "#294420", "#82a14c"][Math.floor(r() * 4)]!;
            p.beginPath();
            p.ellipse(
              x + r() * 0.2 - 0.1,
              y + r() * 0.25 - 0.12,
              0.027 + r() * 0.025,
              0.021,
              r() * 4,
              0,
              Math.PI * 2,
            );
            p.fill();
          }
        }
      }
    }
  } else {
    for (const dir of [-1, 1])
      for (let j = -8; j < 9; j++) {
        p.lineWidth = 0.16;
        p.strokeStyle = "#beaa86";
        p.beginPath();
        p.moveTo(-width / 2, j * 2.06);
        p.lineTo(width / 2, j * 2.06 + dir * width * 0.51);
        p.stroke();
      }
  }
  // Keep the seeded paint order and the canvas between frames. Both
  // portals together can need more than 120,000 individual marks.
  for (let i = 0; i < canvas.width * 42; i++) {
    if (i % 4096 === 0) yield;
    p.fillStyle = r() < 0.5 ? "#24180624" : "#ffffec27";
    p.fillRect(r() * width - width / 2, -r() * height, 0.011 + r() * 0.035, 0.011 + r() * 0.024);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  map.repeat.set(1 / width, 1 / height);
  map.offset.set(0.5, 0);
  const z = west ? 0.98 : 1.04;
  const finishes = c.scene.userData.tunnelFinishes;
  const end = west ? "west" : "east";
  finishes[end + "-portal"] = new T.MeshLambertMaterial({ map, emissive: 0x17140e });
  finishes[end + "-trim"] = new T.MeshLambertMaterial({ color: west ? "#ac5d42" : "#f0eada" });
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.87;
    c.sign(
      "芙蓉隧道"[j]!,
      x,
      west ? 5.53 - 0.095 * x * x : 4.92 - 0.075 * x * x,
      z + 0.142,
      0.66,
      west ? 0.64 : 0.39,
      "transparent",
      "#dfbe72",
    );
  }
  for (const s of [-1, 1]) {
    c.solid(s * 5.28, 0, 2.43, 2.83, 5.6);
    c.solid(s * 9.46, -0.5, 6.66, 2.76);
    for (let j = 0; j < 9; j++) {
      const dx = s * (7 + 0.79 * j);
      c.add(canopy, dx, 1.1, -0.4, 3.78, 2.64, 1, "#405925", j * 2);
      c.add(flowers, dx, 0.78, 0.36, 2.13, 1.08, 1, "#b48d47", j * 1.75);
    }
    // Scrub on either side hides the cut between the road and the hillside.
    c.box(8.3 * s, 1.37, 0.03, 4.42, 2.92, 1.68, "#806c57");
    for (let j = 0; j < 14; j++) {
      const dx = s * (6.13 + r() * 4.3),
        dy = 0.77 + r() * 4.64;
      c.add(
        canopy,
        dx,
        dy,
        1 + r() * 0.37,
        2.4 + r() * 2.3,
        1.8 + r() * 3.0,
        1,
        j % 2 ? "#4b6a30" : "#738446",
        j * 2.4,
      );
    }
    c.box(s * 4.29, 1.14, z + 0.18, 0.61, 1.0, 0.09, "#dee2dd");
    c.sign("禁行", s * 4.29, 1.29, z + 0.232, 0.57, 0.45, "#f9f7ee", "#bd2d22");
    c.sign("机动车", s * 4.29, 0.95, z + 0.232, 0.56, 0.2, "#174187", "#ffffff");
    c.box(s * 4.12, 0.055, 4.4, 0.22, 0.14, 7.1, "#c6bcac");
  }
  c.box(0, -0.04, 4.71, 8, 0.118, 9.43, "#a6957d");
  c.box(0, 0.022, 4.72, 0.092, 0.013, 9.3, "#dfaa43");
  if (west) {
    for (let j = 0; j < 6; j++) c.box(0, 0.029, 1.39 + j * 0.54, 7.96, 0.016, 0.22, "#df9d4c");
    c.box(0, height, -0.16, width + 0.09, 0.16, 2.47, "#cfbea8");
    for (let i = 0; i < 31; i++) {
      const x = Math.sin(i * 2.011) * 3.88;
      const y = spring + Math.sqrt(1 - (x / 4.36) ** 2) * 4.2 - r() * 0.37;
      if (Math.abs(x) < 1.55) continue;
      c.add(canopy, x, y, z + 0.19, 0.37 + r() * 0.38, 0.21 + r() * 0.4, 1, "#344e23", i * 2.43);
    }
  } else {
    // Narrow red walkway, low iron fence and the gatehouse behind the shoulder.
    c.box(5.05, 0.037, 6, 1.65, 0.13, 10, "#ad6f60");
    c.box(5.92, 0.24, 6, 0.32, 0.48, 10, "#aea497");
    c.solid(5.92, 6, 0.34, 10, 2.1);
    for (let j = 0; j < 11; j++) {
      const x = 6.3 + r() * 1.48;
      c.add(canopy, x, 2.75 + r(), 2 + j, 3.12, 3.95, 1, "#45642b", j * 2.38);
    }
    // Keep the playable carriage free while framing the view out to Haiyun.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = side * (2.92 + i * 0.63);
        c.box(x, 0.74, 7.35, 0.13, 1.48, 0.19, "#7f898b");
        c.box(x, 1.45, 7.35, 0.18, 0.1, 0.21, "#373e45");
      }
      c.add(post, side * 4.3, 1.69, 7.3, 0.078, 3.38, 0.078, "#535966");
      c.box(side * 2.17, 3.36, 7.3, 4.41, 0.12, 1.47, "#88423b");
    }
    for (let j = 0; j <= 38; j++) c.box(5.92, 1.25, 1 + j * 0.26, 0.031, 1.56, 0.031, "#252b28");
    for (const y of [0.67, 1.85]) c.box(5.92, y, 6, 0.05, 0.055, 10, "#2c3430");
    c.box(-6.47, 1.27, 3.3, 3.46, 2.52, 3.27, "#8e563d");
    c.box(-6.47, 1.49, 4.95, 2.55, 1.42, 0.09, "#e3ded4");
    for (const x of [-7.07, -5.87]) c.box(x, 1.49, 5.02, 1.1, 1.25, 0.07, "#45616c");
    c.add(roof, -6.47, 3.06, 3.3, 2.01, 1.1, 1.95, "#924236");
    c.solid(-6.47, 3.3, 3.46, 3.27);
    c.box(0, height, -0.19, width, 0.23, 2.4, "#5c7742");
    for (let j = 0; j < 19; j++)
      c.add(canopy, -7.7 + j * 0.87, height + 0.34, 0, 2.18, 1.07, 1, "#3b632a", 0.6 * j);
  }
  c.add(post, 4.93, 3.33, 2.9, 0.061, 6.66, 0.061, "#d5d6cd");
  c.box(4.08, 6.35, 2.9, 2.1, 0.064, 0.07, "#c2c4bb", 0, -0.24);
  c.box(3.1, 6.6, 2.9, 0.49, 0.12, 0.27, "#c6cfcf", 0, -0.22);
}
function portal(c: Campus, x: number, z: number, a: number, name: string) {
  c.place(x, z, a);
  for (const s of [-1, 1]) {
    c.support(s * 5.28, 2.69, 0, 2.43, 5.7, 2.83, "#aba091");
    c.support(s * 5.26, 0.52, 0.12, 2.76, 1.04, 3.02, "#786e64");
    c.support(s * 4.16, 1.63, 0.13, 0.27, 3.26, 3, "#ebdeca");
    c.solid(s * 5.28, 0, 2.43, 2.83, 5.6);
  }
  for (let j = -9; j <= 9; j++) {
    const angle = (j * Math.PI) / 24;
    c.box(
      Math.sin(angle) * 4.32,
      2.66 + Math.cos(angle) * 2.21,
      0,
      0.65,
      0.57,
      2.76,
      "#e6dbc7",
      0,
      -angle * 0.5,
    );
  }
  c.box(0, 5.77, 0, 13.11, 1.59, 3.16, "#b9ac9e");
  c.box(0, 6.66, 0, 13.54, 0.24, 3.41, "#d9d2c4");
  c.sign(name, 0, 5.78, 1.603, 5.4, 1.07, "#d6c9b4", "#942c1e");
  c.place();
}
function* furong(c: Campus) {
  const start = -198.4,
    end = 805.4;
  const length = (end - start) / Math.cos(tunnelYaw);
  const middle = (start + end) / 2;
  c.base = tunnelFloor;
  c.place(middle, tunnelZ(middle), tunnelYaw);
  const pitch = length / 186;
  shell(c, length, pitch);
  yield;
  equipment(c, length, pitch);
  c.place(start, tunnelZ(start), tunnelYaw - Math.PI / 2);
  yield* portalSkin(c, true);
  c.place(end, tunnelZ(end), tunnelYaw + Math.PI / 2);
  yield* portalSkin(c, false);
  c.place();
  c.base = undefined;
}
export function* passages(c: Campus) {
  yield* furong(c);
  portalBuilding(c);
  c.lot = c.scene.userData.recordLot ? "凌云隧道" : "";
  const path = road(152575078);
  segments(path, (x, z, length, a) => {
    c.place(x, z, a);
    const pieces = Math.ceil(length / 4);
    for (let j = 0; j < pieces; j++) {
      const offset = ((j + 0.5) * length) / pieces - length / 2;
      for (const s of [-1, 1]) {
        c.box(offset, 1.97, 4.43 * s, length / pieces + 0.71, 4.59, 0.61, "#998f7f");
        c.solid(offset, 4.43 * s, length / pieces + 0.3, 0.58, 4.45);
        c.box(
          offset,
          4.36,
          3.69 * s,
          length / pieces + 0.81,
          0.34,
          2.15,
          "#afa794",
          0,
          0,
          s * 0.64,
        );
      }
      c.box(offset, 5, 0, length / pieces + 0.76, 0.46, 6.46, "#aaa093");
      if (j % 3 === 0) c.box(offset, 4.71, 0, 2.14, 0.15, 0.33, "#fff7ca");
    }
    c.place();
  });
  for (const i of [0, path.length - 1]) {
    const [x, z] = path[i]!,
      [x2, z2] = path[i === 0 ? 1 : i - 1]!;
    c.base = terrainHeight(x, z);
    portal(c, x, z, Math.atan2(x - x2, z - z2), "凌 云 隧 道");
    c.base = undefined;
  }
}

// The newer OSM footprint 560033609 straddles the west portal. Its slab
// sits above the bore, leaving the pedestrian passage unobstructed below.
export function portalBuilding(c: Campus) {
  c.lot = "芙蓉隧道西口上盖 · 560033609";
  c.base = tunnelFloor + 6.55;
  c.place(-189.15, -121.95, 0.195);
  c.box(0, 3.62, 0, 14.92, 7.24, 13.25, "#e5decb");
  c.box(0, 7.33, 0, 15.34, 0.28, 13.71, "#e1daca");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const y = 1.92 + 3.38 * i;
      for (let j = -2; j <= 2; j++) {
        c.box(-7.48 * side, y, j * 2.49, 1.93, 1.62, 0.16, "#52636c", Math.PI * 0.5);
        c.box(j * 2.79, y, side * 6.69, 2.13, 1.62, 0.16, "#52636c");
      }
      c.box(-7.51 * side, y - 1.02, 0, 0.35, 0.16, 13.41, "#f1ecda");
      c.box(0, y - 1.02, side * 6.72, 14.89, 0.16, 0.36, "#f1ecda");
    }
    c.box(0, 7.72, side * 6.53, 14.93, 0.62, 0.22, "#f4f0df");
    c.box(side * 7.39, 7.72, 0, 0.23, 0.62, 13.34, "#f4f0df");
  }
  c.lot = "";
  if (!c.scene.userData.recordLot) {
    // The northern return projects over the exposed cut. Carry that
    // edge to the hillside, with the nearest corner outside the bore.
    // A high soffit meets the vault above the cycleway.
    c.box(0, -3.35, -3.875, 14.92, 6.74, 5.5, "#a4937f");
    c.box(0, -0.615, 2.75, 14.92, 1.27, 7.75, "#b2a28d");
    c.solid(0, -3.875, 14.92, 5.5, 13.79);
  }
  c.place();
  c.base = undefined;
}
