import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { lintMarkdownContent } from "../../scripts/lint-content.mjs";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function parseIsoUtcDate(val) {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return new Date(
      Date.UTC(val.getUTCFullYear(), val.getUTCMonth(), val.getUTCDate()),
    );
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!ISO_DATE_RE.test(trimmed)) {
      throw new Error(`日期必须为严格的 YYYY-MM-DD 格式`);
    }
    const [y, m, d] = trimmed.split("-").map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    if (
      parsed.getUTCFullYear() !== y ||
      parsed.getUTCMonth() !== m - 1 ||
      parsed.getUTCDate() !== d
    ) {
      throw new Error(`无效的日历日期`);
    }
    return parsed;
  }
  throw new Error("无效日期");
}

function formatDateDot(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

test("UTC 日期解析杜绝单数月份时区偏移并拒绝非法日期", () => {
  assert.equal(formatDateDot(parseIsoUtcDate("2025-07-26")), "2025.07.26");
  assert.equal(formatDateDot(parseIsoUtcDate("2025-07-27")), "2025.07.27");
  assert.throws(() => parseIsoUtcDate("2025-7-26"));
  assert.throws(() => parseIsoUtcDate("2025-02-30"));
});

test("content linter 拦截非严格日期、H1、首标题跳级、占位符和断链图片", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bandiera-lint-"));
  try {
    const badPost = [
      "---",
      'title: "[PLACEHOLDER] 测试"',
      'description: "desc"',
      'pubDate: "2025-7-26"',
      'category: "tech"',
      "draft: false",
      "---",
      "",
      "### 跳级标题",
      "",
      "![missing](./does-not-exist.png)",
      "",
      "```md",
      "# 代码块里的注释不算 H1",
      "```",
    ].join("\n");

    const errors = lintMarkdownContent({
      filePath: path.join(tmpDir, "index.md"),
      rawText: badPost,
      collection: "tech",
    });

    assert.ok(errors.some((e) => e.includes("YYYY-MM-DD")));
    assert.ok(errors.some((e) => e.includes("[PLACEHOLDER]")));
    assert.ok(errors.some((e) => e.includes("首个标题必须为 H2")));
    assert.ok(errors.some((e) => e.includes("does-not-exist.png")));
    assert.ok(!errors.some((e) => e.includes("禁止使用 H1")));

    const goodPost = [
      "---",
      'title: "正常文章"',
      'description: "desc"',
      'pubDate: "2025-07-26"',
      'category: "tech"',
      "draft: false",
      "---",
      "",
      "## 第一节",
      "",
      "### 小节",
    ].join("\n");
    assert.deepEqual(
      lintMarkdownContent({
        filePath: path.join(tmpDir, "good.md"),
        rawText: goodPost,
        collection: "tech",
      }),
      [],
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
