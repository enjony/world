// Keep the survey, geometry and all optional detail out of the route selector.
// Tests check these approach coordinates against the source survey, in metres.
export const gateAxis = { x: 4258.5, z: -431.3, angle: 1.378 };
export const westEntry = 191.6;
export const hallHalf = 23;

// Bearing used by both the surveyed pedestrian route and its oblique view.
export const quayAngle = gateAxis.angle + Math.atan(0.539);
