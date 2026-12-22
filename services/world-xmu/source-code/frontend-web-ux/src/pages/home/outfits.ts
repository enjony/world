// Save v1 represents the default by absence. Keep the old explicit numbers,
// including zero, stable so other browsers can still import older records.
export const outfits = ["海盐橙", "极光蓝", "落日红", "白鹭机甲"] as const;
export const egret = 3;

export function wearsArmor(outfit: number = egret) {
  return outfit === egret;
}
