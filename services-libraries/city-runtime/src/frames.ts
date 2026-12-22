type Pose = { x: number; z: number; pitch: number; yaw: number };
type CameraView = { aerial: boolean; radius: number; tilt: number; yaw: number };

// Sample the actual pose and orbit after every input tick, including gestures
// between frames. Only ambient water and wind can wait for the next 30 Hz tick.
export function renderCadence(p: Pose, view: CameraView) {
  const last = { ...p };
  const orbit = { ...view };
  let due = -Infinity;
  return (now: number, changed: boolean) => {
    if (
      !changed &&
      now < due &&
      last.x === p.x &&
      last.z === p.z &&
      last.pitch === p.pitch &&
      last.yaw === p.yaw &&
      orbit.aerial === view.aerial &&
      orbit.radius === view.radius &&
      orbit.tilt === view.tilt &&
      orbit.yaw === view.yaw
    )
      return false;
    last.x = p.x;
    last.z = p.z;
    last.pitch = p.pitch;
    last.yaw = p.yaw;
    orbit.aerial = view.aerial;
    orbit.radius = view.radius;
    orbit.tilt = view.tilt;
    orbit.yaw = view.yaw;
    due = now + 1000 / 30 - 0.8; // tolerate browser timestamp rounding
    return true;
  };
}
