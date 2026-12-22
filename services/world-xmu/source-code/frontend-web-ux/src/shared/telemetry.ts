import { siteOrigin } from "./site";

// The shared client owns visitor identity and one view per pathname.
// Only the two public documents participate. No query, hash or game data.
export function startTelemetry() {
  if (
    location.origin === siteOrigin &&
    (location.pathname === "/" || location.pathname === "/campus") &&
    navigator.doNotTrack !== "1" &&
    !document.querySelector("script[data-lx-telemetry]")
  ) {
    const script = document.createElement("script");
    script.src = "/_telemetry/client.js";
    script.async = true;
    script.fetchPriority = "low";
    script.referrerPolicy = "no-referrer";
    script.dataset.lxTelemetry = "true";
    document.head.append(script);
  }
}
