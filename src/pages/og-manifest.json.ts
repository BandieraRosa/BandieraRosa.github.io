import type { APIRoute } from "astro";
import { siteConfig } from "../config/site";
import {
  formatDateDot,
  getPublishedPosts,
  getPublishedProjects,
} from "../lib/content";

export const GET: APIRoute = async () => {
  const [posts, projects] = await Promise.all([
    getPublishedPosts(),
    getPublishedProjects(),
  ]);

  const items = [
    {
      file: "default",
      eyebrow: "PERSONAL ARCHIVE // ISSUE 02",
      title: siteConfig.brand,
      subtitle: siteConfig.description,
      footerRight: "PUBLIC ARCHIVE",
    },
    ...posts.map((post) => ({
      file: `blog-${post.id}`,
      eyebrow: post.data.series
        ? `${post.data.category.toUpperCase()} // ${post.data.series}`
        : `PUBLIC WRITING // ${post.data.category.toUpperCase()}`,
      title: post.data.title,
      subtitle: post.data.description,
      footerRight: formatDateDot(post.data.pubDate),
    })),
    ...projects.map((project) => ({
      file: `project-${project.id}`,
      eyebrow: `PROJECT // NO. ${String(project.data.order).padStart(2, "0")}`,
      title: project.data.title,
      subtitle: project.data.summary,
      footerRight: project.data.role,
    })),
  ];

  return new Response(JSON.stringify({ items }), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
