import { cityBounds, within, inTown, selectDestination as destination } from "./region/stops";
import { worldBounds, poseOf, places, type Pose } from "./geography";

export const saveKey = "world-suzhou:walk:v1";
type Store = Pick<Storage, "getItem" | "setItem">;
const fields = ["x", "z", "yaw", "pitch"] as const;

export function valid(value: unknown): value is Pose {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  // v1 is exactly a bare pose. Do not reinterpret a newer record that
  // happens to expose the same coordinates along with extra fields.
  if (
    Object.keys(value).length !== fields.length ||
    !fields.every((key) => Object.hasOwn(value, key))
  )
    return false;
  const { x, z, yaw, pitch } = value as Pose;
  return (
    [x, z, yaw, pitch].every(Number.isFinite) &&
    Math.abs(pitch) <= 1.36 &&
    Math.abs(yaw) <= 2 * Math.PI &&
    x >= worldBounds.minX &&
    x <= worldBounds.maxX &&
    z >= worldBounds.minZ &&
    z <= worldBounds.maxZ
  );
}

// A bare v1 pose retains the old limits. New saves outside Pingjiang have
// an explicit marker so a corrupt or future record cannot become a new trip.
function encode(pose: Pose) {
  const { x, z, yaw, pitch } = pose;
  return JSON.stringify(inTown(pose) ? { x, z, yaw, pitch } : { region: 1, ...pose });
}
function parse(input: unknown): Pose | undefined {
  if (valid(input)) return input;
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const { region, under, ...rest } = input as Record<string, unknown>;
  if (
    region !== 1 ||
    (under !== undefined && under !== true) ||
    Object.keys(rest).length !== 4 ||
    !fields.every((k) => Number.isFinite(rest[k]))
  )
    return;
  const pose = rest as Pose;
  if (
    inTown(pose) ||
    !within(pose, cityBounds) ||
    Math.abs(pose.pitch) > 1.36 ||
    Math.abs(pose.yaw) > 2 * Math.PI
  )
    return;
  if (under) pose.under = true;
  return pose;
}

export function resume(search: string, store: () => Store = () => localStorage) {
  const place = destination(search);
  const pose = poseOf(place ?? places[0]!);
  let storage: Store | undefined;
  let previous: string | null = null,
    conflict = false;
  try {
    storage = store();
    previous = storage.getItem(saveKey);
    // An explicit destination changes where this visit starts, but never
    // grants permission to replace an unreadable record.
    if (previous !== null) {
      const saved = parse(JSON.parse(previous));
      if (!saved) conflict = true;
      else if (!place) Object.assign(pose, saved);
    }
  } catch {
    conflict = true;
  }
  let snapshot = encode(pose);

  // A district can reject a position only after its walkable surfaces load.
  // Protect the old save if the scene fell back to the default landing.
  // A destination chosen on /map is an intentional position change.
  function checkLanding(route = typeof location === "undefined" ? search : location.search) {
    if (previous !== null && !place && !destination(route) && encode(pose) !== snapshot)
      conflict = true;
  }

  if (storage && !conflict && typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
      if (
        event.storageArea === storage &&
        (event.key === saveKey || event.key === null) &&
        event.newValue !== previous
      )
        conflict = true;
    });
  }
  function write(onRegionalGround?: (pose: Pose) => boolean) {
    // Only the loaded district can establish a walkable regional position.
    // An arbitrary mutation outside the legacy rectangle is never enough.
    if (!inTown(pose) && !onRegionalGround?.(pose)) return false;
    const next = encode(pose);
    if (next === snapshot) return true;
    if (!storage || conflict || !parse(JSON.parse(next))) return false;
    try {
      // Compare the original string even before a storage event arrives.
      if (storage.getItem(saveKey) !== previous) {
        conflict = true;
        return false;
      }
      storage.setItem(saveKey, next);
      previous = snapshot = next;
      return true;
    } catch {
      return false;
    }
  }
  return {
    pose,
    changed: () => encode(pose) !== snapshot,
    write,
    checkLanding,
    get warning() {
      return conflict;
    },
  };
}
