import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { AppleHealthDay } from "@/lib/appleHealth/collector";
import { AppleHealthImport } from "./AppleHealthImport";

const reader = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/appleHealth/readExport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/appleHealth/readExport")>()),
  readAppleHealthExport: reader.read,
}));

const day = (date: string, overrides: Partial<AppleHealthDay> = {}): AppleHealthDay => ({
  date,
  steps: 5000,
  moveCalories: 300,
  restMinutes: 420,
  breatheMinutes: 5,
  sources: { steps: "Apple Watch", moveCalories: "Activity rings" },
  ...overrides,
});

afterEach(() => {
  vi.unstubAllGlobals();
  reader.read.mockReset();
});

const setup = (savedDates: string[] = []) => {
  const onImported = vi.fn();
  render(
    <AppleHealthImport ownerId="user-1" ownerEmail="owner@example.test" savedDates={new Set(savedDates)} disabled={false} onImported={onImported} />,
  );
  return { onImported, user: userEvent.setup() };
};

const chooseFile = (user: ReturnType<typeof userEvent.setup>) =>
  user.upload(screen.getByLabelText("Apple Health export.zip"), new File(["zip"], "export.zip", { type: "application/zip" }));

const folderFile = (path: string) => {
  const file = new File(["data"], path.split("/").pop()!);
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  return file;
};

it("previews new days, marks blank totals and leaves saved days out", async () => {
  reader.read.mockResolvedValueOnce({
    days: [day("2026-11-02"), day("2026-11-03", { restMinutes: null, breatheMinutes: null }), day("2026-11-04")],
    recordsUsed: 12,
  });
  const { user } = setup(["2026-11-04"]);
  await chooseFile(user);

  expect(await screen.findByText(/2 new days for owner@example.test/)).toHaveTextContent(
    "1 have one or more blank totals. 1 already saved and will be skipped.",
  );
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(3);
  expect(within(rows[1]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "2026-11-03", "5,000", "300", "—", "—", "Apple Watch, Activity rings",
  ]);
});

it("sends the days with the skip option and reports what was kept", async () => {
  reader.read.mockResolvedValueOnce({ days: [day("2026-11-02"), day("2026-11-03")], recordsUsed: 8 });
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ inserted: 1, skipped: ["2026-11-02"] }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  const { user, onImported } = setup();
  await chooseFile(user);
  await user.click(await screen.findByText("Add days"));

  expect(await screen.findByRole("status")).toHaveTextContent("Added 1 day from Apple Health. 1 day was already saved and left as it was.");
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/metrics?existing=skip");
  expect(JSON.parse(init.body)).toEqual([
    expect.objectContaining({ date: "2026-11-02", source: "apple_health", readinessScore: null, activities: [] }),
    expect.objectContaining({ date: "2026-11-03" }),
  ]);
  expect(onImported).toHaveBeenCalled();
});

it("fills in heart readings for days that are already saved", async () => {
  reader.read.mockResolvedValueOnce({
    days: [day("2026-11-02")],
    vitals: [{ date: "2026-11-02", hrv: 44.5, restingHeartRate: 57 }],
    recordsUsed: 5,
  });
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ saved: 1 }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  const { user } = setup(["2026-11-02"]);
  await chooseFile(user);
  expect(await screen.findByText(/Heart readings for 1 day\./)).toBeInTheDocument();
  await user.click(await screen.findByText("Add heart readings"));

  expect(await screen.findByRole("status")).toHaveTextContent("Saved heart readings for 1 day.");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/vitals");
  expect(JSON.parse(init.body)).toEqual([{ date: "2026-11-02", hrv: 44.5, restingHeartRate: 57 }]);
});

it("adds workouts and symptoms even when every day is already saved", async () => {
  const workouts = [{ date: "2026-11-02", startedAt: "2026-11-02T17:00:00.000Z", name: "Run", minutes: 32 }];
  const symptoms = [
    { date: "2026-11-02", symptom: "Dizziness", severity: 3 },
    { date: "2026-11-03", symptom: "Dizziness", severity: null },
  ];
  reader.read.mockResolvedValueOnce({ days: [day("2026-11-02")], vitals: [], symptoms, workouts, recordsUsed: 4 });
  const fetchMock = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    return new Response(JSON.stringify({ symptoms: body.symptoms?.length ?? 0, workouts: body.workouts?.length ?? 0 }), { status: 201 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const { user, onImported } = setup(["2026-11-02"]);
  await chooseFile(user);
  expect(await screen.findByText("1 workout. Symptoms from the Health app: Dizziness.")).toBeVisible();
  await user.click(screen.getByText("Add new details"));
  expect(await screen.findByText(/Saved 1 workout and 2 symptom entries\./)).toBeVisible();
  expect(fetchMock.mock.calls.map(([url, init]) => [url, JSON.parse(String(init.body))])).toEqual([
    ["/api/imported-details", { symptoms }],
    ["/api/imported-details", { workouts }],
  ]);
  expect(onImported).toHaveBeenCalled();
});

it("shows the reader's explanation when the file isn't an export", async () => {
  const { AppleHealthFileError } = await import("@/lib/appleHealth/readExport");
  reader.read.mockRejectedValueOnce(new AppleHealthFileError("This zip doesn't contain export.xml."));
  const { user } = setup();
  await chooseFile(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("This zip doesn't contain export.xml.");
});

it("says so when every day is already saved", async () => {
  reader.read.mockResolvedValueOnce({ days: [day("2026-11-02")], recordsUsed: 3 });
  const { user } = setup(["2026-11-02"]);
  await chooseFile(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("Every day in this export is already saved.");
});

it("reads export.xml out of the apple_health_export folder", async () => {
  reader.read.mockResolvedValueOnce({ days: [day("2026-11-02")], recordsUsed: 3 });
  const { user } = setup();
  const files = [
    folderFile("apple_health_export/export_cda.xml"),
    folderFile("apple_health_export/workout-routes/route_1.gpx"),
    folderFile("apple_health_export/export.xml"),
  ];
  await user.upload(screen.getByLabelText("Apple Health export folder"), files);
  expect(await screen.findByText("Ready to import")).toBeInTheDocument();
  expect(reader.read.mock.calls[0][0]).toBe(files[2]);
  expect(screen.getByText("apple_health_export", { selector: "p" })).toBeInTheDocument();
});

it("explains when the chosen folder isn't the export", async () => {
  const { user } = setup();
  await user.upload(screen.getByLabelText("Apple Health export folder"), [folderFile("Photos/cat.jpg")]);
  expect(await screen.findByRole("alert")).toHaveTextContent("doesn't have export.xml");
  expect(reader.read).not.toHaveBeenCalled();
});

it("shows the step-by-step guide", () => {
  setup();
  expect(screen.getByRole("heading", { name: "Tap Export All Health Data" })).toBeInTheDocument();
  expect(screen.getAllByRole("img")).toHaveLength(4);
});
