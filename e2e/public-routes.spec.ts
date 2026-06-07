import { test, expect } from "@playwright/test";

test.describe("Public Routes", () => {
  test("GET /reports returns archive page", async ({ page }) => {
    const response = await page.goto("/reports");
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1, h2, [role='heading']").first()).toBeVisible();
  });

  test("GET /login returns login page", async ({ page }) => {
    const response = await page.goto("/login");
    expect(response?.status()).toBe(200);
    await expect(page.locator("input[type='password'], input[placeholder*='口令'], input[placeholder*='密码']").first()).toBeVisible();
  });

  test("GET /api/health returns healthy status", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const json = await response.json();
    expect(json).toHaveProperty("status", "healthy");
    expect(json).toHaveProperty("checks");
  });

  test("GET /api/reports returns report list", async ({ request }) => {
    const response = await request.get("/api/reports");
    expect(response.status()).toBe(200);
    const json = await response.json();
    expect(Array.isArray(json.reports || json)).toBe(true);
  });
});
