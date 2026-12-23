import * as T from "three";
import { stoneMaterial, type Light } from "./light";
import { evening, academicLighting } from "./evening";
import { landing } from "./plaza";
import { shelterLight } from "./shelter";
import { windowVertex, windowLayout, windowFragment } from "./glazing";
import { hallBand } from "./survey";

export const walkFacades = {
  windowVertex,
  windowLayout,
  functions: windowFragment + evening + academicLighting + shelterLight + landing,
  glass: `
       if(uMap<.5&&(uLayer==0||uLayer==5||uLayer==6||uLayer==7)){
        gl_FragColor=vec4(glazing(p,n,eye,albedo,shadow(p,n),setback,atrium),1.);return;
       }`,
  apron: "if(kind==19&&uMap<.5)apronStone(p,albedo,n);",
  stone: `
       if(fluted&&uMap<.5&&n.y>.9){
        albedo=flutedStone(p.xz,fwidth(p.xz));
        amount=0.;ao=1.;shine=.082;
       }else if(fluted&&uMap<.5&&n.z<-.9){
        albedo=vec3(.671,.665,.65);
        amount=0.;ao=1.;
       }else if(kind<=1&&uMap<.5){
        // Narrow water streaks and weathered mortar on exposed stone.
        float run=noise(uv*vec2(3.25,.32)+noise(uv*1.3)*.18);
        float wash=1.-smoothstep(.0,1.83,p.y+.52*run);
        albedo*=1.+.047*(noise(uv*.4)-.5)+.032*(run-.5)-wash*(.141-.081*run);
        if(kind==1&&abs(n.y)<.1){
         float bed=uv.y/.87;
         float seam=1.-smoothstep(.004,.012+fwidth(bed)*.5,abs(fract(bed+.5)-.5));
         albedo*=1.-.092*seam*(1.-smoothstep(.023,.17,fwidth(bed)));
        }
       }`,
  finish: `
     ao*=colonnadeLight(p,n);
     vec3 colour=finishLight(albedo,p,n,ao,shade,shine,emission);
     if(uNight>.001&&(uLayer==0||uLayer==5||uLayer==7)){
      vec3 lamps=nightLight(p,n,eye,albedo,kind==4)+academicLamps(p,n,albedo,kind);
      vec3 contribution=lamps*uNight*exp(-.0021*length(p-cameraPosition));
      colour=sqrt(colour*colour+contribution/(1.+contribution));
     }
     // The 17 mm lip at the head of the staircase is narrower than
     // the depth kernel. Its vertical face carries the joint in colour.
     float alpha=fluted&&vN.z<-.9?1.-uPost:1.;
     if(nameBand&&n.z>.9&&uMap<.5&&uLayer!=1&&uLayer!=4){
       // The screen-space kernel is wider than the cast strokes. Filter
       // their contact in stone coordinates on both rendering tiers.
       vec2 q=vec2(p.x,p.y-${hallBand.y})/${hallBand.pitch};
       vec2 uv=vec2(.5,5./6.)+q/vec2(4.,3.);
       vec2 weight=1.-smoothstep(vec2(1.89,.40),vec2(2.,.46),abs(q));
       float mask=weight.x*weight.y*(1.-smoothstep(90.,115.,length(p-cameraPosition)));
       // Black alpha silhouettes share the sheet with white lettering.
       // Its initial white texel leaves this surface untouched.
       vec4 relief=texture2D(uLettering,uv);
       colour*=1.-mask*relief.a*(1.-relief.r)*.52;
       alpha-=mask*uPost;
     }
     gl_FragColor=vec4(colour,alpha);`,
};

// Keep the original glazing for maps, shadow passes and distant views.
// Fade it over the transparent panes only when the room is ready.
export function fadeShell(light: Light, shell: T.Mesh) {
  const opaque = shell.material;
  const overlay = stoneMaterial(light, walkFacades);
  overlay.transparent = true;
  overlay.depthWrite = false;
  overlay.forceSinglePass = true;
  overlay.side = T.FrontSide;
  overlay.blending = T.CustomBlending;
  overlay.blendSrc = T.ConstantAlphaFactor;
  overlay.blendDst = T.OneMinusConstantAlphaFactor;
  return (t: number) => {
    shell.visible = t < 1;
    shell.renderOrder = t > 0 ? 1 : 0;
    shell.material = t > 0 ? overlay : opaque;
    overlay.blendAlpha = 1 - t;
  };
}
