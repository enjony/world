export type Tier = "high" | "balanced" | "mobile";

type Device = Pick<Navigator, "userAgent" | "maxTouchPoints"> & {
  userAgentData?: { mobile: boolean; platform?: string };
};

export function qualityTier(
  { userAgent, maxTouchPoints, userAgentData }: Device,
  choice: string | null,
  compactTouch = false,
): Tier {
  // iPadOS may identify itself as macOS. Touch input alone also occurs on laptops.
  if (
    userAgentData?.mobile ||
    userAgentData?.platform === "Android" ||
    /Android|iP(?:hone|ad|od)|Mobile/i.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1) ||
    (compactTouch && maxTouchPoints > 0)
  )
    return "mobile";
  return choice === "balanced" ? "balanced" : "high";
}

export function detectTier(): Tier {
  // A phone using desktop mode may hide its identity. Check its physical screen
  // in CSS pixels so resizing a desktop window never changes the graphics tier.
  const compactTouch =
    Math.min(screen.width, screen.height) <= 600 &&
    matchMedia("(pointer: coarse) and (hover: none)").matches;
  return qualityTier(navigator, new URLSearchParams(location.search).get("quality"), compactTouch);
}

export function contextOptions(tier: Tier): WebGLContextAttributes {
  return {
    alpha: false,
    antialias: tier !== "mobile",
    powerPreference: tier === "mobile" ? "low-power" : "high-performance",
  };
}

export const profiles = {
  high: { pixels: 3686400, dpr: 2, minimum: 0.58, campusShadow: 4096 },
  balanced: { pixels: 1500000, dpr: 1.5, minimum: 0.65, campusShadow: 2048 },
  mobile: { pixels: 820000, dpr: 1.34, minimum: 0.66, campusShadow: 1024 },
};

export function renderRatio(tier: Tier, w: number, h: number, deviceRatio: number) {
  const { pixels, dpr } = profiles[tier];
  return Math.min(deviceRatio, dpr, Math.sqrt(pixels / (w * h)));
}
