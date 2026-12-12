import { describe, expect, it } from "vitest";
import { applySecurityHeaders, buildCsp, isSafeRedirectPath } from "./security";

describe("security headers", () => {
  it("builds CSP with frame-ancestors 'none' and strict directives", () => {
    const csp = buildCsp();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("https://www.openstreetmap.org");
  });

  it("applies X-Frame-Options, CSP, and hardening headers while stripping x-powered-by", () => {
    const raw = new Response("ok", { headers: { "x-powered-by": "Express" } });
    const secured = applySecurityHeaders(raw, new Request("https://www.abutaha.com/"));

    expect(secured.headers.get("X-Frame-Options")).toBe("DENY");
    expect(secured.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(secured.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(secured.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(secured.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(secured.headers.get("Strict-Transport-Security")).toContain("max-age=31536000");
    expect(secured.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(secured.headers.get("x-powered-by")).toBeNull();
  });

  it("adds no-store and noindex headers on /admin routes", () => {
    const secured = applySecurityHeaders(
      new Response("admin"),
      new Request("https://www.abutaha.com/admin/orders"),
    );

    expect(secured.headers.get("Cache-Control")).toBe("no-store, private");
    expect(secured.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
});

describe("isSafeRedirectPath", () => {
  it("allows safe relative internal paths", () => {
    expect(isSafeRedirectPath("/")).toBe(true);
    expect(isSafeRedirectPath("/admin/orders")).toBe(true);
    expect(isSafeRedirectPath("/products?cat=kunafa")).toBe(true);
  });

  it("blocks open redirect attempts", () => {
    expect(isSafeRedirectPath("")).toBe(false);
    expect(isSafeRedirectPath("//evil.com")).toBe(false);
    expect(isSafeRedirectPath("/\\evil.com")).toBe(false);
    expect(isSafeRedirectPath("https://evil.com")).toBe(false);
    expect(isSafeRedirectPath("javascript:alert(1)")).toBe(false);
  });
});
