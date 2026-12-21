import * as T from "three";

export const daylight = {
  skyPhoto: { value: null as T.Texture | null },
  daylightMix: { value: 0 },
};

// Latitude/longitude of the bright spot in the CC0 sky, aligned with the key light.
export const surroundings = `
uniform sampler2D skyPhoto;
uniform float daylightMix;
vec3 skyColor(vec3 ray,vec3 fallback) {
 if(daylightMix==0.) return fallback;
 float azimuth=atan(ray.z,ray.x)*.15915494;
 float altitude=asin(clamp(ray.y,0.,1.))*.63661977;
 vec3 source=textureLod(skyPhoto,vec2(fract(azimuth+.389),min(1.,altitude*1.19)),0.).rgb;
 source*=vec3(1.06,1.42,1.72);
 // Add blue skylight to the lower hemisphere without bleaching the clouds.
 source+=vec3(.012,.085,.163)*(1.-smoothstep(.3,.82,source.g))*(1.-.48*altitude);
 source=mix(vec3(.77,.831,.87),source,smoothstep(-.04,.16,ray.y));
 return mix(fallback,source,daylightMix);
}
`;

// Let the architectural model use the critical download path before optional atlases.
const pending: (() => void)[] = [];
let active = false;
export function streamFinishes() {
  active = true;
  for (const start of pending.splice(0)) start();
}
export function streamTexture(name: string, apply: (texture: T.Texture) => void) {
  const start = () => {
    new T.TextureLoader().load("/assets/materials/" + name + "-v1.webp", (map) => {
      map.colorSpace = T.SRGBColorSpace;
      apply(map);
    });
  };
  if (active) start();
  else pending.push(start);
}
export function streamSky() {
  streamTexture("sky", (map) => {
    daylight.skyPhoto.value = map;
    const start = performance.now();
    const step = (time: number) => {
      daylight.daylightMix.value = T.MathUtils.clamp((time - start) / 610, 0, 1);
      if (daylight.daylightMix.value < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
