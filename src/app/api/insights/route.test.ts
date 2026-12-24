import { beforeEach, expect, it, vi } from "vitest";
import { NO_ANALYSES } from "@/lib/analysis/analyses";

const session = vi.fn();
const readInput = vi.fn();
vi.mock("@/lib/auth-session", () => ({ getRequestSession: (headers: Headers) => session(headers) }));
vi.mock("@/lib/analysis/analysisResults", () => ({
  readAnalysisInput: (owner: string) => readInput(owner),
  readAnalyses: async () => NO_ANALYSES,
}));
const { GET } = await import("./route");
const request = () => new Request("http://localhost/api/insights");

beforeEach(() => {
  session.mockReset().mockResolvedValue({ user: { id: "user-1" } });
  readInput.mockReset().mockResolvedValue({ metrics: [], checkIns: [], vitals: [] });
});

it("returns the signed-in person's results, uncached", async () => {
  readInput.mockResolvedValueOnce({
    metrics: [],
    vitals: [],
    checkIns: [{ date: "2026-12-20", checkIn: { energy: 3, soreness: null, symptoms: [{ label: "Crash today", kind: "yes_no", value: false }] } }],
  });
  const response = await GET(request());
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({
    asOf: "2026-12-20",
    ...NO_ANALYSES,
    tracksCrashes: true,
    evidence: {
      afterTraining: expect.arrayContaining([expect.objectContaining({ id: "delayed-symptoms", link: "/research#delayed-symptoms" })]),
      linesUp: expect.arrayContaining([expect.objectContaining({ id: "morning-readings" })]),
      flares: expect.arrayContaining([expect.objectContaining({ id: "warnings-are-often-wrong" })]),
      sameEffort: expect.arrayContaining([expect.objectContaining({ id: "heart-rate-varies" })]),
    },
    needs: { checkInDays: 28, biggerDays: 6, sessionsPerGroup: 4, usualDays: 10, pastFlares: 5 },
  });
  expect(readInput).toHaveBeenCalledWith("user-1");
});

it("answers for someone with no check-ins", async () => {
  expect(await (await GET(request())).json()).toMatchObject({ asOf: null, tracksCrashes: false });
});

it("needs a session, and says when the records can't be read", async () => {
  session.mockResolvedValueOnce(null);
  expect((await GET(request())).status).toBe(401);
  expect(readInput).not.toHaveBeenCalled();
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  readInput.mockRejectedValueOnce(new Error("down"));
  expect((await GET(request())).status).toBe(503);
});
