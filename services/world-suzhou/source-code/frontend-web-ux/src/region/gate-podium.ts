// The west edge curves towards the centre. In DJI 0347 and the 2019
// oblique there is an open deck in front of its upper two storeys.
// Heights and curvature are estimates. Ground collision is still surveyed.
import { lerp, type Point } from "../geography";
import { localPlan } from "./gate-plan";

export const podiumDeck = 33.5;
export const eave = 39.8;
export const galleryEdge = (u: number) => 42.8 - 0.00185 * u * u;
export const podiumSpring = -2.7;
export const galleryDepth = 11;
export const gallerySpan = Array.from({ length: 11 }, (_, i) => (i - 5) * 6);
export const vaultSteps = 16;
export const vaultY = (t: number) => 46 + 6.4 * Math.sin(Math.PI * t) - (46 - eave) * t * t;
export const vaultV = (u: number, t: number) => lerp(podiumSpring, galleryEdge(u), t);
export const galleryBack = (u: number) => galleryEdge(u) - galleryDepth;

// Keep each side attached to its own surveyed footprint. The short
// west-facing wing south of the passage ends before the splayed facade.
export const podiumWings = localPlan.podiums.map((plan, i) => {
  const north = i === 0;
  const ring = plan as Point[];
  const cut = (a: Point, b: Point): Point => [
    lerp(a[0], b[0], (podiumSpring - a[1]) / (b[1] - a[1])),
    podiumSpring,
  ];
  const street = north
    ? [ring[2]!, ring[3]!, cut(ring[3]!, ring[0]!), cut(ring[2]!, ring[1]!)]
    : [ring[4]!, ring[5]!, ring[6]!, cut(ring[6]!, ring[0]!), cut(ring[4]!, ring[3]!)];
  const stations = north
    ? [-91, -82, -73, -64, -55, -46, -38, -30]
    : [30, 38, 46, 54, 62, 70, 77.35];
  const west = stations.map((u): Point => [u, galleryEdge(u)]);
  const rear: Point[] = [...west, [stations.at(-1)!, podiumSpring], [stations[0]!, podiumSpring]];
  return { ring, street, stations, rear };
});
