import { worldBounds, findPlace, poseOf, places, type Pose } from "./geography";

export const saveKey = "world-changsha:walk:v1";
type Store = Pick<Storage, "getItem" | "setItem">;
const fields = ["x", "z", "yaw", "pitch"] as const;

export function valid(value: unknown): value is Pose {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  // A ground-level crossing uses one additional, true-only flag.
  // Do not reinterpret a newer record that
  // happens to expose the same coordinates along with extra fields.
  if (
    Object.keys(value).length !==
      fields.length + Number(Object.hasOwn(value, "under") && (value as Pose).under === true) ||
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

function destination(search: string) {
  return findPlace(new URLSearchParams(search).get("place"));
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
      const saved: unknown = JSON.parse(previous);
      if (!valid(saved)) conflict = true;
      else if (!place) Object.assign(pose, saved);
    }
  } catch {
    conflict = true;
  }
  let snapshot = JSON.stringify(pose);

  // A district can reject a position only after its walkable surfaces load.
  // Protect the old save if the scene fell back to the default landing.
  // A destination chosen on /map is an intentional position change.
  function checkLanding(route = typeof location === "undefined" ? search : location.search) {
    if (previous !== null && !place && !destination(route) && JSON.stringify(pose) !== snapshot)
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
  function write() {
    const next = JSON.stringify(pose);
    if (next === snapshot) return true;
    if (!storage || conflict || !valid(pose)) return false;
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
    changed: () => JSON.stringify(pose) !== snapshot,
    write,
    checkLanding,
    get warning() {
      return conflict;
    },
  };
}
