import * as T from "three";

export function createTourView(v: (x: number, y: number, height: number) => T.Vector3) {
  const path = new T.CurvePath<T.Vector3>();
  const points = [
    [400, 1500],
    [400, 1420],
    [370, 1190],
    [366, 1140],
    [369, 1120],
    [447, 1100],
    [450, 790],
    [600, 790],
    [600, 521],
    [625, 404],
    [270, 404],
    [270, 365],
  ].map(([x, y]) => v(x, y, 3.5));
  points.slice(1).forEach((p, i) => path.add(new T.LineCurve3(points[i], p)));
  const destination = v(270, 310, 14);
  const behind = new T.Vector3();
  const ahead = new T.Vector3();
  return (t: number, position: T.Vector3, target: T.Vector3) => {
    path.getPoint(t, position);
    // Keep the camera on the surveyed segments while looking through each turn.
    path.getPoint(Math.max(0, t - 0.012), behind);
    path.getPoint(Math.min(1, t + 0.025), ahead);
    target.subVectors(ahead, behind).setLength(20).add(position);
    target.lerp(destination, T.MathUtils.smoothstep(t, 0.975, 1));
  };
}
