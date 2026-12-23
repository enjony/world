import { upper, frontSteps } from "./survey";

// The top strip is about 2.18 m deep. Its ends follow the full width
// of the central stairs. The lighter walk above it is 19.53 m wide.
const bandStart = (upper - 2.18).toFixed(2);

// The ribbed course in panorama 6 crosses the terrain/landing joint.
// Keep the same phase on both meshes and the narrow inlays down the
// stairs. The lip facing the sun catches light beside the dark channel.
export const landing = `
 float fluteLine(float u,float radius,float span){
   float d=abs(fract(u+.5)-.5);
   float w=max(span,.001);
   float face=clamp(.5+(radius-d)/w,0.,min(1.,2.*radius/w));
   return mix(face,2.*radius,smoothstep(.42,.94,w));
 }
 vec3 flutedStone(vec2 p,vec2 span){
   float rib=p.x/.03;
   float width=span.x/.03;
   float channel=fluteLine(rib,.113,width);
   float lip=fluteLine(rib-.17,.072,width);
   float joint=fluteLine(rib/20.,.006,width/20.);
   float cut=mix(grain(vec2(floor(rib/20.),1.)),.5,smoothstep(.18,.54,span.x));
   float wear=noise(p*vec2(3.,.74));
   float chip=mix(noise(p*52.),.5,smoothstep(.008,.027,max(span.x,span.y)));
   float face=.891+.176*cut+.207*(wear-.5)+.166*(chip-.5);
   float light=face-.494*channel+(.512+.26*chip)*lip+(.53+.56*wear)*joint;
   return vec3(.29,.33,.383)*light;
 }
`;

// The granite scan is three stones by two. Offset into an individual
// stone in each diamond, so its original rectangular joints do not run
// across the diagonal bond. Two darker courses tie into the side bands.
export const plaza = `
 vec3 plazaStone(vec2 p, mat2 pixel, vec2 width, float stain, out vec3 n){
   float x=abs(p.x);
   bool centre=x<4.92;
   mat2 layoutGrid=centre?mat2(.707107,.707107,-.707107,.707107)/.82:mat2(1.2);
   vec2 cell=layoutGrid*p;
   vec2 id=floor(cell);
   vec2 grid=vec2(3.,2.);
   vec2 offset=floor(vec2(grain(id),grain(id+17.78))*grid);
   vec2 tile=(offset+.052+.896*fract(cell))/grid;
   mat2 fp=layoutGrid*pixel;
   vec3 stone=textureGrad(uStone,tile,.896*fp[0]/grid,.896*fp[1]/grid).rgb;
   // A second aggregate scale from the same texture set breaks up
   // repetition within the six large slabs.
   mat2 mineral=mat2(.934,.531,-.531,.934);
   mat2 dustPixel=mineral*pixel;
   float fleck=textureGrad(uTarmac,mineral*p,dustPixel[0],dustPixel[1]).b-.483;
   float scatter=stone.b-.49;
   vec2 size=abs(fp[0])+abs(fp[1]);
   vec2 d=abs(fract(cell+.5)-.5);
   vec2 groove=1.-smoothstep(vec2(.0),.013+size,d);
   float crack=max(groove.x,groove.y);
   float cut=1.-smoothstep(.05,.33,max(size.x,size.y));
   // Darker joints retain moisture, especially uphill of the ribbed stone.
   float dust=noise(p*.76)+.56*noise(p*3.8)-.78;
   float patina=smoothstep(.25,.89,.64+1.32*dust+.37*stain);
   float edge=1.-smoothstep(.005,.205,min(d.x,d.y));
   float age=(.045+.09*patina)*cut;
   float value=1.+.112*stain+.03*dust+age*(grain(id+.22)-.54);
   value-=cut*(.095*crack+edge*(.019+.125*patina));
   vec3 base=vec3(.849,.793,.753);
   if(centre){
     float stripe=min(abs(p.y-10.6),abs(p.y-22.89));
     float bond=1.-smoothstep(.82-width.y,.82+width.y,stripe);
     base=mix(base,vec3(.612,.604,.57),bond);
     float damp=1.-smoothstep(.0,2.07,${bandStart}-p.y);
     value+=1.84*scatter+2.69*fleck-.033*damp;
   }else{
     if(x<9.3)base=vec3(.606,.617,.64);
     value=mix(value,1.,.61)+.514*scatter+.5*fleck;
   }
   float rail=min(abs(x-4.92),abs(x-9.3));
   float inlay=1.-smoothstep(.176-width.x,.176+width.x,rail);
   base=mix(base,vec3(.325,.325,.334),inlay);
   vec2 slope=transpose(layoutGrid)*(stone.rg-.5);
   n=normalize(vec3(slope.x*.22,1.,slope.y*.22));
   float mortar=cut*crack*(1.-inlay);
   return mix(base*max(value,.1),vec3(.74,.65,.551),.40*mortar);
 }
`;

// At the court edges the light stone meets a dark material, either
// grass or the strip across the steps. Filter in world space so a small
// movement never switches an entire row of pixels between finishes.
export const plazaFinish = `
    if(uMap<.5&&abs(p.x)<${frontSteps.half}+.25&&p.z>-.25&&p.z<${upper}){
      vec2 pixel=abs(screen[0])+abs(screen[1]);
      vec2 span=clamp(pixel,.001,.25);
      float rib=smoothstep(-span.y,span.y,p.z-${bandStart});
      float side=1.-smoothstep(-span.x,span.x,abs(p.x)-9.765);
      float head=1.-smoothstep(-span.x,span.x,abs(p.x)-${frontSteps.half});
      side*=smoothstep(-span.y,span.y,p.z);
      float a=side*(1.-rib),b=head*rib;
      vec3 normal=vec3(0.,1.,0.),stone=vec3(0.),strip=vec3(0.);
      if(a>0.)stone=plazaStone(uv,screen,span,stain,normal);
      if(b>0.)strip=flutedStone(uv,pixel);
      float ground=max(0.,1.-a-b);
      base=ground*base+(a*stone+b*strip)*(.32+.68*contact);
      n=normalize(ground*n+a*normal+b*vec3(0.,1.,0.));
      green*=ground;
    }
`;
