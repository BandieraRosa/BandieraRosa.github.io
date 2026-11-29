const ALLOWED_TAGS = new Set([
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
]);

const VOID_TAGS = new Set(["br", "hr"]);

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

function escapeHtmlText(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isSafeHref(rawHref: string): boolean {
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

/**
 * 纯函数白名单 HTML 净化器（兼容 Node 构建期与浏览器解密前双端校验）。
 * 仅允许安全文本与排版标签，剥离脚本、嵌入式框架、图片、外部资源、内联样式与事件属性。
 */
export function sanitizeSubcutisHtml(html: string): string {
  let cleaned = html;

  // 先移除危险标签及其内部全部文本
  for (const tag of DROP_WITH_CONTENT_TAGS) {
    const blockRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
    cleaned = cleaned.replace(blockRe, "");
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    cleaned = cleaned.replace(selfRe, "");
  }

  // 移除 HTML 注释
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, "");

  // 逐个过滤剩余标签，仅保留白名单标签与极简安全属性
  return cleaned.replace(
    /<\/?([a-zA-Z0-9-]+)([^>]*)>/g,
    (full, rawTagName: string, rawAttrs: string) => {
      const tag = rawTagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }
      const isClosing = full.startsWith("</");
      if (isClosing) {
        return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
      }
      if (VOID_TAGS.has(tag)) {
        return `<${tag} />`;
      }
      if (tag === "a") {
        const hrefMatch =
          rawAttrs.match(/\bhref\s*=\s*"([^"]*)"/i) ||
          rawAttrs.match(/\bhref\s*=\s*'([^']*)'/i) ||
          rawAttrs.match(/\bhref\s*=\s*([^\s>]+)/i);
        const hrefVal = hrefMatch ? hrefMatch[1] : "";
        if (!isSafeHref(hrefVal)) {
          return "<a>";
        }
        const safeHref = escapeHtmlText(hrefVal.trim());
        if (safeHref.startsWith("http://") || safeHref.startsWith("https://")) {
          return `<a href="${safeHref}" rel="noopener noreferrer" target="_blank">`;
        }
        return `<a href="${safeHref}">`;
      }
      return `<${tag}>`;
    },
  );
}
