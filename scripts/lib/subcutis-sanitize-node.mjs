import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";

const ALLOWED_TAGS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "br",
  "hr",
  "strong",
  "b",
  "em",
  "i",
  "del",
  "s",
  "blockquote",
  "ul",
  "ol",
  "li",
  "code",
  "pre",
  "a",
];

const DROP_WITH_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
  "template",
  "form",
  "textarea",
  "input",
  "select",
  "button",
]);

const SUBCUTIS_SANITIZE_SCHEMA = {
  strip: Array.from(DROP_WITH_CONTENT_TAGS),
  clobberPrefix: "",
  tagNames: ALLOWED_TAGS,
  attributes: {
    a: ["href"],
  },
  protocols: {
    href: ["http", "https", "mailto"],
  },
};

function isSafeHref(rawHref) {
  if (typeof rawHref !== "string") return false;
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

function normalizeAnchorNode(node) {
  if (!node || typeof node !== "object") return;
  if (node.type === "element" && node.tagName === "a") {
    const props = node.properties || {};
    const href = typeof props.href === "string" ? props.href.trim() : "";
    if (!isSafeHref(href)) {
      node.properties = {};
    } else if (href.startsWith("http://") || href.startsWith("https://")) {
      node.properties = {
        href,
        rel: ["noopener", "noreferrer"],
        target: "_blank",
      };
    } else {
      node.properties = { href };
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      normalizeAnchorNode(child);
    }
  }
}

function rehypeNormalizeSubcutisLinks() {
  return (tree) => {
    normalizeAnchorNode(tree);
  };
}

const processor = unified()
  .use(rehypeParse, { fragment: true })
  .use(rehypeSanitize, SUBCUTIS_SANITIZE_SCHEMA)
  .use(rehypeNormalizeSubcutisLinks)
  .use(rehypeStringify, { allowDangerousHtml: false });

/**
 * 构建期 HTML5 AST 白名单净化器（unified + rehype-parse + rehype-sanitize）。
 * 严禁回退到正则清洗，杜绝嵌套标签/实体编码/属性逃逸导致的 mXSS。
 */
export function sanitizeSubcutisHtmlNode(html) {
  if (typeof html !== "string" || html.length === 0) return "";
  return String(processor.processSync(html));
}
