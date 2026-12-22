import type { AnalysisInput } from "../analyses";
import { makePerson, type Person } from "./people";

/** Percent of made-up people, one per seed, whose answer matches. */
export function percent(people: number, options: Partial<Person>, matches: (input: AnalysisInput) => boolean) {
  let count = 0;
  for (let seed = 1; seed <= people; seed++) if (matches(makePerson(seed, options))) count++;
  return Math.round((1000 * count) / people) / 10;
}
