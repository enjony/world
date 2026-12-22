import { sceneDraw } from "./draw-scene";
import * as T from "three";

// Reconstruct view-space geometry from the same depth buffer that produced
// the image. Material reflectivity is carried in the opaque target's alpha.
const shader = `
uniform sampler2D frame;
uniform float aerial;
uniform sampler2D depthMap;
uniform mat4 invProjection;
uniform mat4 project;
uniform vec2 pixel;
varying vec2 tex;
vec3 pointAt(vec2 uv){
  vec4 pt=invProjection*vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.);
  return pt.xyz/pt.w;
}
vec3 tangentAt(vec3 p,vec2 offset){
  vec3 r=pointAt(tex+offset)-p, l=p-pointAt(tex-offset);
  return abs(r.z)<abs(l.z)?r:l;
}
float ambient(vec3 p,vec3 n){
  float radius=mix(clamp(-p.z*.055,.29,3.),clamp(-p.z*.018,3.8,25.),aerial);
  float atten=0.;
  float start=6.283*fract(dot(mod(gl_FragCoord.xy,4.),vec2(.25,.0625)));
  vec2 unit=vec2(cos(start),sin(start));
  vec2 span=vec2(project[0].x,project[1].y)*radius/(-2.*p.z);
  for(int i=0;i<12;i++){
    float t=(float(i)+.62)/12.;
    vec3 v=pointAt(tex+span*unit*t)-p;
    float dist=max(.0001,length(v));
    float factor=max(0.,dot(v,n)/dist-.084);
    atten+=factor*(1.-smoothstep(.1,1.,dist/radius));
    unit=mat2(-.73737,.67549,-.67549,-.73737)*unit;
  }
  return clamp(1.-atten*.245,.43,1.);
}
vec3 reflection(vec3 p, vec3 normal, vec3 base, float gloss){
  vec3 dir=reflect(normalize(p),normal);
  vec3 q=p+normal*max(.032,-p.z*.001);
  float stepSize=clamp(-p.z*.012,.052,1.15);
  for(int i=0;i<25;i++){
    q+=dir*stepSize;
    if(q.z>=-.17)break;
    vec4 ndc=project*vec4(q,1.);
    vec2 uv=.5+.5*ndc.xy/ndc.w;
    vec2 edge=min(uv,1.-uv);
    if(min(edge.x,edge.y)<0.)break;
    float dz=pointAt(uv).z-q.z;
    if(dz>0. && dz<stepSize*1.38 && i>1){
      float fresnel=pow(1.-abs(dot(normalize(p),normal)),3.);
      float mask=smoothstep(.013,.15,min(edge.x,edge.y));
      return mix(base,texture2D(frame,uv).rgb,gloss*mask*(.42+.57*fresnel));
    }
    stepSize*=1.17;
  }
  return base;
}
void main(){
  vec4 raw=texture2D(frame,tex);
  vec3 color=raw.rgb;
  vec3 p=pointAt(tex);
  if(p.z> -380. || aerial>.05){
    vec3 n=normalize(cross(tangentAt(p,vec2(pixel.x,0.)),tangentAt(p,vec2(0.,pixel.y))));
    if(raw.a<.91 && aerial<.05)color=reflection(p,n,color,1.-raw.a);
    color*=mix(ambient(p,n),1.,smoothstep(100.,380.,-p.z)*(1.-aerial));
    if(aerial>.05){
      vec3 avg=(texture2D(frame,tex+vec2(pixel.x,0.)).rgb+
        texture2D(frame,tex-vec2(pixel.x,0.)).rgb+
        texture2D(frame,tex+vec2(0.,pixel.y)).rgb+
        texture2D(frame,tex-vec2(0.,pixel.y)).rgb)*.25;
      color+=clamp(raw.rgb-avg,-color*.39,vec3(.13))*.41*aerial;
      color*=mix(vec3(1.),vec3(.935,.985,1.035),aerial);
    }
  }
  // Subtle lens falloff, luminance contrast and a soft shoulder in bright clouds.
  color*=1.065-.21*dot(tex-.5,tex-.5);
  color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,.92);
  color=pow(max(color,vec3(0.)),vec3(1.065));
  color=min(color,vec3(.76))+.24*(1.-exp(-max(color-.76,vec3(0.))/.24));
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}
`;

export function screenPass(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float") ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: 2,
  });
  const pixel = new T.Vector2();
  const aerial = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: {
      aerial,
      pixel: { value: pixel },
      frame: { value: target.texture },
      depthMap: { value: target.depthTexture },
      project: { value: camera.projectionMatrix },
      invProjection: { value: camera.projectionMatrixInverse },
    },
    vertexShader: "varying vec2 tex; void main(){ tex=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: shader,
    depthWrite: false,
    depthTest: false,
  });
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  screen.add(quad);
  const draw = sceneDraw(renderer, camera);
  function compose(scene: T.Scene) {
    const { width, height } = renderer.domElement;
    aerial.value = T.MathUtils.smoothstep(camera.near, 9, 18);
    target.setSize(width, height);
    pixel.set(1 / width, 1 / height);
    renderer.setRenderTarget(target);
    draw(scene);
    renderer.setRenderTarget(null);
    renderer.render(screen, ortho);
  }
  return { compose, target };
}
