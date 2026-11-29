import crypto from "node:crypto";
import path from "node:path";
import {
  compilePrivateMarkdownDir,
  encryptVaultPayload,
} from "../../scripts/encrypt-subcutis.mjs";

/**
 * 构建仅在测试运行期存在于内存中的临时 Subcutis 密文夹具。
 * 既能验证真实 AES-GCM / PBKDF2 与 Web Crypto 端到端解密流程，也不把站点约定口令写入仓库或测试源码。
 */
export function createEphemeralVaultFixture() {
  const passphrase = `synthetic-${crypto.randomBytes(12).toString("hex")}`;
  const vault = compilePrivateMarkdownDir(
    path.resolve("tests/fixtures/private-synthetic"),
  );
  const envelopeJson = JSON.stringify(encryptVaultPayload(vault, passphrase));

  return {
    passphrase,
    /**
     * @param {import('@playwright/test').Page} page
     */
    async mount(page) {
      await page.route("**/subcutis-vault.enc.json", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json; charset=utf-8",
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
          body: envelopeJson,
        }),
      );
    },
  };
}
