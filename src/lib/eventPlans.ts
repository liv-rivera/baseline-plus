// The event planner: a plan someone writes for a race, long ride or other event. The app draws the
// form from PLAN_PARTS, so wording can change without a new app build. Ids are stored: keep them.
//
// Every word of a plan is the person's own. Baseline+ never suggests an amount of salt, fluid or
// medication, a pace, or that someone should do more (see src/lib/research/wording.ts for the same rule).

export interface PlanPart {
  id: string;
  title: string;
  /** What to think about, shown above the box. */
  hint: string;
  /** An example, shown in the empty box. */
  example: string;
  /** `out` is the way to do less or stop, kept together so it's quick to find on the day. */
  group: "day" | "out";
}

export const PLAN_PARTS: PlanPart[] = [
  {
    id: "heat",
    title: "Heat",
    hint: "How you'll stay cool, and where you can get out of the sun.",
    example: "Ice towel in the cool bag\nShade behind the start tent",
    group: "day",
  },
  {
    id: "fluids",
    title: "Salt and fluids",
    hint: "What you'll carry and when you'll have it. Use what your doctor has agreed with you, or what you already know works.",
    example: "My usual drink mix in both bottles\nRefill at the halfway stop",
    group: "day",
  },
  {
    id: "medication",
    title: "Medication",
    hint: "What to take, when, and who's carrying it. Keep to what you've been prescribed. Some medication changes how you cope with heat, and a pharmacist can tell you if yours does.",
    example: "Morning dose with breakfast\nSpare in the left jersey pocket",
    group: "day",
  },
  {
    id: "rest",
    title: "Rest stops",
    hint: "Where you can sit or lie down, planned in advance so stopping isn't a decision.",
    example: "Bench by the lake\nSit down at every aid station",
    group: "day",
  },
  {
    id: "smaller",
    title: "A smaller version",
    hint: "What still counts as a good day if you do less.",
    example: "Switch to the 5K\nWalk the second half",
    group: "out",
  },
  {
    id: "stop",
    title: "When I'll stop",
    hint: "The signs you've decided on now, so you don't have to argue with yourself later.",
    example: "Dizzy twice\nHeart still racing after a rest",
    group: "out",
  },
  {
    id: "home",
    title: "Getting home",
    hint: "Who can pick you up, from where, and how to reach them.",
    example: "Sam is by the phone until 2\nThe number 4 bus passes halfway",
    group: "out",
  },
];

export const SAFETY_NOTE =
  "Chest pain, fainting, confusion or trouble breathing aren't part of a plan. Stop and get medical help straight away.";

export interface EventOutcome {
  id: string;
  label: string;
  /** Said back once it's picked. */
  reply: string;
}

/** Four ways it can go, worded so that none of them reads as a failure. */
export const OUTCOMES: EventOutcome[] = [
  { id: "did", label: "Did what I planned", reply: "Saved with your plan." },
  { id: "smaller", label: "Did a smaller version", reply: "That was one of your plans, and you used it." },
  { id: "stopped", label: "Stopped partway", reply: "You planned for this, and stopping was a good use of the plan." },
  { id: "sat_out", label: "Sat it out", reply: "That's a fine call. You don't owe anyone a reason." },
];

export const LIMITS = { name: 80, place: 120, part: 1000, nextTime: 1000, events: 200 } as const;

export interface EventDetails {
  name: string;
  date: string;
  /** "HH:MM", or null when it isn't set. */
  startTime: string | null;
  place: string;
  /** Part id to text. Empty parts are left out. */
  plan: Record<string, string>;
}

export interface EventReview {
  outcome: string | null;
  /** What to remember for the next one. */
  nextTime: string;
}

export type EventPlan = { id: string } & EventDetails & EventReview;

/** A real calendar date in a year that makes sense for an event. */
function isEventDate(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const clean = (text: string) => text.replace(/\r\n?/g, "\n").trim();

/** Reads what the app sent. Every key has to be there, so a missing one is never taken as cleared. */
export function parseEventDetails(body: Record<string, unknown>): { event: EventDetails } | { error: string } {
  const { name, date, startTime, place, plan } = body;
  if (
    typeof name !== "string" ||
    typeof date !== "string" ||
    typeof place !== "string" ||
    !(startTime === null || typeof startTime === "string") ||
    typeof plan !== "object" ||
    plan === null ||
    Array.isArray(plan)
  )
    return { error: "Send the event's name, date, startTime, place and plan." };

  const event: EventDetails = { name: clean(name), date, startTime, place: clean(place), plan: {} };
  if (!event.name) return { error: "Give the event a name." };
  if (event.name.length > LIMITS.name) return { error: `Keep the name under ${LIMITS.name} characters.` };
  if (!isEventDate(date)) return { error: "Pick the day of the event." };
  if (startTime !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime))
    return { error: "Pick a start time, or leave it out." };
  if (event.place.length > LIMITS.place) return { error: `Keep the place under ${LIMITS.place} characters.` };

  for (const [id, text] of Object.entries(plan)) {
    const part = PLAN_PARTS.find((known) => known.id === id);
    if (!part || typeof text !== "string")
      return { error: "The planner has changed. Close the app, open it and try again." };
    const words = clean(text);
    if (words.length > LIMITS.part) return { error: `Keep ${part.title} under ${LIMITS.part} characters.` };
    if (words) event.plan[id] = words;
  }
  return { event };
}

export function parseEventReview(body: Record<string, unknown>): { review: EventReview } | { error: string } {
  const { outcome, nextTime } = body;
  if (!(outcome === null || typeof outcome === "string") || typeof nextTime !== "string")
    return { error: "Send the outcome and nextTime." };
  if (outcome !== null && !OUTCOMES.some(({ id }) => id === outcome)) return { error: "Pick one of the answers." };
  const words = clean(nextTime);
  if (words.length > LIMITS.nextTime) return { error: `Keep the note under ${LIMITS.nextTime} characters.` };
  return { review: { outcome, nextTime: words } };
}
