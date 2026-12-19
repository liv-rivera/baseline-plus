import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

async function headerMap() {
  const rules = (await nextConfig.headers?.()) ?? [];
  const all = rules.find((rule) => rule.source === "/:path*");
  return new Map(all?.headers.map((h) => [h.key.toLowerCase(), h.value]));
}

describe("security headers", () => {
  it("applies to every route", async () => {
    const headers = await headerMap();
    expect(headers.get("strict-transport-security")).toMatch(/max-age=\d{8}/);
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("geolocation=()");
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("keeps the content security policy tight", async () => {
    const csp = (await headerMap()).get("content-security-policy") ?? "";
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "img-src 'self' blob: data:",
    ]) {
      expect(csp).toContain(directive);
    }
    expect(csp).not.toMatch(/\*(?!\.)/);
    expect(csp).not.toContain("unsafe-eval");
  });
});
