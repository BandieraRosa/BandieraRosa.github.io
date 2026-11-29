import { getCollection, type CollectionEntry } from "astro:content";

export type PublicPostEntry =
  CollectionEntry<"tech"> | CollectionEntry<"essays">;
export type ProjectEntry = CollectionEntry<"projects">;

export function formatDateDot(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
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

export function getAllTags(posts: PublicPostEntry[]): string[] {
  const set = new Set<string>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      set.add(tag);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "zh-CN"));
}
