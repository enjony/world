// The porticoes on the uphill side of the field have different approaches.
// Share the fitting rule with the geometry so the foot follows actual treads.
export const entrances = {
  nanan: [-820.45, -3.7, -2.9089],
  nanguang: [-628.85, 18.8, 2.8534],
} as const;
export const portico = { start: 4.64, width: 11.6, count: 4, maxRise: 0.16 };

export function stepProfile(count: number, heightAt: (d: number) => number, maxRise = 0.175) {
  const top = 0.15 * count;
  const first = 0.5,
    run = 0.355,
    flare = 0.06;
  const depth = (i: number) => first + i * run;
  let courses = count;
  while (courses < count + 8 && top - heightAt(depth(courses - 1)) > courses * maxRise) courses++;
  const rise = Math.max(0.05, (top - heightAt(depth(courses - 1))) / courses);
  return { top, courses, rise, depth, first, run, flare };
}

export function porticoSurface(
  x: number,
  z: number,
  ground: number,
  land: (x: number, z: number) => number,
) {
  const frame = Math.abs(x - entrances.nanan[0]) < 11 ? entrances.nanan : entrances.nanguang;
  const [a, b, yaw] = frame;
  const dx = x - a,
    dz = z - b;
  if (Math.abs(dx) > 11 || Math.abs(dz) > 11) return ground;
  const co = Math.cos(yaw),
    si = Math.sin(yaw);
  const u = dx * co - dz * si,
    v = dx * si + dz * co;
  if (Math.abs(u) > 6.6 || v < 2.15) return ground;
  const base = land(a, b);
  const { start, width, count } = portico;
  const { courses, top, rise, depth, flare } = stepProfile(
    count,
    (d) => land(a + (start + d) * si, b + (start + d) * co) - base,
    portico.maxRise,
  );
  for (let i = 0; i < courses; i++) {
    if (v <= start + depth(i) && Math.abs(u) <= width * 0.5 + flare * i)
      return Math.max(ground, base + top - i * rise);
  }
  return ground;
}
