import { collectGarmin, garminWanted } from "@/lib/fileImports/garmin";
import { collectOura, ouraWanted } from "@/lib/fileImports/oura";
import { collectStrava, stravaWanted } from "@/lib/fileImports/strava";
import type { ExportSourceConfig } from "./ExportImport";
import { garminGuide, ouraGuide, stravaGuide } from "./serviceGuides";

// What each service's panel says, and how its export is read. The picture
// guides are in serviceGuides.tsx.

export const garminSource: ExportSourceConfig = {
  id: "garmin",
  name: "Garmin",
  intro:
    "Bring in daily steps, active calories, sleep, resting heart rate, overnight HRV and breathwork sessions from your Garmin Connect data export.",
  guide: garminGuide,
  dropTitle: "Drop your Garmin export here",
  dropHelp: "The zip or its folder. It's read here in your browser, and only daily totals are sent to Baseline.",
  wanted: garminWanted,
  collect: collectGarmin,
  missing:
    "This doesn't look like a Garmin Connect export. It should have a DI_CONNECT folder with daily summary and sleep files in it.",
  vitals: true,
  whatGetsImported: (
    <p>
      Steps and active calories from Garmin&apos;s daily summaries, and sleep (deep, light and REM) counted toward the
      day you woke up. Resting heart rate and overnight HRV are saved for each day and used by the check-in questions.
      Garmin measures HRV as RMSSD, which runs higher than Apple Health&apos;s SDNN, so the two are kept apart. Breathwork
      and meditation activities count as breathwork minutes. Workouts, routes and the raw watch files aren&apos;t read.
    </p>
  ),
};

export const stravaSource: ExportSourceConfig = {
  id: "strava",
  name: "Strava",
  intro:
    "Bring in your workouts from your Strava archive. Each workout's calories count toward Move for the day, and the workouts show up as that day's Move breakdown.",
  guide: stravaGuide,
  dropTitle: "Drop your Strava archive here",
  dropHelp: "The zip, its folder, or activities.csv. It's read here in your browser, and only daily totals are sent.",
  wanted: stravaWanted,
  collect: (files) => collectStrava(files),
  missing: "This doesn't look like a Strava archive. It should have an activities.csv file in it.",
  vitals: false,
  whatGetsImported: (
    <p>
      Every workout in activities.csv that has calories, filed under the day it started in your current time zone. Move
      for that day is the sum of the workouts&apos; calories, so it&apos;s lower than an all-day total from a watch.
      Strava doesn&apos;t record steps, sleep or all-day calories, so those stay blank. Routes, photos and the activity
      files aren&apos;t read.
    </p>
  ),
};

export const ouraSource: ExportSourceConfig = {
  id: "oura",
  name: "Oura",
  intro:
    "Bring in steps, active calories, sleep, HRV, resting heart rate and breathing sessions from your Oura data export. It works without an active membership.",
  guide: ouraGuide,
  dropTitle: "Drop your Oura export here",
  dropHelp: "The zip, its folder, or its CSV files. It's read here in your browser, and only daily totals are sent.",
  wanted: ouraWanted,
  collect: collectOura,
  missing:
    "This doesn't look like an Oura export. It should have files called dailyactivity and sleepmodel (CSV or JSON) in it.",
  vitals: true,
  whatGetsImported: (
    <p>
      Steps and active calories from Oura&apos;s daily activity, and total sleep for the day you woke up (naps
      included, rest mode left out). HRV and resting heart rate come from your main sleep each night, the same numbers
      the Oura app shows, and are used by the check-in questions. Oura measures HRV as RMSSD, which runs higher than
      Apple Health&apos;s SDNN, so the two are kept apart. Breathing and meditation sessions count as breathwork minutes.
    </p>
  ),
};

export const EXPORT_IMPORT_SOURCES = [garminSource, stravaSource, ouraSource];
