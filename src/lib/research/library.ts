import type { AnalysisName } from "../analysis/analyses";

// The research behind what Baseline+ shows, and what each finding lets the app say.
// Most entries come from the evidence review of 21 December 2026, and the flare entries from 23 December. No clinician has reviewed it.
//
// Rules for adding one:
// - Link to a page you have read, and say so in `limits` when it's only a summary of the study.
// - `strength` is how far to trust the finding for the people this app is for. A good study of
//   athletes is still only moderate evidence for someone with a chronic illness.
// - `appDoes` describes the app. It never tells the reader what to do.

export type Strength = "guideline" | "moderate" | "weak";

export type ResearchEntry = {
  /** Used in links, so don't change one after it ships. */
  id: string;
  topic: "after training" | "sleep and heart readings" | "flares" | "what the app leaves out" | "conditions";
  finding: string;
  /** Who was studied, or the condition it covers. */
  covers: string;
  strength: Strength;
  limits: string;
  appDoes: string;
  sources: Array<{ title: string; url: string }>;
};

export const STRENGTHS: Record<Strength, string> = {
  guideline: "Clinical guideline",
  moderate: "Moderate evidence",
  weak: "Weak evidence",
};

const NICE = { title: "NICE guideline NG206", url: "https://www.nice.org.uk/guidance/ng206/chapter/Recommendations" };
const EULAR = { title: "EULAR physical activity recommendations, 2025 update", url: "https://orbi.uliege.be/bitstream/2268/344456/1/Raush%20EULAR%20Physical%20activity%20recommendation%202026.pdf" };

export const RESEARCH = [
  {
    id: "delayed-symptoms",
    topic: "after training",
    finding: "In ME/CFS, symptoms typically get worse 12 to 48 hours after activity, and can stay worse for days or weeks.",
    covers: "ME/CFS",
    strength: "guideline",
    limits: "Studies disagree on the exact timing, and it's less clear for other conditions.",
    appDoes: "Follows symptoms for three days after training, not just the next morning.",
    sources: [NICE, { title: "Review of symptom timing after exertion", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10725970/" }],
  },
  {
    id: "session-effort",
    topic: "after training",
    finding: "Minutes multiplied by how hard a session felt, from 0 to 10, is a valid measure of training load.",
    covers: "Athletes",
    strength: "moderate",
    limits: "In 76 cancer survivors, effort explained only about 7% of the heart rate differences between sessions.",
    appDoes: "Sizes sessions by minutes and effort once most training days have an effort answer. It doesn't treat effort as a stand-in for heart rate.",
    sources: [
      { title: "Review of session effort", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5673663/" },
      { title: "Effort and heart rate in cancer survivors", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12836964/" },
    ],
  },
  {
    id: "normal-soreness",
    topic: "after training",
    finding: "Muscle soreness for 48 to 72 hours after exercise is normal.",
    covers: "Arthritis",
    strength: "guideline",
    limits: "This comes from the guideline's discussion, not one of its formal recommendations.",
    appDoes: "Leaves soreness out when it counts how often symptoms went up after a session.",
    sources: [EULAR],
  },
  {
    id: "morning-readings",
    topic: "sleep and heart readings",
    finding: "Lower morning HRV and a higher heart rate went with worse symptoms later that day.",
    covers: "4,244 people using the Visible app",
    strength: "weak",
    limits: "The summary is by the company that sells the app, and we couldn't open the paper to check how big the difference was.",
    appDoes: "Compares readings with the person's own usual range, and never treats one day's reading as a sign of a crash.",
    sources: [{ title: "Visible's summary of its study", url: "https://www.makevisible.com/blog/our-new-research-morning-biometrics-nature" }],
  },
  {
    id: "carry-over",
    topic: "sleep and heart readings",
    finding: "One person's days affect each other, so what happened on one day can carry over into the next.",
    covers: "Studies that follow one person at a time",
    strength: "moderate",
    limits: "This is a methods paper with one person's records as its example, not a study of a condition.",
    appDoes: "Compares each day with the days around it, then checks whether the same pattern would turn up by luck.",
    sources: [{ title: "Methods paper on single-person studies", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6087468" }],
  },
  {
    id: "how-you-feel",
    topic: "sleep and heart readings",
    finding: "How people said they felt responded to training more consistently than device measures did.",
    covers: "Athletes, in a review of 56 studies",
    strength: "moderate",
    limits: "It didn't cover people with chronic illness, and only included studies up to 2014.",
    appDoes: "Lets a check-in outrank the readiness score.",
    sources: [{ title: "Review of 56 studies", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4789708" }],
  },
  {
    id: "readings-before-flares",
    topic: "flares",
    finding: "Heart rate, resting heart rate and HRV differed between flares and remission, and started to change up to 7 weeks before.",
    covers: "309 people with inflammatory bowel disease",
    strength: "weak",
    limits: "We could only read the summary. It shows a difference across the whole group, not how often a warning to one person would be right.",
    appDoes: "Tests HRV and resting heart rate against your own past flares before showing them as an early sign.",
    sources: [{ title: "Mount Sinai study of wearables and IBD", url: "https://scholars.mssm.edu/en/publications/physiological-data-collected-from-wearable-devices-identify-and-p/" }],
  },
  {
    id: "warnings-are-often-wrong",
    topic: "flares",
    finding: "A model reading a week of daily scores was right about 53% of the time when it said that week was a flare.",
    covers: "20 people with rheumatoid arthritis, over 3 months",
    strength: "weak",
    limits: "It recognized flares people were already in, which is easier than seeing one ahead. In our own test on 118 people’s public symptom diaries, warnings were right less than 1 time in 5.",
    appDoes: "Keeps early signs hidden unless they held up in your own records, and always shows how often they were wrong.",
    sources: [{ title: "Smartphone study of arthritis flares", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11134244/" }],
  },
  {
    id: "differs-by-person",
    topic: "flares",
    finding: "Overnight wearable readings said something about the next day’s migraine for 5 of 10 people, and nothing for the rest.",
    covers: "10 people with migraine",
    strength: "weak",
    limits: "It’s a very small preprint that hasn’t been peer reviewed.",
    appDoes: "Never assumes that what came before one person’s flares comes before another’s.",
    sources: [{ title: "Preprint on smartwatches and migraine", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12687821/" }],
  },
  {
    id: "heart-rate-varies",
    topic: "flares",
    finding: "When the same short running test was repeated, heart rate typically differed by about 1.6 percentage points of maximum.",
    covers: "Team sport players, mostly male footballers, in a review of 30 studies",
    strength: "moderate",
    limits: "Those were controlled tests. Outdoors, heat and hills add to the difference. We haven’t found a study that compares one person’s heart rate at the same pace in and out of a flare.",
    appDoes: "Compares each workout in a flare with several of your own at a similar pace, and calls a difference clear only when it’s at least 3 bpm and unlikely to be luck.",
    sources: [{ title: "Review of heart rate in repeated running tests", url: "https://link.springer.com/article/10.1186/s40798-023-00564-w" }],
  },
  {
    id: "no-cause",
    topic: "what the app leaves out",
    finding: "People with steadier activity had fewer symptoms, but the study couldn't show which came first.",
    covers: "257 people with long-term pain or fatigue",
    strength: "weak",
    limits: "It looked at one point in time.",
    appDoes: "Says what happened together, and never says what caused a symptom.",
    sources: [{ title: "Study of activity patterns", url: "https://pubmed.ncbi.nlm.nih.gov/27322396/" }],
  },
  {
    id: "no-injury-score",
    topic: "what the app leaves out",
    finding: "Training-load numbers can't reliably guide injury prevention.",
    covers: "Athletes",
    strength: "weak",
    limits: "This is an expert commentary on earlier studies of athletes, not a new study.",
    appDoes: "Doesn't show an injury-risk score.",
    sources: [{ title: "Commentary on training load and injury", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7534945" }],
  },
  {
    id: "tracking-is-not-treatment",
    topic: "what the app leaves out",
    finding: "Three trials of tracking or pacing tools found no significant benefit for their main measure.",
    covers: "Long COVID, ME/CFS, POTS and long-term pain",
    strength: "moderate",
    limits: "One is a preprint that hasn't been peer reviewed, and for one we could only read a summary.",
    appDoes: "Doesn't claim that tracking improves symptoms.",
    sources: [
      { title: "Summary of a pacing app trial in Long COVID", url: "https://www.mecfsatlas.com/evidence/sanal-hayes-2026-digital-platform" },
      { title: "Preprint on wearable-based pacing lessons", url: "https://www.researchsquare.com/article/rs-11802807/v1" },
      { title: "Trial of personal experiments for pain", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6233756" },
    ],
  },
  {
    id: "me-cfs",
    topic: "conditions",
    finding: "People with ME/CFS are advised to stay within their energy limits. Programmes with fixed increases, such as graded exercise, shouldn't be offered.",
    covers: "ME/CFS",
    strength: "guideline",
    limits: "It's guidance for care in England, and care elsewhere may differ.",
    appDoes: "Never suggests doing more, and changes its wording for anyone tracking crashes.",
    sources: [NICE],
  },
  {
    id: "long-covid",
    topic: "conditions",
    finding: "Checking for symptoms that get worse after exertion should come before any activity advice.",
    covers: "Long COVID",
    strength: "guideline",
    limits: "It isn't everyone. In one study, 2 of 34 people got worse after an exercise test.",
    appDoes: "Uses the same careful wording as for ME/CFS when someone tracks crashes.",
    sources: [
      { title: "World Physiotherapy briefing paper", url: "https://world.physio/sites/default/files/2021-07/Briefing-Paper-9-Long-Covid-FINAL-English-202107.pdf" },
      { title: "Exercise test study", url: "https://pubmed.ncbi.nlm.nih.gov/40337174/" },
    ],
  },
  {
    id: "pots",
    topic: "conditions",
    finding: "Exercise programmes improved heart rate in all 7 studies reviewed, usually starting lying down.",
    covers: "POTS",
    strength: "weak",
    limits: "Five of the 7 had a high risk of bias, and up to 59% of people dropped out.",
    appDoes: "Shows what followed each person's own sessions, and leaves exercise programmes to their care team.",
    sources: [{ title: "Review of 7 studies", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12071195/" }],
  },
  {
    id: "arthritis",
    topic: "conditions",
    finding: "Physical activity is safe and part of standard care. Self-monitoring is recommended, and wearables can be considered.",
    covers: "Arthritis",
    strength: "guideline",
    limits: "It doesn't test an app like this one.",
    appDoes: "Shows whether symptoms settled after each session.",
    sources: [EULAR],
  },
  {
    id: "fibromyalgia",
    topic: "conditions",
    finding: "Aerobic and strength exercise has the strongest rating in the EULAR recommendations.",
    covers: "Fibromyalgia",
    strength: "guideline",
    limits: "Pain may rise at first. This comes from a plain-language summary.",
    appDoes: "Shows pain in the days after training without calling a rise good or bad.",
    sources: [{ title: "University of Aberdeen summary", url: "https://www.abdn.ac.uk/iahs/academic/epidemiology/our-research/plain-language-summaries/fibromyalgia-management/" }],
  },
  {
    id: "hypermobility",
    topic: "conditions",
    finding: "Pain improved with exercise in 4 of the 7 studies that measured it.",
    covers: "Hypermobility and EDS",
    strength: "weak",
    limits: "The studies had 330 people in total.",
    appDoes: "Makes no claims about exercise for this condition.",
    sources: [{ title: "Review of exercise studies", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9214343" }],
  },
  {
    id: "migraine",
    topic: "conditions",
    finding: "Aerobic exercise cut migraine days by about 0.6 a month.",
    covers: "Migraine",
    strength: "moderate",
    limits: "That's a small effect.",
    appDoes: "Counts a migraine attack as a flare when it looks at the days after a session.",
    sources: [{ title: "Review of aerobic exercise and migraine", url: "https://pubmed.ncbi.nlm.nih.gov/30764753/" }],
  },
  {
    id: "type-1-diabetes",
    topic: "conditions",
    finding: "Low blood sugar is most likely 6 to 15 hours after exercise, and the risk can last 48 hours.",
    covers: "Type 1 diabetes",
    strength: "guideline",
    limits: "A daily score can't catch this.",
    appDoes: "Doesn't comment on blood sugar. That's a job for a glucose monitor.",
    sources: [{ title: "American Diabetes Association position statement", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414" }],
  },
] as const satisfies readonly ResearchEntry[];

export type ResearchId = (typeof RESEARCH)[number]["id"];

/** Conditions people can track that the review hasn't covered yet. */
export const NOT_REVIEWED = ["Gut conditions", "asthma", "lupus", "mast cell disorders"];

/** The entries each analysis rests on. A new analysis doesn't compile without one. */
export const EVIDENCE: Record<AnalysisName, [ResearchId, ...ResearchId[]]> = {
  afterTraining: ["delayed-symptoms", "session-effort", "normal-soreness", "no-cause"],
  linesUp: ["morning-readings", "carry-over", "no-cause"],
  flares: ["warnings-are-often-wrong", "readings-before-flares", "differs-by-person", "carry-over"],
  sameEffort: ["heart-rate-varies", "session-effort", "differs-by-person", "no-cause"],
};

/** Where an entry is on the research page. */
export const researchLink = (id: ResearchId) => `/research#${id}`;

/** What the phone app needs to show the evidence beside a result. */
export const evidenceFor = (analysis: AnalysisName) =>
  EVIDENCE[analysis].map((id) => {
    const { finding, strength } = RESEARCH.find((entry) => entry.id === id)!;
    return { id, finding, strength: STRENGTHS[strength], link: researchLink(id) };
  });
