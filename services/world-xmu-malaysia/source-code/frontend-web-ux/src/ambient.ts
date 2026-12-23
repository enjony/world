import * as T from "three";

// Obscurance in metres for recessed storefronts, window reveals, stair
// landings, buttresses and tree roots. The separate colour/depth pass is
// limited to ground views on desktop. Miniature and mobile retain baked contact.
export function ambientPass(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const size = new T.Vector2();
  const buffer = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    depthBuffer: true,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const uniforms = {
    rgb: { value: buffer.texture },
    depth: { value: buffer.depthTexture },
    pixel: { value: new T.Vector2() },
    slopes: { value: new T.Vector2() },
    near: { value: camera.near },
    far: { value: camera.far },
    night: { value: 0 },
    only: { value: 0 },
  };
  const stage = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
   varying vec2 tc;
   void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   uniform sampler2D rgb,depth;
   uniform vec2 pixel,slopes;
   uniform float near,far,night,only;
   varying vec2 tc;
   vec3 eyeAt(vec2 uv){
    float z=texture2D(depth,uv).x;
    float linear=near*far/(far-z*(far-near));
    return vec3((uv-.5)*slopes,-1.)*linear;
   }
   vec3 tangent(vec3 p,vec2 shift){
    vec3 a=p-eyeAt(tc-shift),b=eyeAt(tc+shift)-p;
    return abs(a.z)<abs(b.z)?a:b;
   }
   float obscurance(vec3 p){
    if(p.z< -277.)return 0.;
    vec3 n=normalize(cross(tangent(p,vec2(pixel.x,0.)),tangent(p,vec2(0.,pixel.y))));
    float footprint=-p.z*pixel.y*slopes.y;
    float radius=clamp(2.65/footprint,3.,46.);
    float sum=0.;
    // Interleaved diameters keep both halves of each step balanced.
    vec2 dir=vec2(.7071,.7071);
    for(int i=0;i<9;i++){
     float r=(float(i)+1.)/9.;
     vec2 off=round(dir*(1.+r*r*radius))*pixel;
     for(int sign=-1;sign<=1;sign+=2){
      vec3 d=eyeAt(tc+off*float(sign))-p;
      float d2=dot(d,d);
      float cosAngle=max(0.,(dot(n,d)-.004-footprint*.11)*inversesqrt(.00001+d2)-.045);
      sum+=cosAngle/(1.+.34*d2);
     }
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return min(.6,sum*.137)*(1.-smoothstep(140.,277.,-p.z));
   }
   void main(){
    // Narrow, intersecting grass blades have no locally planar depth
    // tangent. Grass and the cut letters on A3's fascia carry their
    // contact in colour, with alpha reserved for this pass's weight.
    vec4 texel=texture2D(rgb,tc);
    vec3 c=texel.rgb;
    vec3 p=eyeAt(tc);
    float ao=obscurance(p)*smoothstep(.73,.997,texel.a);
    if(only>.5){gl_FragColor=vec4(vec3(1.-ao),1.);return;}
    c*=1.-ao*vec3(.94,.89,.86);
    // A narrow, energy-limited halo around the brightest warm light sources.
    if(night>.01){
     vec3 glow=vec3(0.);
     for(int i=0;i<8;i++){
      float a=float(i)*2.39996;
      vec3 b=texture2D(rgb,tc+pixel*(1.5+float(i)*.85)*vec2(sin(a),cos(a))).rgb;
      glow+=max(b-.57,vec3(0.))*smoothstep(.82,1.,b.r);
     }
     // Isolated pools of light on the wood have a longer, softer halo.
     vec3 veil=vec3(0.);
     for(int i=0;i<8;i++){
      float a=float(i)*2.39996;
      vec3 b=texture2D(rgb,tc+pixel*(7.+float(i)*1.7)*vec2(sin(a),cos(a))).rgb;
      veil+=max(b-.43,vec3(0.))*smoothstep(.81,1.,b.r);
     }
     // Keep a pool of small lamps from saturating an entire pale wall.
     // Limit just the added light to the available channel headroom.
     vec3 room=max(vec3(.0001),1.-c);
     vec3 bloom=night*(glow*.23+veil*.064);
     c+=room*(1.-exp(-bloom/room));
    }
    gl_FragColor=vec4(c,1.);
   }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  stage.add(quad);
  function render(scene: T.Scene, dusk: number, diagnostic: boolean) {
    renderer.getDrawingBufferSize(size);
    if (size.x !== buffer.width || size.y !== buffer.height) {
      buffer.setSize(size.x, size.y);
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    }
    const slope = 2 * Math.tan((camera.fov * Math.PI) / 360);
    uniforms.slopes.value.set(slope * camera.aspect, slope);
    uniforms.night.value = dusk;
    uniforms.only.value = diagnostic ? 1 : 0;
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(stage, screen);
  }
  return render;
}
