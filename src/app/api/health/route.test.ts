import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.fn();
const getDatabasePoolMock = vi.fn(() => ({ query: queryMock }));

vi.mock("@/lib/database", () => ({
  getDatabasePool: () => getDatabasePoolMock(),
}));

const { GET } = await import("./route");

describe("GET /api/health", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    queryMock.mockReset();
    getDatabasePoolMock.mockClear();
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("reports ok when the database answers", async () => {
    queryMock.mockResolvedValue({ rows: [{ "?column?": 1 }] });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "ok", checks: { database: "ok" }, release: "local" });
    expect(queryMock).toHaveBeenCalledWith("SELECT 1");
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("names the deployed commit when Vercel provides one", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "c8d72d2a1b2c3d4e5f");
    queryMock.mockResolvedValue({ rows: [] });
    expect((await (await GET()).json()).release).toBe("c8d72d2");
  });

  it("returns 503 without the error detail when the database fails", async () => {
    const secretUrl = "postgresql://owner:hunter2@db.example.test/baseline";
    queryMock.mockRejectedValue(new Error(`connect ECONNREFUSED ${secretUrl}`));
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(JSON.parse(body)).toMatchObject({ status: "unavailable", checks: { database: "unavailable" } });
    expect(body).not.toContain("hunter2");
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0]).toEqual(["Health check: the database is unreachable."]);
  });

  it("returns 503 when the database is not configured", async () => {
    getDatabasePoolMock.mockImplementationOnce(() => {
      throw new Error("DATABASE_URL is not configured.");
    });
    expect((await GET()).status).toBe(503);
  });

  it("gives up on a database that does not answer", async () => {
    vi.useFakeTimers();
    queryMock.mockReturnValue(new Promise(() => {}));
    const pending = GET();
    await vi.advanceTimersByTimeAsync(3000);
    expect((await pending).status).toBe(503);
  });
});
