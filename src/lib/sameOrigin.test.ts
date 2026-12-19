import { describe, expect, it } from "vitest";
import { appOrigins, isCrossSiteRequest } from "./sameOrigin";

const trusted = ["https://baselineplus.app"];
const req = (headers: Record<string, string>) =>
  new Request("https://baselineplus.app/api/metrics", { method: "POST", headers });

describe("appOrigins", () => {
  it("uses BETTER_AUTH_URL, then NEXT_PUBLIC_APP_URL, then localhost", () => {
    expect(appOrigins({ BETTER_AUTH_URL: "https://baselineplus.app/" })).toEqual(["https://baselineplus.app", "baselineplus://"]);
    expect(appOrigins({ NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3317" })).toEqual(["http://127.0.0.1:3317", "baselineplus://"]);
    expect(appOrigins({})).toEqual(["http://localhost:3000", "baselineplus://"]);
    expect(appOrigins({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "b.vercel.app", VERCEL_URL: "d.vercel.app" })).toEqual([
      "https://b.vercel.app",
      "https://d.vercel.app",
      "baselineplus://",
    ]);
  });
});

describe("isCrossSiteRequest", () => {
  it("allows the app's own pages", () => {
    expect(isCrossSiteRequest(req({ origin: "https://baselineplus.app", "sec-fetch-site": "same-origin" }), trusted)).toBe(false);
  });

  it("allows the same host the request was sent to", () => {
    expect(isCrossSiteRequest(req({ origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" }), trusted)).toBe(false);
  });

  it("allows non-browser clients that send no Origin", () => {
    expect(isCrossSiteRequest(req({}), trusted)).toBe(false);
  });

  it.each([
    [{ origin: "https://evil.example" }],
    [{ origin: "https://evil.example", host: "baselineplus.app" }],
    [{ origin: "null" }],
    [{ origin: "not a url", host: "baselineplus.app" }],
    [{ "sec-fetch-site": "cross-site" }],
    [{ "sec-fetch-site": "same-site", origin: "https://www.baselineplus.app" }],
  ])("refuses %o", (headers) => {
    expect(isCrossSiteRequest(req(headers), trusted)).toBe(true);
  });
});
