import * as T from "three";
import type { Land } from "./land";
import { skyCode, type Light } from "./daylight";
import { regionalMesh } from "./relief";
import { resources } from "./resources";
import model from "./assets/relief.bin?url&chunks";

export async function surroundings(land: Land, light: Light) {
  const grid = regionalMesh(land, await resources.read(model));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(grid.positions, 3));
  geometry.setIndex(new T.BufferAttribute(grid.indices, 1));
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ roughness: 0.84 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light);
    shader.vertexShader =
      "varying vec3 positionOnRidge;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   positionOnRidge=position;
  `,
      );
    shader.fragmentShader =
      skyCode +
      `
   uniform sampler2D meadow;
   uniform sampler2D asphalt;
   varying vec3 positionOnRidge;
  ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
   #include <color_fragment>
   vec3 land=positionOnRidge;
   vec3 ray=normalize(land-cameraPosition);
   float outside=max(abs(land.x)-1536.,abs(land.z+384.)-768.);
   float transition=smoothstep(0.,195.,outside);
   float reach=length(land-cameraPosition);
   float grain=texture2D(asphalt,land.xz*.027).r;
   vec2 forest=land.xz+vec2(.31,.52)*land.y;
   vec3 blade=texture2D(meadow,forest*.035).rgb;
   float ridge=texture2D(asphalt,forest*.0035).r;
   float steep=smoothstep(12.,95.,land.y+20.*(ridge-.42));
   vec3 plain=blade*mix(vec3(.26,.41,.184),vec3(.519,.68,.42),ridge);
   vec3 hills=mix(vec3(.042,.079,.042),vec3(.091,.17,.077),ridge);
   vec2 p=land.xz;
   vec3 a=texture2D(meadow,p/6.).rgb,b=texture2D(meadow,(p.yx+vec2(-p.x,p.y)*.36)*.039).rgb;
   float field=texture2D(asphalt,p*.009).r;
   vec3 border=(a*.64+b*.36)*mix(vec3(.44,.62,.34),vec3(.89,1.03,.59),smoothstep(.21,.73,field))*vec3(.44,.59,.48);
   diffuseColor.rgb=mix(border,mix(plain,hills,steep)*(.45+grain),transition);
   if(p.y>380.&&p.y<1500.&&land.y<20.){
    vec2 q=vec2(p.x-.12*max(0.,p.y-421.),p.y+.018*max(0.,p.y-421.)*sin(.004*p.x));
    float waterline=smoothstep(-12.,-6.,land.y);
    float envelope=(1.-smoothstep(1274.,1410.,abs(p.x)))*(1.-smoothstep(990.,1440.,p.y))*waterline;
    float avenue=abs(mod(q.y-410.+116.,232.)-116.);
    float crossStreet=abs(mod(q.x+97.,194.)-97.);
    float lane=min(avenue,crossStreet);
    float aa=clamp(fwidth(lane),.06,7.);
    vec3 pad=mix(vec3(.19,.17,.133),vec3(.28,.25,.22),ridge)*(.56+.81*grain);
    float yard=smoothstep(7.,14.,lane)*(1.-smoothstep(69.,93.,lane+37.*ridge));
    float curb=1.-smoothstep(7.-aa,9.+aa,lane);
    float street=1.-smoothstep(5.1-aa,5.3+aa,lane);
    vec3 paving=mix(pad,vec3(.096,.103,.093),street);
    float district=smoothstep(389.,430.,p.y)*smoothstep(.38,.68,ridge);
    diffuseColor.rgb=mix(diffuseColor.rgb,paving,envelope*max(curb,district*yard));
   }
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
   vec3 forward=normalize(vec3(ray.x,.0001,ray.z));
   vec3 horizon=skyLight(forward);
   vec3 sea=mix(vec3(.038,.129,.17),horizon,.12+.58*pow(1.-abs(ray.y),6.));
   sea+=vec3(1.,.67,.39)*pow(max(0.,dot(sunVector,reflect(ray,vec3(0.,1.,0.)))),48.)*(.1+.35*grain);
   // Preserve a directional sky colour behind distant ranges. The field
   // extends past the haze so its perimeter cannot cut the skyline.
   outgoingLight=mix(outgoingLight,sea,1.-smoothstep(-12.99,-12.33,land.y));
   float mist=1.-exp(-pow(reach*.000539,1.74));
   mist=mix(mist,1.,smoothstep(3250.,4430.,reach));
   outgoingLight=mix(outgoingLight,horizon,mist*transition);
   #include <opaque_fragment>
  `,
        )
        .replace(
          "#include <fog_fragment>",
          `
    vec3 regionalFog=gl_FragColor.rgb;
    #include <fog_fragment>
    gl_FragColor.rgb=mix(gl_FragColor.rgb,regionalFog,transition);
  `,
        );
  };
  const far = new T.Mesh(geometry, material);
  far.name = "Regional land and coast";
  return { far, ground: grid.ground };
}
