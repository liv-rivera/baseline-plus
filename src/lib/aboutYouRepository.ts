import "server-only";
import { getDatabasePool } from "./database";
import { type AboutYou, NO_ANSWERS } from "./aboutYou";

/** The saved answers, or blank ones for an account that never saw the questionnaire. */
export async function readAboutYou(owner: string): Promise<AboutYou> {
  const { rows } = await getDatabasePool().query<AboutYou>(
    `SELECT birth_year AS "birthYear", conditions, other_conditions AS "otherConditions", goals, activities,
       exercise_frequency AS "exerciseFrequency"
     FROM about_you WHERE user_id = $1`,
    [owner],
  );
  return rows[0] ?? NO_ANSWERS;
}

export async function saveAboutYou(owner: string, answers: AboutYou): Promise<void> {
  await getDatabasePool().query(
    `INSERT INTO about_you (user_id, birth_year, conditions, other_conditions, goals, activities, exercise_frequency)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE SET
       birth_year = EXCLUDED.birth_year, conditions = EXCLUDED.conditions, other_conditions = EXCLUDED.other_conditions,
       goals = EXCLUDED.goals, activities = EXCLUDED.activities, exercise_frequency = EXCLUDED.exercise_frequency,
       updated_at = now()`,
    [
      owner,
      answers.birthYear,
      answers.conditions,
      answers.otherConditions,
      answers.goals,
      answers.activities,
      answers.exerciseFrequency,
    ],
  );
}

/** Remembers that the questionnaire was skipped, without touching answers that are already there. */
export async function skipAboutYou(owner: string): Promise<void> {
  await getDatabasePool().query("INSERT INTO about_you (user_id) VALUES ($1) ON CONFLICT DO NOTHING", [owner]);
}

/**
 * Whether to open the questionnaire: a new account that hasn't answered or skipped it. Accounts that
 * already have records aren't interrupted. If this can't be read, people still get to their dashboard.
 */
export async function needsWelcome(owner: string): Promise<boolean> {
  try {
    const { rows } = await getDatabasePool().query<{ ask: boolean }>(
      `SELECT NOT EXISTS (SELECT 1 FROM about_you WHERE user_id = $1)
          AND NOT EXISTS (SELECT 1 FROM daily_metrics WHERE user_id = $1)
          AND NOT EXISTS (SELECT 1 FROM daily_check_ins WHERE user_id = $1) AS ask`,
      [owner],
    );
    return rows[0]?.ask ?? false;
  } catch {
    console.error("Unable to check the sign-up questionnaire.");
    return false;
  }
}
