export const gameTitle = "厦大漫游";
export const siteOrigin = "https://world-xmu.leikunx.com";

export function canonicalPath(path: string) {
  return path === "/" || path === "/index.html" ? ("/" as const) : null;
}
