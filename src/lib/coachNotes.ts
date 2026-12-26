import { CONDITIONS } from "./aboutYou";
import type { AboutYou } from "./aboutYou";
import type { Flare, FlareResult } from "./flares";
import { addDays } from "./trainingResponse";

// Notes for a coach or doctor: one page someone writes about themselves and hands over from the
// phone app. It's off until they turn it on, and nothing from their records goes on the page
// unless they add it. The app makes the page and shares it, so the server never sends it to anyone.

/** Three full answers, every addition and the most flares still fit on one sheet. */
export const NOTE_MAX = 400;
/** What can be added from the account and records. Each starts off. */
export const INCLUDES = ["name", "conditions", "flares"] as const;
export type Include = (typeof INCLUDES)[number];

export interface CoachNotes {
  on: boolean;
  /** How it affects me. */
  affects: string;
  /** What I limit or avoid. */
  limits: string;
  /** What helps. */
  helps: string;
  include: Include[];
}

export const NO_NOTES: CoachNotes = { on: false, affects: "", limits: "", helps: "", include: [] };

/** Reads the app's notes. All of them have to be there, so a missing one is never taken as cleared. */
export function parseCoachNotes(body: Record<string, unknown>): { notes: CoachNotes } | { error: string } {
  const { on, affects, limits, helps, include } = body;
  if (
    typeof on !== "boolean" ||
    typeof affects !== "string" ||
    typeof limits !== "string" ||
    typeof helps !== "string" ||
    !Array.isArray(include) ||
    !include.every((item): item is Include => INCLUDES.includes(item))
  )
    return { error: "Send every part of the notes, with empty text for the blank ones." };
  const texts = { affects: affects.trim(), limits: limits.trim(), helps: helps.trim() };
  if (Object.values(texts).some((text) => text.length > NOTE_MAX))
    return { error: `Keep each answer under ${NOTE_MAX} characters, so it fits on one page.` };
  return { notes: { on, ...texts, include: INCLUDES.filter((item) => include.includes(item)) } };
}

/** The person's conditions in words, from About you. */
export function conditionNames({ conditions, otherConditions }: Pick<AboutYou, "conditions" | "otherConditions">): string[] {
  const picked = CONDITIONS.filter(({ id }) => conditions.includes(id)).map(({ label }) => label);
  return otherConditions ? [...picked, otherConditions] : picked;
}

export const RECENT_FLARE_DAYS = 183;

/** Flares that were going on in the last six months, newest first. */
export function recentFlares(result: FlareResult, today: string): Pick<Flare, "start" | "end" | "days" | "ongoing" | "marked" | "fields">[] {
  if (result.status !== "ready") return [];
  const from = addDays(today, -RECENT_FLARE_DAYS);
  return result.flares
    .filter((flare) => flare.end >= from)
    .map(({ start, end, days, ongoing, marked, fields }) => ({ start, end, days, ongoing, marked, fields }));
}
