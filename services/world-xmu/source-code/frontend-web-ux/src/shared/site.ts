export const gameTitle = "厦大漫游";
export const pages = {
  "/": {
    title: gameTitle,
    description: "自由奔跑，驾车漫游厦门大学与周边海岸，探索校园地标。",
  },
} as const;
export type PageState = { path: keyof typeof pages | null; year: number };
export const site = {
  name: "world-xmu",
  origin: new URL(
    (import.meta.env.SSR && process.env.WORLD_XMU_ORIGIN) ||
      "http://127.0.0.1:" + (import.meta.env.SSR ? (process.env.PORT ?? 3022) : 3022),
  ).origin,
};
export function canonicalPath(path: string) {
  return path === "/" || path === "/index.html" ? ("/" as const) : null;
}
