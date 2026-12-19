import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeError, logAuthEvent, logIdleDatabaseError } from "./serverLog";

const email = "someone@example.test";
const host = "ep-quiet-sky-123456-pooler.us-west-2.aws.neon.tech";

describe("server log redaction", () => {
  let error: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    error = vi.spyOn(console, "error").mockImplementation(() => {});
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    log = vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  const printed = () => [...error.mock.calls, ...warn.mock.calls, ...log.mock.calls].flat().map(String).join("\n");

  it("keeps only an error's type and code", () => {
    const failure = Object.assign(new Error(`connect ECONNREFUSED ${host}:5432 for ${email}`), { code: "ECONNREFUSED" });
    expect(describeError(failure)).toBe("Error (ECONNREFUSED)");
    expect(describeError(new TypeError(email))).toBe("TypeError");
    expect(describeError(Object.assign(new Error("x"), { code: email }))).toBe("Error");
    expect(describeError({ email })).toBeNull();
  });

  it("drops Better Auth's extra arguments", () => {
    const failure = Object.assign(new Error(`connect ECONNREFUSED ${host}`), { code: "ECONNREFUSED" });
    logAuthEvent("error", "INTERNAL_SERVER_ERROR", failure, { email, token: "abc123" });
    logAuthEvent("warn", "Invalid password");
    logAuthEvent("info", "Started");
    expect(error).toHaveBeenCalledWith("[Better Auth] ERROR: INTERNAL_SERVER_ERROR [Error (ECONNREFUSED)]");
    expect(warn).toHaveBeenCalledWith("[Better Auth] WARN: Invalid password");
    expect(log).toHaveBeenCalledWith("[Better Auth] INFO: Started");
    expect(printed()).not.toContain(email);
    expect(printed()).not.toContain(host);
    expect(printed()).not.toContain("abc123");
  });

  it("logs a dropped idle connection without the client details", () => {
    const failure = Object.assign(new Error("Connection terminated unexpectedly"), {
      client: { connectionParameters: { host, password: "hunter2" } },
    });
    logIdleDatabaseError(failure);
    expect(error).toHaveBeenCalledWith("An idle database connection closed; the next request reconnects. [Error]");
    expect(printed()).not.toContain(host);
    expect(printed()).not.toContain("hunter2");
  });
});
