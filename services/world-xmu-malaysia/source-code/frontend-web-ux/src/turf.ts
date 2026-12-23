import * as T from "three";
import { elevation, lawnPatches } from "./plots";
import { common, type Light } from "./light";
import { pitchLayout } from "./sports-layout";
import { pitchPaint } from "./sports-paint";
import type { makeGround } from "./ground";
import { lawnField, walkSurface } from "./walk-ground";
export { walkSurface };

// A dense local cut and a second, coarser band use independent world cells.
// The same live paving mask used under the camera excludes walks and drains.
// Resolve the thin strip of grass between flagstones analytically because
// the moving tile alone cannot resolve it on a phone. Only blades inside
// the pitch take on the cooler tone of the cut grass during the day.
export function turf(light: Light, land: ReturnType<typeof makeGround>, small: boolean) {
  const { detail, center } = land.prepareWalk(walkSurface);
  const base = land.mesh.geometry;
  const sample = elevation(base.getAttribute("position").array, base.index!.array);
  const material = new T.ShaderMaterial({
    uniforms: {
      ...light.uniforms,
      uClose: { value: detail },
      uTileCenter: { value: center },
      uContact: land.mesh.material.uniforms.uContact!,
    },
    side: T.DoubleSide,
    vertexShader:
      lawnField +
      pitchLayout +
      pitchPaint +
      `
   uniform vec2 uTileCenter;
   uniform sampler2D uClose,uGrass,uContact;
   uniform float uTime,uNight;
   attribute vec4 root;
   attribute float reach;
   varying vec3 p,col;
   void main(){

    vec3 diff=cameraPosition-root.xyz;
    float d=sqrt(dot(diff.xz,diff.xz)+.18*diff.y*diff.y);
    float fade=1.-smoothstep(reach*.53,reach,d);
    fade*=1.-smoothstep(3.,7.,abs(diff.y));
    gl_Position=vec4(2.,2.,2.,1.);
    if(fade<=0.)return;
    vec3 path=textureLod(uClose,.5+(root.xz-uTileCenter)*vec2(1.,-1.)/84.,0.).rgb;
    float grow=smoothstep(.052,.138,path.g-max(path.r,path.b));
    float edge=flagEdge(root.xz);
    if(edge<.15&&root.z>53.6)grow=smoothstep(.009,.041,edge);
    if(grow<.01 || root.y< -1.09&&root.z<0.) return;
    vec2 chart=vec2(1865.,1789.)+vec2(3.108584*root.x-2.51728*root.z,1.45336*root.x+1.79476*root.z);
    float contact=textureLod(uContact,vec2(chart.x/4864.,1.-chart.y/3072.),0.).r;
    float phi=root.w*6.2831853;
    mat2 turn=mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
    float t=position.y;
    vec3 pigment=textureLod(uGrass,root.xz*.274,1.6).rgb;
    float dryness=textureLod(uGrass,mat2(.060,-.047,.047,.060)*root.xz,2.3).g-.534;
    float vigor=clamp(.43+pigment.g*.89+2.75*dryness+.29*sin(phi*5.),.43,1.4)*grow;
    vec2 point=pitchFrame(root.xz);
    bool pitch=root.x>207.&&length(trackTurn(trackFrame(point)))<pitchRadius;
    float size=vigor*fade*(pitch?.53:1.);
    float breeze=.006*sin(dot(root.xz,vec2(.89,.45))-uTime*1.91+root.w)*t*t;
    p=root.xyz;
    p.xz+=size*(turn*position.xz+vec2(breeze,.4*breeze));
    p.y+=size*t*(.078-.029*t)-.009;
    vec3 colour=mix(pigment,vec3(.422,.535,.173),.37);
    colour=sunBleach(colour,root.xz,2.24*dryness+.09*cos(phi*2.));
    if(pitch){
      colour*=mix(vec3(.839,.857,1.39),vec3(1.),uNight);
      colour=mix(colour,fieldChalk,football(point,vec2(.026)));
    }
    col=(.39+.61*contact)*colour*(.731+.365*t)*(.966+.134*cos(phi*4.));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }
   `,
    fragmentShader:
      common +
      `
   uniform float uPost;
   varying vec3 p,col;
   void main(){
    vec3 n=vec3(0.,1.,0.);
    gl_FragColor=vec4(finishLight(col,p,n,.94,planeShadow(p,n),.007,0.),1.-uPost);
   }`,
  });
  const frustum = new T.Frustum(),
    projection = new T.Matrix4();
  function band(columns: number, spacing: number, reach: number, width: number) {
    const xs: number[] = [],
      faces: number[] = [];
    for (let j = 0; j < 4; j++) {
      const angle = 2.4 * j,
        x = Math.cos(angle),
        z = Math.sin(angle);
      const start = xs.length / 3;
      for (let k = 0; k <= 2; k++) {
        const t = k / 2;
        const r = 0.012 + (0.022 + 0.0087 * j) * t * t;
        const w = width * (1 - 0.969 * t);
        for (const s of [-1, 1]) xs.push(x * r + s * w * z, t * (1 - 0.078 * j), z * r - s * w * x);
        const i = start + k * 2;
        if (k) faces.push(i - 2, i - 1, i, i, i - 1, i + 1);
      }
    }
    const attr = new T.InstancedBufferAttribute(new Float32Array(columns * columns * 4), 4);
    attr.setUsage(T.DynamicDrawUsage);
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(xs, 3));
    geo.setAttribute(
      "reach",
      new T.Float32BufferAttribute(new Array(xs.length / 3).fill(reach), 1),
    );
    geo.setIndex(faces);
    geo.setAttribute("root", attr);
    geo.instanceCount = columns * columns;
    const mesh = new T.Mesh(geo, material);
    mesh.name = "Mown grass/" + reach;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    const select = lawnPatches(columns, spacing, reach, sample);
    function update(eye: T.Vector3) {
      const count = select(eye, frustum, attr.array as Float32Array);
      if (count === undefined) return;
      mesh.visible = count > 0;
      geo.instanceCount = count;
      if (!count) return;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * 4);
      attr.needsUpdate = true;
    }
    return { mesh, update };
  }
  const bands = small
    ? [band(64, 0.109, 2.74, 0.009), band(60, 0.205, 5, 0.012)]
    : [band(108, 0.064, 2.82, 0.0065), band(100, 0.162, 6.8, 0.009)];
  const group = new T.Group();
  group.name = "Short turf";
  for (const item of bands) group.add(item.mesh);
  function update(camera: T.PerspectiveCamera) {
    const eye = camera.position;
    group.visible = eye.y - sample(eye.x, eye.z) < (small ? 6 : 9.2);
    if (!group.visible) return;
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const item of bands) item.update(eye);
  }
  return { group, update };
}
