import { getCollection, type CollectionEntry } from "astro:content";

export type PublicPostEntry =
  | CollectionEntry<"tech">
  | CollectionEntry<"essays">;
export type ProjectEntry = CollectionEntry<"projects">;

export interface ReadingStats {
  words: number;
  minutes: number;
}

export interface SeriesContext {
  seriesName: string | null;
  items: PublicPostEntry[];
  prev: PublicPostEntry | null;
  next: PublicPostEntry | null;
  prevPost: PublicPostEntry | null;
  nextPost: PublicPostEntry | null;
}

export function postUrl(id: string): string {
  return `/blog/${id}/`;
}

export function projectUrl(id: string): string {
  return `/projects/${id}/`;
}

export function tagUrl(tag: string): string {
  return `/tags/${encodeURIComponent(tag)}/`;
}

export function formatDateDot(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

/**
 * 去除围栏代码块与行内代码后再探测是否包含 LaTeX 数学公式。
 */
export function hasMathContent(body: string | undefined): boolean {
  if (!body) return false;
  const withoutCode = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/`[^`\n]+`/g, "");

  if (/\$\$[\s\S]+?\$\$/.test(withoutCode)) return true;
  if (/\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)/.test(withoutCode)) return true;
  // 行内 $...$：避开货币价格（如 "$100" 后跟空格或标点）
  return /(^|[^\\$])\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$(?!\d)/.test(
    withoutCode,
  );
}

export function estimateReadingStats(body: string | undefined): ReadingStats {
  if (!body) return { words: 0, minutes: 1 };
  const stripped = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " formula ")
    .replace(/`[^`\n]+`/g, " ")
    .replace(/[#>*_~\-[\]()]/g, " ");

  const cjkMatches = stripped.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjk = stripped.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, " ");
  const latinWords = nonCjk
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;

  const words = cjkCount + latinWords;
  const minutes = Math.max(1, Math.ceil(cjkCount / 300 + latinWords / 220));
  return { words, minutes };
}

export async function getPublishedProjects(): Promise<ProjectEntry[]> {
  const entries = await getCollection("projects", ({ data }) => !data.draft);
  return entries.sort((a, b) => a.data.order - b.data.order);
}

export async function getPublishedPosts(): Promise<PublicPostEntry[]> {
  const [techEntries, essayEntries] = await Promise.all([
    getCollection("tech", ({ data }) => !data.draft),
    getCollection("essays", ({ data }) => !data.draft),
  ]);

  const seenSlugs = new Set<string>();
  const combined: PublicPostEntry[] = [...techEntries, ...essayEntries];

  for (const entry of combined) {
    if (seenSlugs.has(entry.id)) {
      throw new Error(
        `公开文章 slug 冲突："${entry.id}" 同时存在于 tech 与 essays 集合中，请修改为唯一文件名。`,
      );
    }
    seenSlugs.add(entry.id);
  }

  return combined.sort(
    (a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime(),
  );
}

/**
 * 首页双轨平衡切片：若两轨均有文章，各保底取最新 2 篇，再用剩余最新文章补满 limit。
 */
export function getHomeRecentPosts(
  posts: PublicPostEntry[],
  limit: number,
): PublicPostEntry[] {
  if (limit <= 0 || posts.length === 0) return [];
  const tech = posts.filter((p) => p.data.category === "tech");
  const essays = posts.filter((p) => p.data.category === "essay");

  const pickedIds = new Set<string>();
  const picked: PublicPostEntry[] = [];

  const perTrackFloor =
    tech.length > 0 && essays.length > 0 ? Math.min(2, Math.floor(limit / 2)) : 0;

  for (const entry of tech.slice(0, perTrackFloor)) {
    pickedIds.add(entry.id);
    picked.push(entry);
  }
  for (const entry of essays.slice(0, perTrackFloor)) {
    pickedIds.add(entry.id);
    picked.push(entry);
  }
  for (const entry of posts) {
    if (picked.length >= limit) break;
    if (!pickedIds.has(entry.id)) {
      pickedIds.add(entry.id);
      picked.push(entry);
    }
  }

  return picked.sort(
    (a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime(),
  );
}

export function getSeriesContext(
  posts: PublicPostEntry[],
  current: PublicPostEntry,
): SeriesContext {
  const chronoIdx = posts.findIndex((p) => p.id === current.id);
  // posts 按 pubDate 降序排列：newer 在前 (idx-1)，older 在后 (idx+1)
  const nextPost = chronoIdx > 0 ? posts[chronoIdx - 1] : null;
  const prevPost =
    chronoIdx >= 0 && chronoIdx < posts.length - 1 ? posts[chronoIdx + 1] : null;

  const seriesName = current.data.series ?? null;
  if (!seriesName) {
    return {
      seriesName: null,
      items: [],
      prev: null,
      next: null,
      prevPost,
      nextPost,
    };
  }

  const items = posts
    .filter((p) => p.data.series === seriesName)
    .sort((a, b) => {
      const oa = a.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
      const ob = b.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.data.pubDate.getTime() - b.data.pubDate.getTime();
    });

  const idx = items.findIndex((p) => p.id === current.id);
  return {
    seriesName,
    items,
    prev: idx > 0 ? items[idx - 1] : null,
    next: idx >= 0 && idx < items.length - 1 ? items[idx + 1] : null,
    prevPost,
    nextPost,
  };
}

export function getAllTags(posts: PublicPostEntry[]): string[] {
  const set = new Set<string>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      set.add(tag);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "zh-CN"));
}

export function getTagCounts(
  posts: PublicPostEntry[],
): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh-CN"));
}
