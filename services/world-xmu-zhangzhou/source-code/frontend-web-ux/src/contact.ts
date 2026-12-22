export { reflectionPass } from "./reflections";
import * as T from "three";

// Estimate the sky hidden by adjoining surfaces. Reconstruct normals from
// the closer depth neighbour on each axis so silhouettes don't cast broad
// shadows onto the sky. A fixed sample pattern avoids temporal grain.
const fragmentShader = `
uniform sampler2D colour;
uniform highp sampler2D depthMap;
uniform mat4 unproject;
uniform bool isolation;
vec3 positionAt(ivec2 p,ivec2 size){
 p=clamp(p,ivec2(0),size-1);
 vec2 xy=(vec2(p)+.5)*2./vec2(size)-1.;
 float z=texelFetch(depthMap,p,0).r;
 vec4 v=unproject*vec4(xy,z*2.-1.,1.);
 return v.xyz/v.w;
}
vec3 tangentAt(ivec2 p,ivec2 axis,ivec2 size,vec3 v){
 vec3 a=positionAt(p+axis,size)-v;
 vec3 b=v-positionAt(p-axis,size);
 return abs(a.z)<abs(b.z)?a:b;
}
float obscurance(ivec2 p,ivec2 size){
 vec3 v=positionAt(p,size);
 float distance=-v.z;
 if(distance>164.)return 0.;
 vec3 dx=tangentAt(p,ivec2(1,0),size,v);
 vec3 dy=tangentAt(p,ivec2(0,1),size,v);
 vec3 normal=cross(dx,dy);
 normal*=inversesqrt(max(1.e-24,dot(normal,normal)));
 float metres=2.*distance*unproject[1][1]/float(size.y);
 float radius=clamp(.89/metres,3.5,48.);
 float range=.72+.011*distance;
 float bias=.002+metres*.12;
 float sum=0.;
 vec2 axis=vec2(.92847669,.37139067);
 const mat2 rotate=mat2(.70710678,.70710678,-.70710678,.70710678);
 for(int i=0;i<8;i++){
  float horizon=0.;
  for(int j=0;j<3;j++){
   float stepRadius=j==0?max(2.,radius*.115):j==1?max(3.,radius*.383):radius;
   ivec2 offset=ivec2(round(axis*stepRadius));
   vec3 delta=positionAt(p+offset,size)-v;
   float d2=dot(delta,delta);
   float h=(dot(normal,delta)-bias)*inversesqrt(max(1.e-8,d2));
   float weight=1.-smoothstep(.02,1.,d2/(range*range));
   horizon=max(horizon,(h-.059)*weight);
  }
  sum+=horizon;
  axis=rotate*axis;
 }
 return min(.69,sum*.205)*(1.-smoothstep(82.,164.,distance));
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 float ao=obscurance(p,textureSize(depthMap,0));
 vec3 c=texelFetch(colour,p,0).rgb;
 // Avoid dimming the direct light on sunlit stone as strongly as the
 // indirect light inside a portico. Keep the linear input and output.
 float light=dot(c,vec3(.2126,.7152,.0722));
 float factor=mix(.96,.55,smoothstep(.08,.78,light));
 gl_FragColor=vec4(isolation?vec3(1.-ao):c*(1.-ao*factor),1.);
 #include <colorspace_fragment>
}
`;

export function contactPass(renderer: T.WebGLRenderer) {
  const size = new T.Vector2();
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(4, renderer.capabilities.maxSamples),
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  const uniforms = {
    colour: { value: target.texture },
    depthMap: { value: target.depthTexture },
    unproject: { value: new T.Matrix4() },
    isolation: { value: false },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    fragmentShader,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  const quad = new T.Mesh(geometry, material);
  quad.frustumCulled = false;
  const display = new T.Scene();
  display.add(quad);
  return (scene: T.Scene, camera: T.PerspectiveCamera, isolated: boolean) => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    uniforms.unproject.value.copy(camera.projectionMatrixInverse);
    uniforms.isolation.value = isolated;
    renderer.render(display, camera);
  };
}
