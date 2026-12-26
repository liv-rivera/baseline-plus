import "server-only";
import { getDatabasePool } from "./database";
import { type EventDetails, type EventPlan, type EventReview, LIMITS } from "./eventPlans";

/** Every event, soonest date first. */
export async function listEventPlans(owner: string): Promise<EventPlan[]> {
  const { rows } = await getDatabasePool().query<EventPlan>(
    `SELECT id, name, event_date::text AS date, to_char(start_time, 'HH24:MI') AS "startTime", place, plan,
       outcome, next_time AS "nextTime"
     FROM event_plans WHERE user_id = $1 ORDER BY event_date, start_time NULLS LAST, created_at`,
    [owner],
  );
  return rows;
}

const values = ({ name, date, startTime, place, plan }: EventDetails) => [
  name,
  date,
  startTime,
  place,
  JSON.stringify(plan),
];

/** The new event's id, or null when the account already has as many as it can hold. */
export async function addEventPlan(owner: string, event: EventDetails): Promise<string | null> {
  const { rows } = await getDatabasePool().query<{ id: string }>(
    `INSERT INTO event_plans (user_id, name, event_date, start_time, place, plan)
     SELECT $1, $2, $3, $4, $5, $6
     WHERE (SELECT count(*) FROM event_plans WHERE user_id = $1) < $7
     RETURNING id`,
    [owner, ...values(event), LIMITS.events],
  );
  return rows[0]?.id ?? null;
}

const isId = (id: string) => /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

/** False when the person has no such event, for this and the two below. */
export async function updateEventPlan(owner: string, id: string, event: EventDetails): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await getDatabasePool().query(
    `UPDATE event_plans SET name = $3, event_date = $4, start_time = $5, place = $6, plan = $7, updated_at = now()
     WHERE user_id = $1 AND id = $2`,
    [owner, id, ...values(event)],
  );
  return rowCount === 1;
}

export async function reviewEventPlan(owner: string, id: string, { outcome, nextTime }: EventReview): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await getDatabasePool().query(
    "UPDATE event_plans SET outcome = $3, next_time = $4, updated_at = now() WHERE user_id = $1 AND id = $2",
    [owner, id, outcome, nextTime],
  );
  return rowCount === 1;
}

export async function deleteEventPlan(owner: string, id: string): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await getDatabasePool().query("DELETE FROM event_plans WHERE user_id = $1 AND id = $2", [
    owner,
    id,
  ]);
  return rowCount === 1;
}
