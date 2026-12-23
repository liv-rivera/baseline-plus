import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { expect, it } from "vitest";
import { FLARE_RULES, findFlares } from "../../flares";
import type { DatedCheckIn } from "@/types/metrics";

// Runs the app's own flare code on Flaredown's public symptom diaries. The file isn't in the repo,
// so this is skipped unless you have it: FLAREDOWN_CSV=fd-export.csv npm run bench:diaries
// docs/flares.md has the results, the licence and what the diaries can't show (they have no heart readings).

const path = process.env.FLAREDOWN_CSV;

async function readDiaries(file: string) {
  const people = new Map<string, Map<string, Map<string, number>>>();
  for await (const line of createInterface({ input: createReadStream(file) })) {
    // user, age, sex, country, date, id, type, name, value. Only the name can have commas in it.
    const match = /^([^,]*),.*?,(\d{4}-\d{2}-\d{2}),[^,]*,Symptom,(.*),(\d)(?:\.0)?\r?$/.exec(line);
    if (!match) continue;
    const [, user, date, name, value] = match;
    const days = people.get(user) ?? people.set(user, new Map()).get(user)!;
    const day = days.get(date) ?? days.set(date, new Map()).get(date)!;
    // Flaredown scores run 0 to 4.
    day.set(name.trim().toLowerCase(), Number(value) + 1);
  }
  return [...people.values()].filter((days) => days.size >= 28);
}

it.skipIf(!path)("keeps early signs hidden for nearly everyone when there are only scores to go on", async () => {
  let compared = 0;
  let flares = 0;
  let tested = 0;
  let reliable = 0;
  let times = 0;
  let followed = 0;
  for (const days of await readDiaries(path!)) {
    const checkIns: DatedCheckIn[] = [...days].map(([date, scores]) => ({
      date,
      checkIn: { energy: null, soreness: null, symptoms: [...scores].map(([label, value]) => ({ label, kind: "score" as const, value })) },
    }));
    const result = findFlares({ metrics: [], checkIns, vitals: [] });
    if (result.status !== "ready") continue;
    compared++;
    flares += result.flares.length;
    const { earlySigns } = result;
    if (earlySigns.status !== "tested") continue;
    tested++;
    times += earlySigns.times;
    followed += earlySigns.followed;
    if (earlySigns.reliable) reliable++;
  }
  console.table({ people: compared, [`flares in their last ${FLARE_RULES.windowDays} days`]: flares, "early signs tested": tested, "signs came up": times, "followed by a flare": followed, "early signs shown": reliable });
  expect(compared).toBeGreaterThan(200);
  expect(reliable / compared).toBeLessThanOrEqual(0.03);
}, 300_000);
