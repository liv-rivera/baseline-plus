import "server-only";
import { ok } from "./apiSession";
import { LIMITS, OUTCOMES, PLAN_PARTS, SAFETY_NOTE } from "./eventPlans";
import { listEventPlans } from "./eventPlansRepository";

/** Everything the app's Events screens show. Each change answers with it too, plus what to say. */
export const eventsAnswer = async (owner: string, change: { message?: string; id?: string } = {}, status = 200) =>
  ok(
    {
      events: await listEventPlans(owner),
      parts: PLAN_PARTS,
      outcomes: OUTCOMES,
      safetyNote: SAFETY_NOTE,
      limits: LIMITS,
      ...change,
    },
    status,
  );

/** Seven parts of 1,000 characters, with room for line breaks written as two. */
export const EVENT_MAX_BYTES = 32 * 1024;
