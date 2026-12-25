import "server-only";
import { type CoachNotes, NO_NOTES } from "./coachNotes";
import { getDatabasePool } from "./database";

/** The saved notes, or blank ones that are off for someone who never used them. */
export async function readCoachNotes(owner: string): Promise<CoachNotes> {
  const { rows } = await getDatabasePool().query<CoachNotes>(
    `SELECT enabled AS "on", affects, limits, helps, include FROM coach_notes WHERE user_id = $1`,
    [owner],
  );
  return rows[0] ?? NO_NOTES;
}

export async function saveCoachNotes(owner: string, { on, affects, limits, helps, include }: CoachNotes): Promise<void> {
  await getDatabasePool().query(
    `INSERT INTO coach_notes (user_id, enabled, affects, limits, helps, include) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id) DO UPDATE SET
       enabled = EXCLUDED.enabled, affects = EXCLUDED.affects, limits = EXCLUDED.limits, helps = EXCLUDED.helps,
       include = EXCLUDED.include, updated_at = now()`,
    [owner, on, affects, limits, helps, include],
  );
}
