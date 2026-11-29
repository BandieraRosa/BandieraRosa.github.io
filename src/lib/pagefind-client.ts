export interface PagefindResultItem {
  url: string;
  title: string;
  excerptHtml: string;
}

interface RawPagefindModule {
  init?: () => Promise<void>;
  search: (query: string) => Promise<{
    results: Array<{
      data: () => Promise<{
        url: string;
        meta?: { title?: string };
        excerpt?: string;
      }>;
    }>;
  }>;
}

let cachedPagefind: RawPagefindModule | null = null;

function sanitizeSearchExcerpt(raw: string): string {
  // 仅保留 Pagefind 返回的 <mark> 标签，其余转义为纯文本
  const escaped = raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
  return escaped
    .replaceAll("&lt;mark&gt;", "<mark>")
    .replaceAll("&lt;/mark&gt;", "</mark>");
}

export async function loadPagefind(): Promise<RawPagefindModule> {
  if (cachedPagefind) return cachedPagefind;
  const endpoint = "/pagefind/pagefind.js";
  const mod = (await import(/* @vite-ignore */ endpoint)) as RawPagefindModule;
  if (typeof mod.init === "function") {
    await mod.init();
  }
  cachedPagefind = mod;
  return mod;
}

export async function runArchiveSearch(
  query: string,
  limit = 15,
): Promise<PagefindResultItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const pf = await loadPagefind();
  const res = await pf.search(trimmed);
  const slice = res.results.slice(0, limit);
  const loaded = await Promise.all(slice.map((item) => item.data()));
  return loaded.map((d) => ({
    url: d.url,
    title: d.meta?.title || d.url,
    excerptHtml: sanitizeSearchExcerpt(d.excerpt || ""),
  }));
}
