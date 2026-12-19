import { describe, expect, it } from "vitest";
import { appBaseUrl, previewOrigins } from "./appUrl";

describe("appBaseUrl", () => {
  it("prefers the configured address", () => {
    expect(appBaseUrl({ BETTER_AUTH_URL: "https://baselineplus.app/", VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "x.vercel.app" }))
      .toBe("https://baselineplus.app");
    expect(appBaseUrl({ NEXT_PUBLIC_APP_URL: "http://localhost:3000" })).toBe("http://localhost:3000");
  });

  it("uses the branch address on a preview deployment", () => {
    expect(appBaseUrl({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "b.vercel.app", VERCEL_URL: "d.vercel.app" }))
      .toBe("https://b.vercel.app");
    expect(appBaseUrl({ VERCEL_ENV: "preview", VERCEL_URL: "d.vercel.app" })).toBe("https://d.vercel.app");
  });

  it("never guesses an address in production", () => {
    expect(appBaseUrl({ VERCEL_ENV: "production", VERCEL_URL: "d.vercel.app" })).toBeUndefined();
    expect(appBaseUrl({})).toBeUndefined();
  });
});

describe("previewOrigins", () => {
  it("lists both preview addresses", () => {
    expect(previewOrigins({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "b.vercel.app", VERCEL_URL: "d.vercel.app" }))
      .toEqual(["https://b.vercel.app", "https://d.vercel.app"]);
  });

  it("is empty outside previews", () => {
    expect(previewOrigins({ VERCEL_ENV: "production", VERCEL_URL: "d.vercel.app" })).toEqual([]);
    expect(previewOrigins({})).toEqual([]);
  });
});
