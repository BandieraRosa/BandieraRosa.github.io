import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createEphemeralVaultFixture } from "../fixtures/synthetic-vault.mjs";

const vaultFixture = createEphemeralVaultFixture();

async function expectNoSeriousViolations(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const criticalOrSerious = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious",
  );
  expect(
    criticalOrSerious,
    `${label} 存在无障碍违例: ${JSON.stringify(criticalOrSerious, null, 2)}`,
  ).toEqual([]);
}

test("公开页面日夜双主题、静态分类与 Subcutis 无障碍 WCAG 2.2 AA 检验", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expectNoSeriousViolations(page, "首页 Day");

  await page.locator("#theme-toggle-desktop").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  await expectNoSeriousViolations(page, "首页 Night");

  await page.locator("#theme-toggle-desktop").click();
  await page.goto("/projects/");
  await expectNoSeriousViolations(page, "项目索引");

  await page.goto("/blog/");
  await expectNoSeriousViolations(page, "博客索引");

  const firstPostHref = await page
    .locator("#blog-posts-list article h2 a")
    .first()
    .getAttribute("href");
  expect(firstPostHref).toBeTruthy();

  await page.goto("/blog/tech/");
  await expectNoSeriousViolations(page, "技术分类索引");

  await page.goto(firstPostHref);
  await expectNoSeriousViolations(page, "技术文章详情");

  await page.goto("/search/");
  await expectNoSeriousViolations(page, "搜索页");

  await vaultFixture.mount(page);
  await page.goto("/suture/");
  await expectNoSeriousViolations(page, "门禁页 Suture");

  await page.locator("#suture-passphrase").fill(vaultFixture.passphrase);
  await page.locator("#suture-submit").click();
  await expect(page.locator("#subcutis-vault-root")).toBeVisible({
    timeout: 15_000,
  });
  await expectNoSeriousViolations(page, "Subcutis 解锁索引");
});
