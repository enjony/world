// World coordinates in metres, angles in radians. Store a span rather than
// device pixels so the same subject fits a second screen.
export type CameraView = [number, number, number, number, number, number];

export function readView(value: string | null) {
  if (!value || value.length > 120) return;
  const parts = value.split(",");
  if (parts.length !== 6 || parts.some((part) => !/^-?\d+(?:\.\d+)?$/.test(part))) return;
  const view = parts.map(Number) as CameraView;
  const [x, y, z, yaw, pitch, span] = view;
  if (
    !view.every(Number.isFinite) ||
    Math.abs(x) > 8000 ||
    Math.abs(y) > 2000 ||
    Math.abs(z) > 8000 ||
    Math.abs(yaw) > 3.142 ||
    pitch < 0 ||
    pitch > 1.383 ||
    span < 0.1 ||
    span > 30000
  )
    return;
  return view;
}

export function writeView(view: CameraView) {
  return view.map((v) => Number(v.toFixed(6))).join(",");
}

export function sandbox(url: URL, legacyDestination: boolean) {
  return (
    url.searchParams.get("mode") === "sandbox" ||
    (url.pathname !== "/sky-view" && legacyDestination)
  );
}
