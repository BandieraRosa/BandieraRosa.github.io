/**
 * 构建期 rehype 插件：紧随 Astro 内置 Shiki 高亮之后执行，
 * 直接输出带语言标签与 COPY 按钮的静态 HTML，消除客户端 DOM 重写造成的 CLS，并同时覆盖文章页与项目页。
 */
export function rehypeCodeBlockWrapper() {
  return (tree) => {
    visitAndWrap(tree, null);
  };
}

function getClassList(node) {
  const cls = node?.properties?.className;
  if (Array.isArray(cls)) return cls;
  if (typeof cls === "string") return cls.split(/\s+/).filter(Boolean);
  return [];
}

function visitAndWrap(node, parent) {
  if (!node || !Array.isArray(node.children)) return;
  const parentClasses = getClassList(parent);
  const alreadyWrapped = parentClasses.includes("code-block-wrapper");

  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (
      child &&
      child.type === "element" &&
      child.tagName === "pre" &&
      getClassList(child).includes("astro-code") &&
      !alreadyWrapped
    ) {
      const rawLang =
        child.properties?.dataLanguage ??
        child.properties?.["data-language"] ??
        "text";
      const lang = String(rawLang || "text");
      node.children[i] = {
        type: "element",
        tagName: "div",
        properties: { className: ["code-block-wrapper"] },
        children: [
          {
            type: "element",
            tagName: "div",
            properties: { className: ["code-block-header"] },
            children: [
              {
                type: "element",
                tagName: "span",
                properties: {},
                children: [{ type: "text", value: lang }],
              },
              {
                type: "element",
                tagName: "button",
                properties: {
                  type: "button",
                  className: [
                    "nav-item-button",
                    "min-h-[28px]",
                    "text-xs",
                    "px-2",
                    "py-0.5",
                    "border",
                    "border-[var(--border-hairline)]",
                  ],
                  "data-copy-code": "",
                  "aria-label": `COPY ${lang} 代码块`,
                },
                children: [{ type: "text", value: "COPY" }],
              },
            ],
          },
          child,
        ],
      };
      continue;
    }
    visitAndWrap(child, node);
  }
}
