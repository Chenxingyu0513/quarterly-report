import { describe, it, expect, beforeEach } from "vitest";
import { generateAuthCookieValue } from "@/lib/auth";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("NODE_ENV", "test");
});

describe("generateAuthCookieValue", () => {
  it("returns null when WORKSTATION_PASSWORD is not set", () => {
    vi.stubEnv("WORKSTATION_PASSWORD", "");
    expect(generateAuthCookieValue()).toBeNull();
  });

  it("returns a cookie value with timestamp and signature when password is set", () => {
    vi.stubEnv("WORKSTATION_PASSWORD", "test-password-123");
    const result = generateAuthCookieValue();
    expect(result).not.toBeNull();
    expect(result).toMatch(/^\d+\|[a-f0-9]+$/);
  });

  it("throws in production when AUTH_SECRET is missing", () => {
    vi.stubEnv("WORKSTATION_PASSWORD", "test-password");
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => generateAuthCookieValue()).toThrow(
      "AUTH_SECRET 未配置",
    );
  });

  it("uses AUTH_SECRET when provided in production", () => {
    vi.stubEnv("WORKSTATION_PASSWORD", "test-password");
    vi.stubEnv("AUTH_SECRET", "custom-secret");
    vi.stubEnv("NODE_ENV", "production");
    const result = generateAuthCookieValue();
    expect(result).toMatch(/^\d+\|[a-f0-9]+$/);
  });
});
