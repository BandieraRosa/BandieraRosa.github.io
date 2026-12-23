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

function appendSanitizedNode(source: Node, target: Node, doc: Document): void {
  if (source.nodeType === 3) {
    // TEXT_NODE
    target.appendChild(doc.createTextNode(source.nodeValue || ""));
    return;
  }
  if (source.nodeType !== 1) {
    // 丢弃注释、DOCTYPE、处理指令等非元素/文本节点
    return;
  }

  const el = source as Element;
  const tag = el.tagName.toLowerCase();

  if (DROP_WITH_CONTENT_TAGS.has(tag)) {
    return;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    // 非白名单容器标签直接解包其安全子节点，不保留原标签与任何属性
    for (const child of Array.from(el.childNodes)) {
      appendSanitizedNode(child, target, doc);
    }
    return;
  }

  const cleanEl = doc.createElement(tag);
  if (tag === "a") {
    const rawHref = el.getAttribute("href") || "";
    if (isSafeHref(rawHref)) {
      const safeHref = rawHref.trim();
      cleanEl.setAttribute("href", safeHref);
      if (safeHref.startsWith("http://") || safeHref.startsWith("https://")) {
        cleanEl.setAttribute("rel", "noopener noreferrer");
        cleanEl.setAttribute("target", "_blank");
      }
    }
  }

  if (tag !== "br" && tag !== "hr") {
    for (const child of Array.from(el.childNodes)) {
      appendSanitizedNode(child, cleanEl, doc);
    }
  }

  target.appendChild(cleanEl);
}

/**
 * 浏览器原生 HTML5 DOMParser 白名单净化器（零正则、与浏览器解析器 100% 同构）。
 * 仅允许安全文本与排版标签，剥离脚本、嵌入式框架、图片、外部资源、内联样式与事件属性。
 */
export function sanitizeSubcutisHtml(html: string): string {
  if (!html) return "";
  if (typeof DOMParser === "undefined" || typeof document === "undefined") {
    throw new Error("DOM_PARSER_UNAVAILABLE");
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, "text/html");
  const container = document.createElement("div");

  for (const child of Array.from(parsed.body.childNodes)) {
    appendSanitizedNode(child, container, document);
  }

  return container.innerHTML;
}
