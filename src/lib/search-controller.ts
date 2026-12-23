import { runArchiveSearch } from "./pagefind-client";

export interface SearchControllerOptions {
  input: HTMLInputElement;
  resultsEl: HTMLElement;
  statusEl: HTMLElement;
  clearBtn?: HTMLButtonElement | null;
  limit?: number;
  debounceMs?: number;
  syncUrlQuery?: boolean;
  idleMessage?: string;
  resultHeadingTag?: "div" | "h2";
  resultItemClass?: string;
  resultTitleClass?: string;
  resultExcerptClass?: string;
  unavailableMessage?: string;
}

export interface SearchController {
  runNow: (rawQuery: string, updateHistory?: boolean) => Promise<void>;
  clear: (focusInput?: boolean) => void;
}

/**
 * 搜索弹窗与独立 /search/ 页共用的防抖、竞态安全 Pagefind 检索控制器。
 */
export function createSearchController(
  opts: SearchControllerOptions,
): SearchController {
  const {
    input,
    resultsEl,
    statusEl,
    clearBtn = null,
    limit = 15,
    debounceMs = 160,
    syncUrlQuery = false,
    idleMessage = "输入关键词开始检索公开内容。",
    resultHeadingTag = "div",
    resultItemClass = "py-3",
    resultTitleClass = "font-medium text-sm mb-1",
    resultExcerptClass = "text-xs text-[var(--text-muted)] leading-relaxed",
    unavailableMessage = "搜索索引尚未构建或暂不可用，请访问 /search/ 查看详情。",
  } = opts;

  let timer: number | undefined;
  let searchSeq = 0;

  const updateUrl = (query: string) => {
    if (!syncUrlQuery) return;
    const nextUrl = query
      ? `${window.location.pathname}?q=${encodeURIComponent(query)}`
      : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  };

  const runNow = async (rawQuery: string, updateHistory = syncUrlQuery) => {
    window.clearTimeout(timer);
    const query = rawQuery.trim();
    if (updateHistory) {
      updateUrl(query);
    }

    if (!query) {
      ++searchSeq;
      resultsEl.innerHTML = "";
      statusEl.textContent = idleMessage;
      return;
    }

    const seq = ++searchSeq;
    statusEl.textContent = "SEARCHING...";
    try {
      const items = await runArchiveSearch(query, limit);
      if (seq !== searchSeq) return;
      resultsEl.innerHTML = "";
      if (items.length === 0) {
        statusEl.textContent = "NO RESULTS — 未找到匹配的公开文章或项目。";
        return;
      }
      statusEl.textContent = `找到 ${items.length} 条匹配结果`;
      for (const item of items) {
        const li = document.createElement("li");
        li.className = resultItemClass;
        const a = document.createElement("a");
        a.href = item.url;
        a.className =
          "block no-underline text-[var(--text-primary)] hover:underline";
        const title = document.createElement(resultHeadingTag);
        title.className = resultTitleClass;
        title.textContent = item.title;
        const excerpt = document.createElement(
          resultHeadingTag === "h2" ? "p" : "div",
        );
        excerpt.className = resultExcerptClass;
        excerpt.innerHTML = item.excerptHtml;
        a.append(title, excerpt);
        li.appendChild(a);
        resultsEl.appendChild(li);
      }
    } catch {
      if (seq !== searchSeq) return;
      resultsEl.innerHTML = "";
      statusEl.textContent = unavailableMessage;
    }
  };

  const clear = (focusInput = true) => {
    window.clearTimeout(timer);
    ++searchSeq;
    input.value = "";
    resultsEl.innerHTML = "";
    statusEl.textContent = idleMessage;
    if (syncUrlQuery) {
      updateUrl("");
    }
    if (focusInput) {
      input.focus();
    }
  };

  input.addEventListener("input", () => {
    window.clearTimeout(timer);
    const query = input.value.trim();
    if (!query) {
      ++searchSeq;
      resultsEl.innerHTML = "";
      statusEl.textContent = idleMessage;
      if (syncUrlQuery) updateUrl("");
      return;
    }
    timer = window.setTimeout(() => {
      void runNow(query, syncUrlQuery);
    }, debounceMs);
  });

  clearBtn?.addEventListener("click", () => clear(true));

  return { runNow, clear };
}
