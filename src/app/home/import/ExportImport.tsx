"use client";

import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import Link from "next/link";
import { fromFileList, pickedFromDrop, readPicked, type PickedFile } from "@/lib/fileImports/archive";
import { ExportFileError, type ImportSourceId, type ImportSummary, type ImportedDay } from "@/lib/fileImports/types";
import { ExportGuide } from "./ExportGuide";
import type { ServiceGuide } from "./serviceGuides";
import styles from "./page.module.css";

// One import panel for a file export (Garmin, Strava, Oura). The export is read
// in the browser; only the daily totals and heart readings are sent.

// The metrics API takes up to 5,000 days and 5 MiB per request. A Strava day
// with a few workouts is still well under 1 KB, so 1,000 days fits easily.
const BATCH_SIZE = 1000;
const PREVIEW_ROWS = 60;

export type ExportSourceConfig = {
  id: ImportSourceId;
  name: string;
  intro: string;
  guide: ServiceGuide;
  dropTitle: string;
  dropHelp: string;
  /** Which files inside the export are read. */
  wanted: (path: string) => boolean;
  collect: (files: { path: string; text: string }[]) => ImportSummary;
  /** Text for when the export holds none of the files we read. */
  missing: string;
  /** Whether this source sends HRV and resting heart rate. */
  vitals: boolean;
  whatGetsImported: ReactNode;
};

type Props = {
  source: ExportSourceConfig;
  ownerId: string | undefined;
  ownerEmail: string | undefined;
  savedDates: Set<string>;
  disabled: boolean;
  onImported: () => void;
};

type Preview = { label: string; summary: ImportSummary; newCount: number; savedCount: number };

const show = (value: number | null) => (value === null ? "—" : value.toLocaleString("en-US"));
const amount = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export function ExportImport({ source, ownerId, ownerEmail, savedDates, disabled, onImported }: Props) {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewOwner, setPreviewOwner] = useState("");
  const [pending, setPending] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const selection = useRef(0);
  const busy = disabled || pending;

  const start = () => {
    const version = ++selection.current;
    setPreview(null);
    setError("");
    setSuccessMessage("");
    setStatus("");
    return version;
  };

  const read = async (version: number, picked: PickedFile[]) => {
    if (!ownerId || !picked.length) return;
    setPreviewOwner(ownerId);
    setStatus("Reading your export…");
    try {
      const files = await readPicked(picked, source.wanted, (fraction) => {
        if (version === selection.current) setStatus(`Reading your export… ${Math.round(fraction * 100)}%`);
      });
      if (version !== selection.current) return;
      if (!files.length) throw new ExportFileError(source.missing);
      const summary = source.collect(files);
      setStatus("");
      if (!summary.days.length && !summary.vitals.length) {
        throw new ExportFileError(`No daily totals${source.vitals ? " or heart readings" : ""} were found in this export.`);
      }
      const savedCount = summary.days.filter((day) => savedDates.has(day.date)).length;
      const top = picked.length === 1 ? picked[0].path : picked[0].path.includes("/") ? picked[0].path.split("/")[0] : `${picked.length} files`;
      setPreview({ label: top, summary, newCount: summary.days.length - savedCount, savedCount });
    } catch (readError) {
      if (version !== selection.current) return;
      setStatus("");
      setError(readError instanceof ExportFileError ? readError.message : "This export couldn't be read.");
    }
  };

  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    const version = start();
    const files = fromFileList(event.target.files ?? []);
    // Clear the input so picking the same files again still triggers a read.
    event.target.value = "";
    void read(version, files);
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    const version = start();
    try {
      await read(version, await pickedFromDrop(event.dataTransfer, source.wanted));
    } catch {
      setError("That couldn't be read. Try choosing the file instead.");
    }
  };

  const handleImport = async () => {
    if (!preview || pending || !ownerId || ownerId !== previewOwner) return;
    setPending(true);
    setError("");
    let inserted = 0;
    let filled = 0;
    const { days, vitals } = preview.summary;
    try {
      for (let at = 0; at < days.length; at += BATCH_SIZE) {
        const batch = days.slice(at, at + BATCH_SIZE).map((day: ImportedDay) => ({
          date: day.date,
          source: source.id,
          steps: day.steps,
          moveCalories: day.moveCalories,
          restMinutes: day.restMinutes,
          breatheMinutes: day.breatheMinutes,
          readinessScore: null,
          activities: day.activities ?? [],
          stepActivities: [],
          restPeriods: [],
          breathworkSessions: day.breathworkSessions ?? [],
        }));
        const response = await fetch("/api/metrics?existing=fill", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Baseline-Preview-Owner": previewOwner },
          body: JSON.stringify(batch),
        });
        const result = (await response.json()) as { inserted?: number; filled?: string[]; error?: string };
        if (!response.ok) throw new Error(result.error ?? "The days could not be imported.");
        inserted += result.inserted ?? 0;
        filled += result.filled?.length ?? 0;
      }
      let heartDays = 0;
      for (let at = 0; at < vitals.length; at += BATCH_SIZE) {
        const response = await fetch(`/api/vitals?source=${source.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Baseline-Preview-Owner": previewOwner },
          body: JSON.stringify(vitals.slice(at, at + BATCH_SIZE)),
        });
        const result = (await response.json()) as { saved?: number; error?: string };
        if (!response.ok) throw new Error(result.error ?? "The heart readings could not be saved.");
        heartDays += result.saved ?? 0;
      }
      const untouched = days.length - inserted - filled;
      setSuccessMessage(
        [
          `Added ${amount(inserted, "day")} from ${source.name}.`,
          filled ? `Filled in blanks on ${amount(filled, "saved day")}.` : "",
          heartDays ? `Saved HRV or resting heart rate for ${amount(heartDays, "day")}.` : "",
          untouched > 0 ? `${amount(untouched, "day")} already had everything and ${untouched === 1 ? "was" : "were"} left as ${untouched === 1 ? "it was" : "they were"}.` : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      setPreview(null);
      onImported();
    } catch (importError) {
      const message = importError instanceof Error ? importError.message : "The days could not be imported.";
      setError(inserted || filled ? `${message} Some days were saved before this stopped. Choose the export again to add the rest.` : message);
      if (inserted || filled) {
        setPreview(null);
        onImported();
      }
    } finally {
      setPending(false);
    }
  };

  const newestFirst = preview ? [...preview.summary.days].reverse().slice(0, PREVIEW_ROWS) : [];
  const titleId = `${source.id}-import-title`;

  return (
    <section className={styles.importPanel} aria-labelledby={titleId}>
      <div className={styles.panelHeading}>
        <div>
          <p className={styles.eyebrow}>{source.name.toUpperCase()}</p>
          <h2 id={titleId}>Import from {source.name}</h2>
        </div>
      </div>

      <p className={styles.panelIntro}>{source.intro}</p>

      <ExportGuide id={source.id} {...source.guide} />

      <div
        className={`${styles.dropZone} ${dragging ? styles.dropZoneActive : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        aria-busy={Boolean(status)}
      >
        <p className={styles.dropTitle}>{preview?.label ?? source.dropTitle}</p>
        <p className={styles.dropHelp}>{status || source.dropHelp}</p>
        {status && <span className={styles.progressBar} aria-hidden="true" />}
        <div className={styles.dropActions}>
          <label className={`button ${styles.pickButton}`} aria-disabled={busy}>
            Choose file
            <input
              type="file"
              aria-label={`${source.name} export file`}
              accept=".zip,.csv,.json,application/zip,text/csv,application/json"
              multiple
              onChange={handlePick}
              disabled={busy}
            />
          </label>
          <label className={`button-secondary ${styles.pickButton}`} aria-disabled={busy}>
            Choose folder
            <input
              type="file"
              aria-label={`${source.name} export folder`}
              multiple
              {...{ webkitdirectory: "", directory: "" }}
              onChange={handlePick}
              disabled={busy}
            />
          </label>
        </div>
      </div>

      <details className={styles.formatInfo}>
        <summary>What gets imported</summary>
        <div className={styles.formatBody}>{source.whatGetsImported}</div>
        <p>
          Days you haven&apos;t saved yet are added. On days you already have, only blank totals are filled in, so
          numbers from another source are never replaced. Days you corrected by hand are left alone.
        </p>
      </details>

      {error && (
        <div className={styles.errorBox} role="alert">
          <h3>Export needs attention</h3>
          <ul>
            <li>{error}</li>
          </ul>
        </div>
      )}

      {preview && (
        <div className={styles.preview}>
          <div className={styles.previewHeading}>
            <div>
              <h3>Ready to import</h3>
              <p>
                {amount(preview.newCount, "new day")} for {ownerEmail}.
                {preview.savedCount > 0 && ` ${amount(preview.savedCount, "day")} already saved: blanks on those will be filled in.`}
                {preview.summary.vitals.length > 0 &&
                  ` HRV or resting heart rate for ${amount(preview.summary.vitals.length, "day")}.`}
              </p>
            </div>
            <button
              className={styles.importButton}
              type="button"
              onClick={handleImport}
              disabled={pending || ownerId !== previewOwner}
            >
              {pending ? "Adding…" : preview.summary.days.length ? "Add days" : "Add heart readings"}
            </button>
          </div>
          {preview.summary.notes.length > 0 && (
            <ul className={styles.previewNotes}>
              {preview.summary.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          {newestFirst.length > 0 && (
            <div className={styles.tableWrap} role="region" aria-label="Days to add" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Steps</th>
                    <th scope="col">Move kcal</th>
                    <th scope="col">Sleep min</th>
                    <th scope="col">Breathwork min</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {newestFirst.map((day) => (
                    <tr key={day.date}>
                      <td>{day.date}</td>
                      <td>{show(day.steps)}</td>
                      <td>{show(day.moveCalories)}</td>
                      <td>{show(day.restMinutes)}</td>
                      <td>{show(day.breatheMinutes)}</td>
                      <td>{[day.detail, savedDates.has(day.date) ? "already saved" : ""].filter(Boolean).join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {preview.summary.days.length > PREVIEW_ROWS && (
            <p className={styles.previewNote}>
              Showing the latest {PREVIEW_ROWS} of {preview.summary.days.length.toLocaleString("en-US")} days.
            </p>
          )}
        </div>
      )}

      {successMessage && (
        <p className={styles.successMessage} role="status">
          {successMessage} <Link href="/home">View dashboard</Link>
        </p>
      )}
    </section>
  );
}
