// Stable addresses for search results and link previews. Selections and
// private camera coordinates never become part of the canonical URL.
export const pages = {
  walk: {
    path: "/",
    title: "厦门大学马来西亚分校 · 校园漫游",
    description:
      "在厦门大学马来西亚分校步行、骑行和飞行。沿着图书馆、双湖与音乐岛，拍摄校园明信片。",
  },
  whitebox: {
    path: "/sky-view",
    title: "厦门大学马来西亚分校 · 建筑白模",
    description:
      "从空中查看厦门大学马来西亚分校的建筑白模，旋转俯瞰校园，查找楼宇，再进入地面漫游。",
  },
  sandbox: {
    path: "/sky-view?mode=sandbox",
    title: "厦门大学马来西亚分校 · 彩色沙盘",
    description:
      "探索厦门大学马来西亚分校的彩色三维沙盘，查看道路、湖泊与校舍，选择地点并规划步行路线。",
  },
};
export type PageName = keyof typeof pages;

export function pageName(url: URL): PageName {
  if (url.pathname !== "/sky-view") return "walk";
  return url.searchParams.get("mode") === "sandbox" ? "sandbox" : "whitebox";
}

export function updatePage(name: PageName) {
  const { title, path, description } = pages[name];
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!;
  canonical.href = new URL(path, canonical.href).href;
  document.title = title;
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = description;
  document.querySelector<HTMLMetaElement>('meta[property="og:title"]')!.content = title;
  document.querySelector<HTMLMetaElement>('meta[property="og:url"]')!.content = canonical.href;
  document.querySelector<HTMLMetaElement>('meta[property="og:description"]')!.content = description;
}
