import { afterEach, describe, expect, it, vi } from "vitest";
import { QuickCheckInSaver, type SaveStatus } from "./quickCheckInSaver";

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const setup = (saved: ConstructorParameters<typeof QuickCheckInSaver>[1] = null) => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const states: SaveStatus[] = [];
  const saver = new QuickCheckInSaver("2026-12-21", saved, (s) => states.push(s));
  const sent = (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body);
  return { fetchMock, saver, states, sent };
};
afterEach(() => vi.unstubAllGlobals());

describe("QuickCheckInSaver", () => {
  it("creates the day, then edits it with the new revision", async () => {
    const { fetchMock, saver, sent, states } = setup();
    fetchMock.mockResolvedValueOnce(reply(201, { revision: "r1" })).mockResolvedValueOnce(reply(200, { revision: "r2" }));
    await saver.save("energy", 4);
    await saver.save("flare", false);
    expect(sent(0)).toEqual({ answers: { energy: 4 } });
    expect(sent(1)).toEqual({ answers: { flare: false }, revision: "r1" });
    expect(states.at(-1)).toEqual({ state: "saved" });
  });

  it("groups taps made while a save is running", async () => {
    const { fetchMock, saver, sent } = setup();
    let finish: (response: Response) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (finish = resolve))).mockResolvedValueOnce(reply(200, { revision: "r2" }));
    const first = saver.save("energy", 4);
    void saver.save("dizzy", 1);
    void saver.save("dizzy", 2);
    finish(reply(201, { revision: "r1" }));
    await first;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sent(1)).toEqual({ answers: { dizzy: 2 }, revision: "r1" });
  });

  it("removes the day when the last answer is untapped", async () => {
    const { fetchMock, saver } = setup({ date: "2026-12-21", revision: "r 1", updatedAt: "2026-12-21T09:00:00.000Z", answers: { energy: { kind: "score", score: 3 } } });
    fetchMock.mockResolvedValueOnce(reply(200, { cleared: true })).mockResolvedValueOnce(reply(201, { revision: "r2" }));
    await saver.save("energy", null);
    expect(fetchMock.mock.calls[0]).toEqual(["/api/check-ins/2026-12-21?revision=r%201", { method: "DELETE" }]);
    await saver.save("energy", 2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ answers: { energy: 2 } });
  });

  it("keeps answers it doesn't show instead of removing the day", async () => {
    const { fetchMock, saver, sent } = setup({
      date: "2026-12-21",
      revision: "r1", updatedAt: "2026-12-21T09:00:00.000Z",
      answers: { energy: { kind: "score", score: 3 }, notes: { kind: "notes", tags: [], note: "hot day" } },
    });
    fetchMock.mockResolvedValueOnce(reply(200, { revision: "r2" }));
    await saver.save("energy", null);
    expect(sent(0)).toEqual({ answers: { energy: null }, revision: "r1" });
  });

  it("reads the day again once when it changed somewhere else", async () => {
    const { fetchMock, saver, sent, states } = setup();
    fetchMock
      .mockResolvedValueOnce(reply(409, { error: "A check-in already exists." }))
      .mockResolvedValueOnce(reply(200, { checkIn: { date: "2026-12-21", revision: "other", answers: { notes: {} } } }))
      .mockResolvedValueOnce(reply(200, { revision: "r3" }));
    await saver.save("energy", 5);
    expect(sent(2)).toEqual({ answers: { energy: 5 }, revision: "other" });
    expect(states.at(-1)).toEqual({ state: "saved" });
  });

  it("keeps failed taps for Try again", async () => {
    const { fetchMock, saver, sent, states } = setup();
    fetchMock.mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(201, { revision: "r1" }));
    await saver.save("energy", 5);
    expect(states.at(-1)?.state).toBe("error");
    await saver.flush();
    expect(sent(1)).toEqual({ answers: { energy: 5 } });
    expect(states.at(-1)).toEqual({ state: "saved" });
  });
});
