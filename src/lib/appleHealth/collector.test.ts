import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AppleHealthCollector, collectAppleHealthXml, deviceLabel, parseTimestamp } from "./collector";

const fixture = readFileSync(path.join(__dirname, "..", "..", "test", "fixtures", "apple-health", "export.xml"), "utf8");

describe("collectAppleHealthXml with the synthetic export", () => {
  const { days } = collectAppleHealthXml(fixture);
  const byDate = Object.fromEntries(days.map((day) => [day.date, day]));

  it("returns one row per local date that had data, in order", () => {
    expect(days.map((day) => day.date)).toEqual(["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]);
  });

  it("uses the Watch's steps when iPhone and Watch both counted", () => {
    expect(byDate["2026-11-02"].steps).toBe(5500);
    expect(byDate["2026-11-02"].sources.steps).toBe("Apple Watch");
  });

  it("falls back to the iPhone when the Watch has nothing for the day", () => {
    expect(byDate["2026-11-03"].steps).toBe(2100);
    expect(byDate["2026-11-03"].sources.steps).toBe("iPhone");
  });

  it("prefers the Activity ring total and treats Cal as kcal", () => {
    expect(byDate["2026-11-02"].moveCalories).toBe(411);
    expect(byDate["2026-11-02"].sources.moveCalories).toBe("Activity rings");
  });

  it("converts kJ and ignores a zero ring when energy records exist", () => {
    // (85 + 35.5) kJ / 4.184 = 28.8 kcal
    expect(byDate["2026-11-03"].moveCalories).toBe(29);
    expect(byDate["2026-11-03"].sources.moveCalories).toBe("iPhone");
    // 1255.2 kJ / 4.184 = 300 kcal
    expect(byDate["2026-11-04"].moveCalories).toBe(300);
  });

  it("credits sleep across midnight to the day of waking, counting only asleep stages", () => {
    // Core 140 + Deep 60 + REM 45 + Core 195. In Bed, Awake and the sleep app's copy are left out.
    expect(byDate["2026-11-02"].restMinutes).toBe(440);
    expect(byDate["2026-11-02"].sources.restMinutes).toBe("Apple Watch");
    expect(byDate["2026-11-05"].restMinutes).toBe(420);
  });

  it("uses each record's own time zone to pick the day", () => {
    // 00:30 +0900 is 15:30 on 3 Nov in UTC, but the steps belong to 4 Nov.
    expect(byDate["2026-11-04"].steps).toBe(6800);
  });

  it("adds mindful minutes across apps", () => {
    expect(byDate["2026-11-02"].breatheMinutes).toBe(15);
    expect(byDate["2026-11-02"].sources.breatheMinutes).toBe("Apple Watch, Sample Meditation & Breath");
  });

  it("leaves totals blank instead of zero when nothing was recorded", () => {
    expect(byDate["2026-11-03"]).toMatchObject({ restMinutes: null, breatheMinutes: null });
    expect(byDate["2026-11-05"]).toMatchObject({ moveCalories: null, breatheMinutes: null });
  });

  it("gives the same result when the file arrives in small pieces", () => {
    const collector = new AppleHealthCollector();
    for (let i = 0; i < fixture.length; i += 37) collector.push(fixture.slice(i, i + 37));
    expect(collector.finish().days).toEqual(days);
  });
});

describe("parseTimestamp", () => {
  it("keeps the local date and converts to an instant using the offset", () => {
    const parsed = parseTimestamp("2026-11-04 00:30:00 +0900");
    expect(parsed?.date).toBe("2026-11-04");
    expect(new Date(parsed!.ms).toISOString()).toBe("2026-11-03T15:30:00.000Z");
  });

  it("rejects anything else", () => {
    expect(parseTimestamp("2026-11-04T00:30:00Z")).toBeNull();
    expect(parseTimestamp(undefined)).toBeNull();
  });
});

describe("deviceLabel", () => {
  it("reads the device model, then falls back to the source name", () => {
    expect(deviceLabel({ device: "<<HKDevice: 0x1>, name:Apple Watch, model:Watch, hardware:Watch7,1>" })).toBe("Apple Watch");
    expect(deviceLabel({ device: "<<HKDevice: 0x2>, name:iPhone, model:iPhone>" })).toBe("iPhone");
    expect(deviceLabel({ sourceName: "Sam’s Apple Watch" })).toBe("Apple Watch");
    expect(deviceLabel({ sourceName: "Sam’s iPhone" })).toBe("iPhone");
    expect(deviceLabel({ sourceName: "Running App" })).toBe("Running App");
    expect(deviceLabel({})).toBe("Unknown source");
  });
});

describe("edge cases", () => {
  const record = (attributes: string) => `<Record ${attributes}/>`;

  it("caps minutes at a full day and picks the biggest third-party source", () => {
    const xml = [
      record('type="HKCategoryTypeIdentifierMindfulSession" sourceName="App" startDate="2026-01-01 00:00:00 +0000" endDate="2026-01-02 06:00:00 +0000"'),
      record('type="HKQuantityTypeIdentifierStepCount" sourceName="Small App" startDate="2026-01-01 10:00:00 +0000" endDate="2026-01-01 10:10:00 +0000" value="100"'),
      record('type="HKQuantityTypeIdentifierStepCount" sourceName="Big App" startDate="2026-01-01 10:00:00 +0000" endDate="2026-01-01 10:10:00 +0000" value="900"'),
    ].join("\n");
    const [day] = collectAppleHealthXml(xml).days;
    expect(day.breatheMinutes).toBe(1440);
    expect(day.steps).toBe(900);
    expect(day.sources.steps).toBe("Big App");
  });

  it("skips records with unknown energy units or broken dates", () => {
    const xml = [
      record('type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="A" unit="erg" startDate="2026-01-01 10:00:00 +0000" endDate="2026-01-01 10:10:00 +0000" value="100"'),
      record('type="HKQuantityTypeIdentifierStepCount" sourceName="A" startDate="yesterday" endDate="2026-01-01 10:10:00 +0000" value="100"'),
    ].join("\n");
    expect(collectAppleHealthXml(xml).days).toEqual([]);
  });

  it("splits two sleeps more than four hours apart into separate nights", () => {
    const sleep = (start: string, end: string) =>
      record(`type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" device="model:Watch" startDate="${start}" endDate="${end}" value="HKCategoryValueSleepAnalysisAsleepCore"`);
    const xml = [
      sleep("2026-01-01 23:00:00 +0000", "2026-01-02 07:00:00 +0000"),
      sleep("2026-01-02 14:00:00 +0000", "2026-01-02 14:30:00 +0000"),
      sleep("2026-01-02 23:30:00 +0000", "2026-01-03 06:30:00 +0000"),
    ].join("\n");
    const days = collectAppleHealthXml(xml).days;
    expect(days.map((day) => [day.date, day.restMinutes])).toEqual([["2026-01-02", 510], ["2026-01-03", 420]]);
  });

  it("averages HRV and resting heart rate per day from the preferred device, apart from the totals", () => {
    const reading = (type: string, unit: string, source: string, start: string, value: string) =>
      `<Record type="HKQuantityTypeIdentifier${type}" sourceName="${source}" unit="${unit}" startDate="${start}" endDate="${start}" value="${value}">
        <HeartRateVariabilityMetadataList></HeartRateVariabilityMetadataList>
      </Record>`;
    const xml = [
      reading("HeartRateVariabilitySDNN", "ms", "Alex's Apple Watch", "2026-01-01 03:00:00 -1000", "40"),
      reading("HeartRateVariabilitySDNN", "ms", "Alex's Apple Watch", "2026-01-01 05:00:00 -1000", "51"),
      reading("HeartRateVariabilitySDNN", "ms", "Other App", "2026-01-01 05:00:00 -1000", "90"),
      reading("HeartRateVariabilitySDNN", "ms", "Alex's Apple Watch", "2026-01-01 06:00:00 -1000", "900"), // glitch
      reading("HeartRateVariabilitySDNN", "s", "Alex's Apple Watch", "2026-01-01 06:00:00 -1000", "0.05"), // wrong unit
      reading("RestingHeartRate", "count/min", "Alex's Apple Watch", "2026-01-01 20:00:00 -1000", "58"),
      reading("RestingHeartRate", "count/min", "Alex's Apple Watch", "2026-01-02 20:00:00 -1000", "61"),
    ].join("\n");
    const summary = collectAppleHealthXml(xml);
    expect(summary.days).toEqual([]);
    expect(summary.vitals).toEqual([
      { date: "2026-01-01", hrv: 45.5, restingHeartRate: 58 },
      { date: "2026-01-02", hrv: null, restingHeartRate: 61 },
    ]);
  });
});

describe("symptoms, alerts and workouts", () => {
  const record = (type: string, start: string, end: string, value = "", source = "Health") =>
    `<Record type="${type}" sourceName="${source}" startDate="${start}" endDate="${end}" value="${value}"/>`;
  const at = (time: string) => `2026-11-02 ${time} -1000`;
  const symptom = (name: string, value: string, start = at("09:00:00"), end = start) =>
    record(`HKCategoryTypeIdentifier${name}`, start, end, value);

  it("keeps the worst severity of the day and never lets a bare entry erase it", () => {
    const { symptoms, days } = collectAppleHealthXml(
      symptom("Dizziness", "HKCategoryValueSeverityMild") +
        symptom("Dizziness", "HKCategoryValueSeveritySevere") +
        symptom("Dizziness", "HKCategoryValueSeverityUnspecified") +
        symptom("Fatigue", "HKCategoryValueSeverityUnspecified") +
        symptom("Nausea", "HKCategoryValueSeverityNotPresent"),
    );
    expect(symptoms).toEqual([
      { date: "2026-11-02", symptom: "Dizziness", severity: 5 },
      { date: "2026-11-02", symptom: "Fatigue", severity: null },
      { date: "2026-11-02", symptom: "Nausea", severity: 1 },
    ]);
    expect(days).toEqual([]);
  });

  it("counts a symptom on every day it lasted, up to two weeks", () => {
    const { symptoms } = collectAppleHealthXml(
      symptom("Headache", "HKCategoryValueSeverityModerate", at("22:00:00"), "2026-11-04 08:00:00 -1000") +
        symptom("Fever", "HKCategoryValueSeverityMild", at("22:00:00"), "2027-11-04 08:00:00 -1000"),
    );
    expect(symptoms.filter((s) => s.symptom === "Headache").map((s) => s.date)).toEqual(["2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(symptoms.filter((s) => s.symptom === "Fever")).toHaveLength(14);
  });

  it("counts high heart rate alerts per day beside the heart readings", () => {
    const alert = (time: string) => record("HKCategoryTypeIdentifierHighHeartRateEvent", at(time), at(time));
    expect(collectAppleHealthXml(alert("10:00:00") + alert("15:00:00")).vitals).toEqual([
      { date: "2026-11-02", hrv: null, restingHeartRate: null, highHeartRateAlerts: 2 },
    ]);
  });

  const workout = (type: string, start: string, end: string, source: string, rest = "") =>
    `<Workout workoutActivityType="HKWorkoutActivityType${type}" ${rest} sourceName="${source}" startDate="${at(start)}" endDate="${at(end)}">` +
    '<WorkoutEvent type="HKWorkoutEventTypePause" date="x"/><WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="140"/></Workout>';

  it("reads workouts, leaving out pauses and the tags inside them", () => {
    expect(
      collectAppleHealthXml(
        workout("Running", "07:00:00", "07:40:00", "Apple Watch", 'duration="32.4" durationUnit="min"') +
          workout("StairClimbing", "18:00:00", "18:20:00", "Apple Watch"),
      ).workouts,
    ).toEqual([
      { date: "2026-11-02", startedAt: "2026-11-02T17:00:00.000Z", name: "Run", minutes: 32 },
      { date: "2026-11-02", startedAt: "2026-11-03T04:00:00.000Z", name: "Stair climbing", minutes: 20 },
    ]);
  });

  it("reads each workout's own heart rate and distance", () => {
    const tag = (attributes: string, inside: string) =>
      `<Workout workoutActivityType="HKWorkoutActivityTypeRunning" ${attributes} sourceName="Apple Watch" startDate="${at("07:00:00")}" endDate="${at("07:40:00")}">${inside}</Workout>`;
    const heart = (average: string) => `<WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="${average}" minimum="90" maximum="180" unit="count/min"/>`;
    const distance = (sum: string, unit: string) => `<WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="${sum}" unit="${unit}"/>`;
    const leg = `<WorkoutActivity uuid="1" duration="10">${heart("120")}${distance("1", "km")}</WorkoutActivity>`;
    const read = (xml: string) => collectAppleHealthXml(xml).workouts.map((w) => [w.distanceMeters, w.averageHeartRate]);
    expect(read(tag("", heart("151.26") + distance("4", "mi")))).toEqual([[6437, 151.3]]);
    // A leg of a multisport workout has its own numbers, before or after the workout's.
    expect(read(tag("", leg + heart("150") + distance("5", "km")))).toEqual([[5000, 150]]);
    expect(read(tag("", heart("150") + distance("5", "km") + leg))).toEqual([[5000, 150]]);
    // Exports from before iOS 16.
    expect(read(tag('totalDistance="5.2" totalDistanceUnit="km"', ""))).toEqual([[5200, undefined]]);
    // Sensor glitches and units it doesn't know.
    expect(read(tag("", heart("400") + distance("5", "furlong")))).toEqual([[undefined, undefined]]);
    // Read a few characters at a time, as it arrives from a big file.
    const collector = new AppleHealthCollector();
    for (const piece of `<HealthData>${tag("", leg + heart("150") + distance("5", "km"))}</HealthData>\n`.match(/[^]{1,7}/g)!) collector.push(piece);
    expect(collector.finish().workouts).toMatchObject([{ distanceMeters: 5000, averageHeartRate: 150 }]);
  });

  it("counts a session saved by two apps once, using the Watch's copy", () => {
    const { workouts } = collectAppleHealthXml(
      workout("Running", "07:01:00", "07:39:00", "Strava") +
        workout("Running", "07:00:00", "07:40:00", "Apple Watch") +
        workout("Yoga", "07:45:00", "08:15:00", "Strava"),
    );
    expect(workouts.map((w) => [w.name, w.minutes])).toEqual([["Run", 40], ["Yoga", 30]]);
  });

  it("gives the same result when the file arrives in small pieces", () => {
    const xml =
      workout("Cycling", "07:00:00", "08:00:00", "Apple Watch") + symptom("Dizziness", "HKCategoryValueSeverityMild");
    const collector = new AppleHealthCollector();
    for (let i = 0; i < xml.length; i += 7) collector.push(xml.slice(i, i + 7));
    expect(collector.finish()).toEqual(collectAppleHealthXml(xml));
  });
});
