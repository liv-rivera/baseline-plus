// @vitest-environment node
import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { readPicked, readZip } from "./archive";
import { garminWanted } from "./garmin";
import { stravaWanted } from "./strava";
import { ExportFileError } from "./types";

const uds = '[{"calendarDate":"2026-11-18","totalSteps":100}]';
const garminZip = () =>
  zipSync({
    "DI_CONNECT/DI-Connect-Aggregator/UDSFile_2026-11-18.json": strToU8(uds),
    "DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0-_Part1.zip": strToU8("a big zip of FIT files"),
    "DI_CONNECT/DI-Connect-User/user_profile.json": strToU8("{}"),
    "__MACOSX/DI_CONNECT/DI-Connect-Aggregator/._UDSFile_2026-11-18.json": strToU8("junk"),
  });
const file = (bytes: Uint8Array | string, name: string) => new File([bytes as BlobPart], name);

describe("readZip", () => {
  it("returns only the files the importer wants", async () => {
    const progress = vi.fn();
    const found = await readZip(new Blob([garminZip() as BlobPart]), garminWanted, progress);
    expect(found).toEqual([{ path: "DI_CONNECT/DI-Connect-Aggregator/UDSFile_2026-11-18.json", text: uds }]);
    expect(progress).toHaveBeenLastCalledWith(1);
  });

  it("explains when the zip is damaged", async () => {
    const name = "DI_CONNECT/DI-Connect-Aggregator/UDSFile_1.json";
    const zip = zipSync({ [name]: strToU8(uds.repeat(200)) });
    // Scramble the compressed data that follows the 30-byte header and the name.
    const start = 30 + name.length;
    for (let i = start; i < start + 40; i++) zip[i] = 0xff;
    await expect(readZip(new Blob([zip as BlobPart]), garminWanted)).rejects.toBeInstanceOf(ExportFileError);
  });
});

describe("readPicked", () => {
  it("reads a single zip, even without a .zip name", async () => {
    const found = await readPicked([{ file: file(garminZip(), "download"), path: "download" }], garminWanted);
    expect(found.map((item) => item.path)).toEqual(["DI_CONNECT/DI-Connect-Aggregator/UDSFile_2026-11-18.json"]);
  });

  it("reads loose files from a picked folder and skips Garmin's nested recording zips", async () => {
    const picked = [
      { file: file(uds, "UDSFile_1.json"), path: "garmin/DI_CONNECT/DI-Connect-Aggregator/UDSFile_1.json" },
      { file: file("zip", "UploadedFiles.zip"), path: "garmin/DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles.zip" },
    ];
    const found = await readPicked(picked, garminWanted);
    expect(found).toEqual([{ path: "garmin/DI_CONNECT/DI-Connect-Aggregator/UDSFile_1.json", text: uds }]);
  });

  it("opens a zip sitting in a dropped folder when nothing loose matches", async () => {
    const zip = zipSync({ "export_1/activities.csv": strToU8("Activity ID\n1\n") });
    const found = await readPicked([{ file: file(zip, "export_1.zip"), path: "Downloads/export_1.zip" }], stravaWanted);
    expect(found).toEqual([{ path: "export_1/activities.csv", text: "Activity ID\n1\n" }]);
  });

  it("strips a byte order mark", async () => {
    const found = await readPicked([{ file: file("\uFEFFActivity ID\n", "activities.csv"), path: "activities.csv" }], stravaWanted);
    expect(found[0].text).toBe("Activity ID\n");
  });
});
