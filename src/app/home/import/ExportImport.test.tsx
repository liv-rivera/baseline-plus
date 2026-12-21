import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ExportImport } from "./ExportImport";
import { garminSource, ouraSource, stravaSource } from "./exportSources";

const fixture = (name: string) => readFileSync(path.join(__dirname, "..", "..", "..", "test", "fixtures", name), "utf8");
const ouraFiles = () =>
  ["dailyactivity.csv", "sleepmodel.csv", "session.csv"].map((name) => new File([fixture(`oura/${name}`)], name, { type: "text/csv" }));

afterEach(() => {
  vi.unstubAllGlobals();
});

const setup = (source = ouraSource, savedDates: string[] = []) => {
  const onImported = vi.fn();
  render(
    <ExportImport
      source={source}
      ownerId="user-1"
      ownerEmail="owner@example.test"
      savedDates={new Set(savedDates)}
      disabled={false}
      onImported={onImported}
    />,
  );
  return { onImported, user: userEvent.setup() };
};

it("shows how to get the export, then previews the days it found", async () => {
  const { user } = setup(ouraSource, ["2026-11-18"]);
  expect(screen.getByRole("heading", { name: "Import from Oura" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "membership.ouraring.com" })).toHaveAttribute("href", "https://membership.ouraring.com");

  await user.upload(screen.getByLabelText("Oura export file"), ouraFiles());

  expect(await screen.findByText(/1 new day for owner@example.test/)).toHaveTextContent(
    "1 day already saved: blanks on those will be filled in. HRV or resting heart rate for 2 days.",
  );
  expect(screen.getByText(/the ring probably wasn't worn/)).toBeInTheDocument();
  const rows = screen.getAllByRole("row");
  expect(within(rows[1]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "2026-11-20", "7,210", "356", "390", "—", "",
  ]);
  expect(within(rows[2]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "2026-11-18", "10,240", "530", "446", "17", "2 sessions, already saved",
  ]);
});

it.each([garminSource, stravaSource, ouraSource])("shows a four-step picture guide for $name", (source) => {
  setup(source);
  const guide = screen.getByRole("region", { name: source.guide.title });
  expect(within(guide).getAllByRole("listitem")).toHaveLength(4);
  const pictures = within(guide).getAllByRole("img");
  expect(pictures).toHaveLength(4);
  for (const picture of pictures) expect(picture).toHaveAccessibleName();
});

it("sends the days with the fill option and the heart readings with the source", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ inserted: 1, filled: ["2026-11-18"], skipped: [] }), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ saved: 2 }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  const { user, onImported } = setup(ouraSource, ["2026-11-18"]);
  await user.upload(screen.getByLabelText("Oura export file"), ouraFiles());
  await user.click(await screen.findByRole("button", { name: "Add days" }));

  expect(await screen.findByRole("status")).toHaveTextContent(
    "Added 1 day from Oura. Filled in blanks on 1 saved day. Saved HRV or resting heart rate for 2 days.",
  );
  expect(onImported).toHaveBeenCalled();
  const [metricsUrl, metricsInit] = fetchMock.mock.calls[0];
  expect(metricsUrl).toBe("/api/metrics?existing=fill");
  const sent = JSON.parse(metricsInit.body);
  expect(sent).toHaveLength(2);
  expect(sent[0]).toMatchObject({ date: "2026-11-18", source: "oura", restMinutes: 446, breathworkSessions: expect.any(Array) });
  expect(fetchMock.mock.calls[1][0]).toBe("/api/vitals?source=oura");
});

it("explains when the files aren't the export it expects", async () => {
  const { user } = setup(stravaSource);
  await user.upload(screen.getByLabelText("Strava export file"), new File(["hello"], "notes.csv", { type: "text/csv" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("It should have an activities.csv file in it.");
});

it("shows the server's error and keeps the preview", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "Your account changed." }), { status: 409 })));
  const { user, onImported } = setup();
  await user.upload(screen.getByLabelText("Oura export file"), ouraFiles());
  await user.click(await screen.findByRole("button", { name: "Add days" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Your account changed.");
  expect(screen.getByRole("button", { name: "Add days" })).toBeInTheDocument();
  expect(onImported).not.toHaveBeenCalled();
});
