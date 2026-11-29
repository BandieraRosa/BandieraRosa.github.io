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

test("Node 加密与浏览器 Web Crypto 解密完整互通，且净化危险 HTML", async () => {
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

test("口令不自动 trim 且区分大小写，错误口令必须拒绝解密", async () => {
  const vault = compilePrivateMarkdownDir(
    path.resolve("tests/fixtures/private-synthetic"),
  );
  const envelope = encryptVaultPayload(vault, " exact-pass ", TEST_ITERS);

  const ok = await decryptSubcutisEnvelope(envelope, " exact-pass ");
  assert.equal(ok.entries.length, 2);

  await assert.rejects(() => decryptSubcutisEnvelope(envelope, "exact-pass"));
  await assert.rejects(() => decryptSubcutisEnvelope(envelope, " EXACT-PASS "));
  await assert.rejects(() =>
    decryptSubcutisEnvelope(envelope, "wrong-passphrase"),
  );
});

test("篡改密文、AAD 绑定参数或协议版本必须被拒绝", async () => {
  const vault = compilePrivateMarkdownDir(
    path.resolve("tests/fixtures/private-synthetic"),
  );
  const envelope = encryptVaultPayload(vault, "strong-test-pass", TEST_ITERS);

  // 1. 篡改密文字节
  const tamperedCt = structuredClone(envelope);
  const ctBuf = Buffer.from(tamperedCt.ciphertext, "base64");
  ctBuf[0] ^= 0xff;
  tamperedCt.ciphertext = ctBuf.toString("base64");
  await assert.rejects(() =>
    decryptSubcutisEnvelope(tamperedCt, "strong-test-pass"),
  );

  // 2. 篡改 AAD 绑定的迭代次数（保持仍在合法范围内）
  const tamperedIter = structuredClone(envelope);
  tamperedIter.kdf.iterations = TEST_ITERS + 1;
  await assert.rejects(() =>
    decryptSubcutisEnvelope(tamperedIter, "strong-test-pass"),
  );

  // 3. 篡改版本或超出迭代下限
  const badVersion = structuredClone(envelope);
  badVersion.version = 2;
  await assert.rejects(
    () => decryptSubcutisEnvelope(badVersion, "strong-test-pass"),
    /不支持的协议版本/,
  );

  const weakIter = structuredClone(envelope);
  weakIter.kdf.iterations = 1000;
  await assert.rejects(
    () => decryptSubcutisEnvelope(weakIter, "strong-test-pass"),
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
