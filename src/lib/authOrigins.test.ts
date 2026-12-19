import { describe, expect, it } from "vitest";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { expo } from "@better-auth/expo";
import { authTrustedOrigins } from "./authOrigins";

describe("authTrustedOrigins", () => {
  it("lists the web app and the phone app in production", () => {
    expect(
      authTrustedOrigins("https://baselineplus.app/", "production"),
    ).toEqual(["https://baselineplus.app", "baselineplus://"]);
  });

  it("adds Expo development addresses only in development", () => {
    expect(
      authTrustedOrigins("http://localhost:3000", "development"),
    ).toContain("exp://");
    expect(authTrustedOrigins("http://localhost:3000", "test")).not.toContain(
      "exp://",
    );
    expect(
      authTrustedOrigins("http://localhost:3000", "production"),
    ).not.toContain("exp://");
  });
});

// A throwaway auth instance with the same origins and plugin as src/lib/auth.ts,
// so the origin rules can be checked without a database.
describe("cookie-carrying auth requests from the phone app", () => {
  const baseURL = "https://baselineplus.app";
  const auth = betterAuth({
    baseURL,
    secret: "test-secret-test-secret-test-secret-0123",
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
    trustedOrigins: authTrustedOrigins(baseURL, "production"),
    plugins: [expo()],
    emailAndPassword: { enabled: true },
    rateLimit: { enabled: false },
    // Better Auth skips origin checks under NODE_ENV=test unless told not to.
    advanced: { disableOriginCheck: false },
  });
  const signOut = (headers: Record<string, string>) =>
    auth.handler(
      new Request(baseURL + "/api/auth/sign-out", {
        method: "POST",
        headers: {
          cookie: "better-auth.session_token=x",
          "content-type": "application/json",
          ...headers,
        },
        body: "{}",
      }),
    );

  it("accepts the app's expo-origin header", async () => {
    expect((await signOut({ "expo-origin": "baselineplus://" })).status).toBe(
      200,
    );
  });

  it("accepts the web app", async () => {
    expect((await signOut({ origin: baseURL })).status).toBe(200);
  });

  it("refuses other apps, Expo Go in production, and other sites", async () => {
    expect((await signOut({ "expo-origin": "otherapp://" })).status).toBe(403);
    expect(
      (await signOut({ "expo-origin": "exp://192.168.1.20:8081" })).status,
    ).toBe(403);
    expect((await signOut({ origin: "https://evil.example" })).status).toBe(
      403,
    );
    // A browser always sends its real Origin, which wins over expo-origin.
    expect(
      (
        await signOut({
          origin: "https://evil.example",
          "expo-origin": "baselineplus://",
        })
      ).status,
    ).toBe(403);
  });

  it("refuses a request with cookies and no origin at all", async () => {
    expect((await signOut({})).status).toBe(403);
  });
});
