import { loadDistricts } from "./districts";
import type { Pose } from "./geography";
import { inTown } from "./region/stops";

export async function arrive(p: Pose, signal?: AbortSignal) {
  if (inTown(p)) {
    const [town, districts] = await Promise.all([import("./town"), loadDistricts(p)]);
    return { kind: "town" as const, town, districts };
  }
  const region = await import("./region/walk");
  const area = await region.prepare(p, signal);
  return { kind: "region" as const, region, area };
}
export type Arrival = Awaited<ReturnType<typeof arrive>>;
