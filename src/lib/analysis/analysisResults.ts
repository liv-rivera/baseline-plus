import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { knownDirection } from "../checkInNote";
import { listCheckInFields } from "../checkIns";
import { getDatabasePool } from "../database";
import { readImportedDetails } from "../importedDetails";
import { recentCheckIns } from "../journal";
import { mergeSymptoms, mergeWorkouts } from "../mergeImported";
import { readDailyMetrics } from "../metricsRepository";
import { readVitals } from "../vitalsRepository";
import { METHODS, newestCheckIn, NO_ANALYSES, recentDays, runAnalyses, type Analyses, type AnalysisInput, type AnalysisName } from "./analyses";

// Runs the analyses on the server and keeps the latest result of each (migration 018).
//
// A saved result is used only when it came from exactly the records the person has now, checked
// with a fingerprint of those records, so an edit or a deletion can never leave an old answer on
// screen. If the results table can't be read or written, the answer is still worked out and shown.

const names = Object.keys(METHODS) as AnalysisName[];

/** Held while saving results and while deleting all data, so a result can't be saved from records just deleted. */
export const ANALYSIS_LOCK = "SELECT pg_advisory_xact_lock(hashtextextended('analysis_results:' || $1::text, 0))";

export async function readAnalysisInput(owner: string): Promise<AnalysisInput> {
  const [metrics, checkIns, vitals, imported] = await Promise.all([
    readDailyMetrics(owner),
    recentCheckIns(owner, 365),
    readVitals(owner),
    readImportedDetails(owner),
  ]);
  return { metrics: mergeWorkouts(metrics, imported.workouts), checkIns: mergeSymptoms(checkIns, imported.symptoms), vitals, workouts: imported.workouts };
}

/** The current answer to every analysis: the saved one when nothing changed, a new one (then saved) when something did. */
export async function readAnalyses(owner: string, records: AnalysisInput): Promise<Analyses> {
  const fields = await listCheckInFields(owner, { includeRetired: true });
  const unclearFields = fields.filter((f) => f.kind === "score" && !knownDirection(f)).map((f) => f.label).sort();
  const input = recentDays({ ...records, unclearFields });
  const asOf = newestCheckIn(input);
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  try {
    const { rows } = await getDatabasePool().query<{ analysis: string; method_version: number; input_fingerprint: string; result: unknown }>(
      "SELECT analysis, method_version, input_fingerprint, result FROM analysis_results WHERE user_id = $1",
      [owner],
    );
    if (!asOf) {
      if (rows.length) await getDatabasePool().query("DELETE FROM analysis_results WHERE user_id = $1", [owner]);
      return NO_ANALYSES;
    }
    const current = new Map(
      rows
        .filter((r) => r.input_fingerprint === fingerprint && METHODS[r.analysis as AnalysisName]?.version === r.method_version)
        .map((r) => [r.analysis, r.result]),
    );
    if (names.every((name) => current.has(name))) return Object.fromEntries(current) as Analyses;
  } catch {
    console.error("Unable to read saved analysis results.");
  }
  if (!asOf) return NO_ANALYSES;
  const analyses = runAnalyses(input);
  try {
    await saveAnalyses(owner, analyses, fingerprint, asOf);
  } catch {
    console.error("Unable to save analysis results.");
  }
  return analyses;
}

async function saveAnalyses(owner: string, analyses: Analyses, fingerprint: string, asOf: string) {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    await client.query(ANALYSIS_LOCK, [owner]);
    await client.query(
      `INSERT INTO analysis_results (user_id, analysis, method_version, input_fingerprint, as_of, result)
       SELECT $1, analysis, version, $4, $5, result
         FROM unnest($2::text[], $3::smallint[], $6::jsonb[]) AS r(analysis, version, result)
        WHERE EXISTS (SELECT 1 FROM daily_check_ins WHERE user_id = $1)
           OR EXISTS (SELECT 1 FROM imported_symptoms WHERE user_id = $1)
       ON CONFLICT (user_id, analysis) DO UPDATE
         SET method_version = EXCLUDED.method_version, input_fingerprint = EXCLUDED.input_fingerprint,
             as_of = EXCLUDED.as_of, result = EXCLUDED.result, computed_at = now()`,
      [owner, names, names.map((name) => METHODS[name].version), fingerprint, asOf, names.map((name) => JSON.stringify(analyses[name]))],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Updates the saved results once the response has gone out, for after a save or a deletion. */
export function refreshAnalysesSoon(owner: string) {
  after(async () => {
    try {
      await readAnalyses(owner, await readAnalysisInput(owner));
    } catch {
      console.error("Unable to refresh analysis results.");
    }
  });
}
