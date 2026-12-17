import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "./safe-redirect";

describe("sanitizeRedirectPath", () => {
  it("allows valid relative paths", () => {
    expect(sanitizeRedirectPath("/places/new")).toBe("/places/new");
    expect(sanitizeRedirectPath("/admin/places?tab=pending")).toBe("/admin/places?tab=pending");
  });

  it("falls back on empty, protocol-relative, or external URLs", () => {
    expect(sanitizeRedirectPath(undefined)).toBe("/");
    expect(sanitizeRedirectPath(null)).toBe("/");
    expect(sanitizeRedirectPath("")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/");
  });
});
