import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { execFileSync } from "node:child_process";
import esbuild from "esbuild";
import {
  compilePrivateMarkdownDir,
  encryptVaultPayload,
} from "../../scripts/encrypt-subcutis.mjs";
import { sanitizeSubcutisHtmlNode } from "../../scripts/lib/subcutis-sanitize-node.mjs";

if (!globalThis.crypto) {
  globalThis.crypto = webcrypto;
}
Object.defineProperty(globalThis, "isSecureContext", {
  value: true,
  configurable: true,
});

// 使用 esbuild 内存编译浏览器端 TypeScript 模块，确保测试覆盖真实前端源码
const built = esbuild.buildSync({
  entryPoints: [path.resolve("src/components/subcutis/crypto.ts")],
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
});
const cryptoModUrl = `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString("base64")}`;
const { decryptSubcutisEnvelope } = await import(cryptoModUrl);

const TEST_ITERS = 100_000;

test("Node 加密与浏览器 Web Crypto 解密完整互通，且 AST 白名单净化危险 HTML", async () => {
  const vault = compilePrivateMarkdownDir(
    path.resolve("tests/fixtures/private-synthetic"),
  );
  assert.equal(vault.entries.length, 2);
  assert.equal(vault.entries[0].id, "entry-01");

  // 白名单净化应剔除 <script>、<iframe> 与 javascript: 链接，保留安全 https 链接
  assert.ok(!vault.entries[0].html.includes("<script"));
  assert.ok(!vault.entries[0].html.includes("__XSS_PROBE"));
  assert.ok(!vault.entries[0].html.includes("<iframe"));
  assert.ok(!vault.entries[0].html.includes("javascript:"));
  assert.ok(vault.entries[0].html.includes("https://www.metmuseum.org/"));

  const envelope = encryptVaultPayload(
    vault,
    "PassPhrase With Spaces! 2026",
    TEST_ITERS,
  );
  const decrypted = await decryptSubcutisEnvelope(
    envelope,
    "PassPhrase With Spaces! 2026",
    { sanitizeHtml: sanitizeSubcutisHtmlNode },
  );

  assert.equal(decrypted.entries.length, 2);
  assert.equal(
    decrypted.entries[0].title,
    "SYNTHETIC TEST ENTRY I — 合成测试篇目",
  );
  assert.ok(
    decrypted.entries[0].html.includes("SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4"),
  );
});

test("HTML5 AST 净化器拦截嵌套标签、实体编码与属性逃逸 XSS/mXSS 向量", () => {
  const vectors = [
    '<scr<script>ipt>alert(1)</script>',
    '<a href="&#x6a;avascript:alert(1)">x</a>',
    '<img src=x onerror=alert(1)>',
    '<svg/onload=alert(1)>',
    '<a title=">" href="javascript:alert(1)">y</a>',
    '<style>body{display:none}</style><p>safe</p>',
  ];

  const out = vectors.map((v) => sanitizeSubcutisHtmlNode(v));
  // HTML5 解析器将 <scr<script>ipt>...</script> 视为未知标签与闭合脚本标签并剥离，仅剩纯文本无任何标签
  assert.ok(!out[0].includes("<script") && !out[0].includes("<"));
  assert.ok(!out[1].toLowerCase().includes("javascript:"));
  assert.ok(!out[2].includes("<img") && !out[2].includes("onerror"));
  assert.ok(!out[3].includes("<svg") && !out[3].includes("onload"));
  assert.ok(!out[4].toLowerCase().includes("javascript:") && !out[4].includes("title="));
  assert.ok(!out[5].includes("<style") && out[5].includes("<p>safe</p>"));
});

test("口令不自动 trim 且区分大小写，错误口令必须拒绝解密", async () => {
  const vault = compilePrivateMarkdownDir(
    path.resolve("tests/fixtures/private-synthetic"),
  );
  const envelope = encryptVaultPayload(vault, " exact-pass ", TEST_ITERS);

  const ok = await decryptSubcutisEnvelope(envelope, " exact-pass ", {
    sanitizeHtml: sanitizeSubcutisHtmlNode,
  });
  assert.equal(ok.entries.length, 2);

  await assert.rejects(() =>
    decryptSubcutisEnvelope(envelope, "exact-pass", {
      sanitizeHtml: sanitizeSubcutisHtmlNode,
    }),
  );
  await assert.rejects(() =>
    decryptSubcutisEnvelope(envelope, " EXACT-PASS ", {
      sanitizeHtml: sanitizeSubcutisHtmlNode,
    }),
  );
  await assert.rejects(() =>
    decryptSubcutisEnvelope(envelope, "wrong-passphrase", {
      sanitizeHtml: sanitizeSubcutisHtmlNode,
    }),
  );
});

test("篡改密文、AAD 绑定参数或协议版本必须被拒绝", async () => {
  const vault = compilePrivateMarkdownDir(
    path.resolve("tests/fixtures/private-synthetic"),
  );
  const envelope = encryptVaultPayload(vault, "strong-test-pass", TEST_ITERS);

  const tamperedCt = structuredClone(envelope);
  const ctBuf = Buffer.from(tamperedCt.ciphertext, "base64");
  ctBuf[0] ^= 0xff;
  tamperedCt.ciphertext = ctBuf.toString("base64");
  await assert.rejects(() =>
    decryptSubcutisEnvelope(tamperedCt, "strong-test-pass", {
      sanitizeHtml: sanitizeSubcutisHtmlNode,
    }),
  );

  const tamperedIter = structuredClone(envelope);
  tamperedIter.kdf.iterations = TEST_ITERS + 1;
  await assert.rejects(() =>
    decryptSubcutisEnvelope(tamperedIter, "strong-test-pass", {
      sanitizeHtml: sanitizeSubcutisHtmlNode,
    }),
  );

  const badVersion = structuredClone(envelope);
  badVersion.version = 2;
  await assert.rejects(
    () =>
      decryptSubcutisEnvelope(badVersion, "strong-test-pass", {
        sanitizeHtml: sanitizeSubcutisHtmlNode,
      }),
    /不支持的协议版本/,
  );

  const weakIter = structuredClone(envelope);
  weakIter.kdf.iterations = 1000;
  await assert.rejects(
    () =>
      decryptSubcutisEnvelope(weakIter, "strong-test-pass", {
        sanitizeHtml: sanitizeSubcutisHtmlNode,
      }),
    /超出安全边界/,
  );
});

test("私密源目录禁止 MDX，CLI 禁止命令行传入口令", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "subcutis-mdx-check-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "bad.mdx"),
      '---\ntitle: "x"\ndate: 2026-11-25\n---\nhi',
    );
    assert.throws(() => compilePrivateMarkdownDir(tmpDir), /禁止使用 MDX/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  assert.throws(() => {
    execFileSync(
      process.execPath,
      ["scripts/encrypt-subcutis.mjs", "--passphrase=leak"],
      { stdio: "pipe" },
    );
  });
});
