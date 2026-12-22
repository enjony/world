import type { Pose } from "./geography";

export const needsGarden = (p: Pose) => p.x < -243 && (p.x > -513 || p.z < -1136);
export const needsStreet = (p: Pose) => p.x >= -313;
export const onApproach = (p: Pose) => p.z < -1001 && p.z > -1336 && (p.x > -480 || p.z > -1151);
export const needsMuseum = (p: Pose) => p.x < -467 && p.z > -1151;

// Districts overlap along Dongbei Street. Start every required import
// together, without loading any of these modules on the atlas route.
export function loadDistricts(p: Pose) {
  return Promise.all([
    needsGarden(p) ? import("./garden") : undefined,
    needsStreet(p) ? import("./street") : undefined,
    onApproach(p) ? import("./dongbei") : undefined,
    needsMuseum(p) ? import("./museum") : undefined,
  ]);
}
export type Districts = Awaited<ReturnType<typeof loadDistricts>>;
