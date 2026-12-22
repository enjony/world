import * as T from "three";

// Reuse the current depth buffer on the canvas or desktop target to shade
// nearby receivers without changing any of the campus material programs.
const vertex = `
uniform mat4 viewToRoad;
varying vec3 q;
varying vec3 tint;
void main(){
  #include <begin_vertex>
  #include <project_vertex>
  q=(viewToRoad*mvPosition).xyz;
  tint=vec3(1.);
  #ifdef USE_INSTANCING_COLOR
    tint=.24+.76*sqrt(clamp(instanceColor,vec3(0.),vec3(1.)));
  #endif
}`;

const fragment = `
uniform sampler2D pattern;
uniform highp sampler2D blocker;
uniform mat4 projection;
uniform float intensity;
uniform float halfSpacing;
uniform float reach;
uniform bool hdr;
uniform bool desktop;
varying vec3 q;
varying vec3 tint;
// Explicit comparison keeps the same penumbra on WebGL implementations
// where hardware shadow filtering returns black even for open road.
float visibleAt(vec3 st,vec2 offset){
  float depth=texture2D(blocker,st.xy+offset).r;
  return smoothstep(-.00023,.00023,depth-st.z);
}
float lens(vec2 p){
  return texture2D(pattern,p*.5+.5).r*(1.-smoothstep(.42,1.,dot(p,p)));
}
void main(){
  vec3 n=normalize(cross(dFdx(q),dFdy(q)));
  if(q.z>=-.19 || q.z< -reach)discard;
  vec4 clip=projection*vec4(q,1.);
  vec2 xy=clip.xy/clip.w;
  if(max(abs(xy.x),abs(xy.y))>=1.)discard;
  float mask;
  if(halfSpacing>0.){
    // Preserve each lamp's horizontal origin near the hood. Down the
    // street the projections converge, sharing the same shadow samples.
    float scale=projection[1][1]/clip.w;
    vec2 centre=vec2(q.x*scale,xy.y),halfWidth=vec2(halfSpacing*scale,0.);
    mask=.5*(lens(centre+halfWidth)+lens(centre-halfWidth))*(1.-smoothstep(.76,1.,abs(xy.x)));
  }else mask=lens(xy);
  float d=length(q);
  float facing=max(0.,dot(n,-q/d));
  if(facing<=0. || mask<.002)discard;
  vec4 cmp=projection*vec4(q+n*.024,1.);
  vec3 st=cmp.xyz/cmp.w*.5+vec3(.5,.5,.49975);
  vec2 tap=vec2(.006,.002);
  float shadow=.25*(visibleAt(st,tap)+visibleAt(st,-tap)+
                     visibleAt(st,vec2(-tap.y,tap.x))+visibleAt(st,vec2(tap.y,-tap.x)));
  float watt=mask*intensity*facing*(1.-smoothstep(.64,1.,d/reach))/pow(max(1.25,d),1.25);
  vec3 colour=vec3(1.,.87,.66)*(.72*watt/(1.+watt*1.6));
  vec3 light=tint*colour*mix(.31,1.,shadow);
  // Match the linear HDR target's light to the existing surface texture.
  // A small diffuse term keeps very dark surfaces visible in the beam.
  if(hdr)gl_FragColor=vec4(1.+light*7.,.05*light.r);
  else gl_FragColor=vec4(desktop ? light*(.18+light*.54) : light,1.);
}`;

export async function roadPass(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  eye: T.PerspectiveCamera,
  pattern: T.DataTexture,
) {
  const depth = new T.DepthTexture(256, 256, T.UnsignedIntType);
  depth.magFilter = depth.minFilter = T.NearestFilter;
  const target = new T.WebGLRenderTarget(256, 256, { depthTexture: depth });
  // Back faces stop the beam behind a person without making a shallow
  // road surface cast a row of dark stripes onto itself.
  const map = new T.MeshDepthMaterial({ colorWrite: false, side: T.BackSide });
  const viewToRoad = new T.Matrix4();
  const cone = new T.Frustum();
  const power = { value: 0 },
    offset = { value: 0 };
  const desktop = renderer.domElement.dataset.quality === "high";
  const hdr = desktop && renderer.extensions.has("EXT_color_buffer_float");
  const glow = new T.ShaderMaterial({
    uniforms: {
      viewToRoad: { value: viewToRoad },
      projection: { value: eye.projectionMatrix },
      blocker: { value: depth },
      pattern: { value: pattern },
      intensity: power,
      halfSpacing: offset,
      reach: { value: eye.far },
      hdr: { value: hdr },
      desktop: { value: desktop },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: hdr ? T.SrcAlphaFactor : T.OneMinusDstColorFactor,
    blendDst: hdr ? T.SrcColorFactor : T.OneFactor,
    // Reflectivity is stored in the desktop target’s alpha.
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  });
  const layer = new T.Scene();
  layer.matrixWorldAutoUpdate = false;
  const geometry = new T.BufferGeometry();
  const guide = new T.InstancedMesh(geometry, glow, 1);
  const crowd = new T.InstancedMesh(geometry, glow, 1);
  crowd.setColorAt(0, new T.Color());
  layer.add(guide, crowd, new T.Mesh(geometry, glow));
  function dispose() {
    target.dispose();
    map.dispose();
    pattern.dispose();
    glow.dispose();
  }
  try {
    await renderer.compileAsync(layer, camera);
  } catch (error) {
    dispose();
    throw error;
  } finally {
    layer.clear();
    guide.dispose();
    crowd.dispose();
    geometry.dispose();
  }
  function paint(intensity: number, halfSpacing: number) {
    offset.value = halfSpacing;
    eye.updateMatrixWorld();
    cone.setFromProjectionMatrix(
      viewToRoad.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
    );
    viewToRoad.multiplyMatrices(eye.matrixWorldInverse, camera.matrixWorld);
    power.value = intensity;
    const autoClear = renderer.autoClear;
    const screen = renderer.getRenderTarget();
    try {
      scene.traverseVisible((node) => {
        if (
          !(node instanceof T.Mesh) ||
          node instanceof T.SkinnedMesh ||
          node.children.length ||
          !node.layers.test(camera.layers) ||
          node.onBeforeRender !== T.Object3D.prototype.onBeforeRender
        )
          return;
        const mat = node.material;
        if (
          !mat.visible ||
          !mat.depthWrite ||
          mat.transparent ||
          mat.alphaTest > 0 ||
          !mat.allowOverride
        )
          return;
        if (node.frustumCulled && !cone.intersectsObject(node)) return;
        // Borrow current world matrices. Never change scene ownership.
        layer.children.push(node);
      });
      renderer.setRenderTarget(target);
      renderer.autoClear = true;
      layer.overrideMaterial = map;
      renderer.render(layer, eye);
      renderer.setRenderTarget(screen);
      renderer.autoClear = false;
      layer.overrideMaterial = glow;
      renderer.render(layer, camera);
    } finally {
      renderer.autoClear = autoClear;
      if (renderer.getRenderTarget() !== screen) renderer.setRenderTarget(screen);
      layer.children.length = 0;
    }
  }
  return { paint, dispose };
}
