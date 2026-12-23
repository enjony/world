// Adapted from World XMU Siming, src/pages/home/pedestrian-gait.ts.
import { MathUtils } from "three";
const { clamp } = MathUtils;
export type Walker = {
  id: number;
  x: number;
  z: number;
  yaw: number;
  scale: number;
  stride: number;
  distance: number;
  pace: number;
  look: number;
};
type Footing = (x: number, z: number) => number;

function leg() {
  return {
    x: 0,
    foot: 0,
    height: 0,
    base: 0,
    slope: 0,
    roll: 0,
    knee: 0,
    bend: 0,
    thigh: 0,
    shin: 0,
    length: 1,
  };
}
type Leg = ReturnType<typeof leg>;

export function skeleton() {
  return { left: leg(), right: leg(), hip: 0, weight: 0, swing: 0, stride: 0 };
}
export type Pose = ReturnType<typeof skeleton>;
const tau = Math.PI * 2;
const bone = 0.436;
const smooth = (a: number) => a * a * (3 - 2 * a);

// One gait cycle spans two steps. Through stance the local offset
// decreases by precisely the distance travelled, planting the foot.
// The swing returns it one stride with matching endpoint velocity.
function plant(
  out: Leg,
  side: number,
  phase: number,
  stride: number,
  motion: number,
  p: Walker,
  ground: number,
  dx: number,
  dz: number,
  floorAt: Footing,
) {
  const swing = clamp((phase - 0.59) / 0.41, 0, 1);
  const lift = Math.sin(swing * Math.PI);
  const toe =
    smooth(clamp((phase - 0.43) / 0.2, 0, 1)) * (1 - smooth(clamp((phase - 0.63) / 0.22, 0, 1)));
  const heel = phase < 0.2 ? 1 - smooth(phase / 0.2) : smooth(clamp((phase - 0.83) / 0.17, 0, 1));
  out.foot = (0.265 - phase + smooth(swing)) * stride * motion;
  out.x = side * (0.106 - 0.015 * motion);
  const x = p.x + (dx * out.foot - dz * out.x) * p.scale;
  const z = p.z + (dz * out.foot + dx * out.x) * p.scale;
  const contact = floorAt(x, z);
  const front = floorAt(x + dx * 0.145 * p.scale, z + dz * 0.145 * p.scale);
  const slope = clamp((front - contact) / (0.145 * p.scale), -0.42, 0.42);
  out.base = (contact - ground) / p.scale;
  out.slope = Math.atan(slope);
  out.roll = out.slope + (0.17 * heel - 0.43 * toe) * motion;
  const rise = Math.max(
    0,
    0.176 * (Math.sin(-out.roll) + slope),
    0.065 * (Math.sin(out.roll) - slope),
  );
  out.height = out.base + 0.076 + rise + 0.098 * lift * motion;
}

// Intersection of equal-length thigh and shin circles in the plane of
// travel. Bias the intersection towards the toes. On a high step let
// the supporting hip lower before stretching the leg.
function reach(foot: Leg) {
  return foot.height + Math.sqrt(Math.max(0.01, (2 * bone - 0.003) ** 2 - foot.foot ** 2));
}

function bend(out: Leg, hip: number) {
  const down = hip - out.height;
  const length = Math.hypot(out.foot, down);
  const flex = Math.acos(Math.min(1, length / (2 * bone)));
  const angle = Math.atan2(out.foot, down);
  out.thigh = angle + flex;
  out.shin = angle - flex;
  out.length = Math.max(1, length / (2 * bone));
  out.knee = hip - bone * out.length * Math.cos(out.thigh);
  out.bend = bone * out.length * Math.sin(out.thigh);
}

export function gait(pose: Pose, p: Walker, ground: number, floorAt: Footing) {
  const phase = (p.distance / p.stride) % 1;
  const stride = p.stride / p.scale;
  const dx = Math.sin(p.yaw),
    dz = -Math.cos(p.yaw);
  const motion = smooth(clamp(p.pace / 0.68, 0, 1));
  plant(pose.left, -1, phase, stride, motion, p, ground, dx, dz, floorAt);
  plant(pose.right, 1, (phase + 0.5) % 1, stride, motion, p, ground, dx, dz, floorAt);
  pose.stride = motion;
  pose.swing = Math.cos(tau * (phase - 0.025)) * motion;
  pose.weight = -0.024 * Math.sin(tau * phase) * motion;
  const target = 0.938 - (0.5 + 0.5 * Math.cos(2 * tau * (phase - 0.035))) * 0.036 * motion;
  pose.hip = Math.min(target, reach(pose.left), reach(pose.right));
  bend(pose.left, pose.hip);
  bend(pose.right, pose.hip);
}
