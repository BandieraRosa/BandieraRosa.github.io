import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoUtcDate(val: unknown): Date {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return new Date(
      Date.UTC(val.getUTCFullYear(), val.getUTCMonth(), val.getUTCDate()),
    );
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!ISO_DATE_RE.test(trimmed)) {
      throw new Error(
        `日期必须为严格的 YYYY-MM-DD 格式（当前值: "${trimmed}"）`,
      );
    }
    const [y, m, d] = trimmed.split("-").map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    if (
      parsed.getUTCFullYear() !== y ||
      parsed.getUTCMonth() !== m - 1 ||
      parsed.getUTCDate() !== d
    ) {
      throw new Error(`无效的日历日期: "${trimmed}"`);
    }
    return parsed;
  }
  throw new Error(`无效的日期值: ${String(val)}`);
}

const isoUtcDate = z.unknown().transform((val, ctx) => {
  try {
    return parseIsoUtcDate(val);
  } catch (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err instanceof Error ? err.message : String(err),
    });
    return z.NEVER;
  }
});

const safeExternalOrRelativeUrl = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (val === "") return true;
      if (val.startsWith("/")) return !val.startsWith("//");
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL 必须为安全相对路径或 http/https 链接" },
  );

const articleSchema = (expectedCategory: "tech" | "essay") =>
  ({ image }: { image: () => z.ZodTypeAny }) =>
    z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      pubDate: isoUtcDate,
      updatedDate: isoUtcDate.optional(),
      category: z.literal(expectedCategory),
      tags: z.array(z.string().min(1)).default([]),
      featured: z.boolean().default(false),
      cover: z.union([image(), safeExternalOrRelativeUrl]).optional(),
      coverAlt: z.string().optional().default(""),
      series: z.string().trim().min(1).optional(),
      seriesOrder: z.number().int().positive().optional(),
      math: z.boolean().optional(),
      draft: z.boolean().default(false),
      toc: z.boolean().optional(),
    });

const projects = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      order: z.number().int().positive(),
      summary: z.string().min(1),
      role: z.string().min(1),
      stack: z.array(z.string().min(1)).min(1),
      repoUrl: safeExternalOrRelativeUrl.optional().default(""),
      demoUrl: safeExternalOrRelativeUrl.optional().default(""),
      image: z.union([image(), safeExternalOrRelativeUrl]).optional(),
      imageAlt: z.string().optional().default(""),
      imageCaption: z.string().optional().default(""),
      metrics: z.array(z.string().min(1)).default([]),
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
    }),
});

const tech = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/tech" }),
  schema: articleSchema("tech"),
});

const essays = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/essays" }),
  schema: articleSchema("essay"),
});

export const collections = { projects, tech, essays };
