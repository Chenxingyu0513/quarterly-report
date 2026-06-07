import { expect, test } from "@playwright/test";

test.describe("Vercel static public archive", () => {
  test("serves the archive index and final report", async ({ page }) => {
    await page.goto("/reports/");
    await expect(page.getByRole("heading", { name: "季度汇报归档" })).toBeVisible();
    await page.getByRole("link", { name: "2026年第一季度" }).click();

    await expect(page.getByRole("heading", { name: "2026年第一季度 抄收质量汇报" })).toBeVisible();
    await expect(page.locator(".stat-card").filter({ hasText: "已量化" })).toContainText("14");
    await expect(page.locator(".stat-card").filter({ hasText: "无法量化" })).toContainText("7");
    await expect(page.locator(".stat-card").filter({ hasText: "不涉及水量" })).toContainText("2");
    await expect(page.locator(".photo-grid img")).toHaveCount(72);
  });

  test("serves static image and PDF assets", async ({ request }) => {
    const image = await request.get("/archive-data/2026-q1/images/1-0.jpg");
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toContain("image/jpeg");

    const pdf = await request.get("/archive-data/2026-q1/report.pdf");
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect((await pdf.body()).byteLength).toBeGreaterThan(10 * 1024 * 1024);
  });

  test("does not expose workstation pages or APIs", async ({ request }) => {
    expect((await request.get("/api/workstation/status")).status()).toBe(404);
    expect((await request.get("/login/")).status()).toBe(404);
    expect((await request.get("/settings/")).status()).toBe(404);
  });

  test("keeps report usable on a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/reports/2026-q1/");
    await expect(page.getByRole("heading", { name: "2026年第一季度 抄收质量汇报" })).toBeVisible();
    await expect(page.getByRole("link", { name: "下载 PDF" })).toBeVisible();
  });
});
