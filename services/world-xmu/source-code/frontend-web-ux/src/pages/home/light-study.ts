import * as T from "three";

export const sunVector = new T.Vector3(14, 43, 49).normalize();
export const studyLight = {
  keyDirection: { value: sunVector },
  nightWeight: { value: 0 },
  amberWeight: { value: 0 },
  cloudWeight: { value: 0 },
};

export function setLight(scene: T.Scene, sun: T.DirectionalLight, mode: number) {
  const night = mode === 2,
    amber = mode === 1,
    cloudy = mode === 3;
  studyLight.nightWeight.value = night ? 1 : 0;
  studyLight.amberWeight.value = amber ? 1 : 0;
  studyLight.cloudWeight.value = cloudy ? 1 : 0;
  sunVector.set(amber ? -56 : 14, amber ? 10 : 43, amber ? 19 : 49).normalize();
  sun.color.set(night ? 0x8eabf4 : amber ? 0xffac67 : cloudy ? 0xe4e9f3 : 0xffebcd);
  sun.intensity = night ? 0.42 : amber ? 3.1 : cloudy ? 0.78 : 3.46;
  for (const child of scene.children) {
    if (child instanceof T.HemisphereLight) {
      child.color.set(night ? 0x7996cc : amber ? 0xe5c2c0 : 0xd7e7ff);
      child.groundColor.set(night ? 0x948677 : 0xc2b3a9);
      child.intensity = night ? 0.48 : cloudy ? 2.57 : amber ? 1.28 : 1.29;
    }
  }
  if (scene.fog)
    scene.fog.color.set(night ? 0x233352 : amber ? 0xf3be9c : cloudy ? 0xd4dbde : 0xb0cfe4);
}
