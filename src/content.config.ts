import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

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
  z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    category: z.literal(expectedCategory),
    tags: z.array(z.string().min(1)).default([]),
    featured: z.boolean().default(false),
    cover: safeExternalOrRelativeUrl.optional().default(""),
    coverAlt: z.string().optional().default(""),
    draft: z.boolean().default(false),
    toc: z.boolean().optional(),
  });

const projects = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string().min(1),
    order: z.number().int().positive(),
    summary: z.string().min(1),
    role: z.string().min(1),
    stack: z.array(z.string().min(1)).min(1),
    repoUrl: safeExternalOrRelativeUrl.optional().default(""),
    demoUrl: safeExternalOrRelativeUrl.optional().default(""),
    image: safeExternalOrRelativeUrl.optional().default(""),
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
