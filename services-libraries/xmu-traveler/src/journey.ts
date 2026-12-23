// Campus-independent animation input in metres, seconds and radians.
// The supplied Zhangzhou rig, two-bone IK and bicycle share one moving frame.
export type Journey = {
  mode: "walk" | "car" | "bike" | "fly";
  eye: { x: number; z: number; yaw: number };
  feet: number;
  altitude: number;
  heading: number;
  inAir: boolean;
  speed: number;
  travelled: number;
  bikeSteer: number;
  wheelAngle: number;
  crankAngle: number;
};
