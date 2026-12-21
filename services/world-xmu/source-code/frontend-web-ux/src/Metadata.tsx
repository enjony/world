import { gameTitle, pages, site, type PageState } from "./shared/site";
export function Metadata({ path }: Pick<PageState, "path">) {
  const { title, description } = path
    ? pages[path]
    : { title: `页面未找到 · ${gameTitle}`, description: "请返回游戏首页。" };
  const url = site.origin + "/";
  const details = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: title,
    description,
    url,
    inLanguage: "zh-CN",
    gamePlatform: "Web browser",
  };
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      {path ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(details) }}
        />
      ) : (
        <meta name="robots" content="noindex,follow" />
      )}
    </>
  );
}
