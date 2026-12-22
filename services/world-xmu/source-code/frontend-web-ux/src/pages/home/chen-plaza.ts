import type { Game } from "./game";

export const chenCenter = { x: -986.0569786, z: -230.6110563, yaw: -0.437 };
// Stand on the plaza side of the shuttle loop, just left of the inscription.
export const chenWalk = { x: -989.46, z: -226.63, yaw: 0.527, pitch: -0.197 };

// Aim at the actual relief, a metre in front of the sculpture's origin.
// Keep the same angle off centre as the direct plaza entrance.
const x = chenCenter.x + Math.sin(chenCenter.yaw) * 1.057;
const z = chenCenter.z + Math.cos(chenCenter.yaw) * 1.057;
export const chenPlaque = {
  x,
  z,
  offset: Math.atan2(x - chenWalk.x, chenWalk.z - z) - chenWalk.yaw,
};

export function canReadInscription(g: Game) {
  return (
    g.walkingOnGround &&
    !g.underground &&
    Math.hypot(g.player.x - chenWalk.x, g.player.z - chenWalk.z) < 3.4
  );
}

// Recover the over-the-shoulder framing from an existing local save. Allow
// the first step up to the flowerbed, but leave a free look untouched.
export function savedPlazaView(g: Game) {
  if (g.pitch !== chenWalk.pitch || g.player.yaw !== g.view || !canReadInscription(g)) return false;
  const bearing = Math.atan2(x - g.player.x, g.player.z - z);
  return Math.cos(bearing - chenPlaque.offset - g.view) > Math.cos(0.12);
}
