import * as T from "three";

// Metre-based details share one shader and a vertex attribute. Keep windows
// aligned with the street bearing rather than the axis-aligned world grid.
export function cityMaterial(clock: { value: number }) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hourglass = clock;
    shader.vertexShader =
      "attribute float finish; varying vec4 survey; varying vec3 wall;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   survey=vec4(position,finish); wall=normal;
  `,
      );
    shader.fragmentShader =
      `
    varying vec4 survey;
    varying vec3 wall;
    uniform float hourglass;
    float hashCity(vec2 p) {
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float wave(vec2 p) {
      vec2 cell=floor(p), d=fract(p);
      d=d*d*(3.-2.*d);
      return mix(mix(hashCity(cell),hashCity(cell+vec2(1.,0.)),d.x),
                 mix(hashCity(cell+vec2(0.,1.)),hashCity(cell+vec2(1.)),d.x),d.y);
    }
    float panel(float s,float b,float w){
      return smoothstep(b-w,b+w,s)*(1.-smoothstep(1.-b-w,1.-b+w,s));
    }
  ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec3 p=survey.xyz;
    float layer=survey.w;
    vec2 xy=p.xz;
    float d=length(vViewPosition);
    if(layer>=29.5 && layer<36. && abs(wall.y)<.05){
      vec2 axis=normalize(vec2(wall.z,-wall.x));
      bool old=layer<30.5;
      bool glass=abs(layer-32.)<.5;
      bool shed=abs(layer-33.)<.5;
      vec2 uv=vec2(dot(xy,axis)/(glass?1.48:old?1.94:2.55),p.y/(glass?3.82:old?3.05:3.2));
      vec2 q=fract(uv);
      vec2 aa=clamp(fwidth(uv)*.72,.005,.48);
      float lot=hashCity(floor(uv));
      float pane=panel(q.x,glass?.035:old?.24:.174,aa.x)*panel(q.y,glass?.115:.228,aa.y);
      float mid=abs(q.x-.5);
      pane*=mix(.38,1.,smoothstep(.009,.024+aa.x,mid));
      float shine=sin(uv.y*.24+wall.z*3.5)*.15+.92;
      vec3 win=mix(vec3(.036,.075,.099),vec3(.225,.371,.445),glass?.8:lot*.65)*shine;
      if(old) win=mix(vec3(.045,.022,.012),vec3(.124,.109,.075),lot);
      if(lot<.14) win=mix(win,vec3(.585,.55,.436),.56);
      vec3 color=mix(diffuseColor.rgb,win,pane*(shed?.25:.97));
      float band=smoothstep(.91-aa.y,.96+aa.y,q.y);
      color*=1.-(glass?.32:.162)*band;
      if(old) color*=mix(.3,1.,smoothstep(.34,.42,p.y));
      color*=mix(.68,1.,smoothstep(0.,3.,p.y));
      diffuseColor.rgb=mix(color,diffuseColor.rgb*(glass?.74:.84),smoothstep(160.,730.,d));
    } else if(layer>39.5) {
      vec2 grid=vec2(1.23,1.72)*xy;
      grid.x+=mod(floor(grid.y),2.)*.5;
      vec2 edge=abs(fract(grid)-.5);
      float joint=smoothstep(.483,.499,max(edge.x,edge.y));
      float aggregate=wave(xy*23.7);
      float stone=.85+hashCity(floor(grid))*.138+aggregate*.096-joint*.233;
      vec2 inlay=abs(fract(xy*.16667)-.5);
      float line=smoothstep(.49,.498,max(inlay.x,inlay.y));
      diffuseColor.rgb*=mix(stone,1.,smoothstep(12.,43.,d))*(1.-line*.165*(1.-smoothstep(24.,92.,d)));
    } else if(layer==1.) {
      float swell=wave(xy*.094+vec2(hourglass*.057,-hourglass*.02));
      float ripple=wave(xy*vec2(1.9,8.1)+vec2(hourglass*.38,hourglass*1.27));
      float highlight=pow(smoothstep(.6,1.,ripple*.71+swell*.29),3.)*(1.-smoothstep(42.,290.,d));
      diffuseColor.rgb*=.84+.37*swell;
      diffuseColor.rgb+=vec3(.56,.63,.62)*highlight;
    } else if(layer>1.5 && layer<10.){
      float grass=wave(xy*.18)*.22+wave(xy*.034)*.18;
      grass+=((wave(xy*6.8)-.5)*.31+(wave(xy*18.6)-.5)*.19)*(1.-smoothstep(6.,39.,d));
      diffuseColor.rgb*=.77+grass;
      if(layer==4.)diffuseColor.rgb*=.9+.1*sin(p.x*.52+p.z*.11);
    } else if(layer>=20.&&layer<28.){
      diffuseColor.rgb*=.94+.08*wave(xy*2.8);
      if(layer<21.5){
       vec2 f=abs(fract((xy+vec2(floor(p.z*3.)*.14,0.))*vec2(1.35,3.))-.5);
       diffuseColor.rgb*=1.-.19*smoothstep(.461,.495,max(f.x,f.y))*(1.-smoothstep(15.,70.,d));
      }
    }
  `,
      );
  };
  mat.customProgramCacheKey = () => "suzhou-city";
  return mat;
}
