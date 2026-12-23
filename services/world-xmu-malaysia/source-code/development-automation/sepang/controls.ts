// Local, reproducible input for gather.py. A campus re-survey must re-fit
// the road controls before changing the geographic join to the neighbourhood.
import { ring, crossing, arms } from "../../frontend-web-ux/src/perimeter";
import { places } from "../../frontend-web-ux/src/places";

console.log(
  JSON.stringify({
    controls: Object.fromEntries(places.map((p) => [p.code, p.target])),
    ring,
    crossing,
    feeders: arms.slice(4).map((a) => a.path),
  }),
);
