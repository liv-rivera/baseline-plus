// Gentler versions of a workout for a day when something is bothering you.
//
// Rules, tested over every combination in swaps.test.ts:
// - A swap is never longer than the planned workout or harder than it. Every one is easy effort.
// - It keeps the planned length unless what was picked is a reason to do less, so nobody loses
//   a workout they could have had (Liv, 25 December 2026). See `length` on each rule.
// - Picking more things never makes a swap longer, and only makes the list stricter.
// - Resting is always offered, and after a crash it's the only thing offered (NICE NG206).
// - No water and no riding outdoors when someone could faint or run short of breath.
// - The wording follows src/lib/research/wording.ts, like everything else the app says.
//
// The sources back the direction of each rule, such as sitting instead of standing with POTS.
// Which ones keep their length, and how much the others lose, is our own pick. No clinician has reviewed any of it (docs/testflight.md).

export type Activity = 'run' | 'ride' | 'walk' | 'swim' | 'strength' | 'yoga';
export type Trouble = 'dizzy' | 'tired' | 'joints' | 'heat' | 'breath' | 'head' | 'stomach' | 'crash';

export const ACTIVITIES: { id: Activity; label: string }[] = [
  { id: 'run', label: 'Run' },
  { id: 'ride', label: 'Ride' },
  { id: 'walk', label: 'Walk' },
  { id: 'swim', label: 'Swim' },
  { id: 'strength', label: 'Strength' },
  { id: 'yoga', label: 'Yoga' },
];

export const LENGTHS = [15, 30, 45, 60, 90] as const;

type Move = {
  id: string;
  title: string;
  how: string;
  /** How the body is held. Lying down asks the least of someone who gets dizzy upright. */
  posture: 'upright' | 'seated' | 'lying' | 'water';
  place: 'indoors' | 'outdoors' | 'pool';
  /** Jolts the joints, head and stomach. */
  impact?: boolean;
  /** Weights, or work for the stomach muscles. */
  strain?: boolean;
  /** Not something to do for an hour, whatever was planned. */
  brief?: boolean;
};

const MOVES = {
  easyRun: {
    title: 'An easy run with walk breaks',
    how: 'Slow enough to talk, walking whenever you like. A loop close to home makes it easy to stop.',
    posture: 'upright',
    place: 'outdoors',
    impact: true,
  },
  indoorRun: {
    title: 'An easy treadmill run',
    how: 'Slow enough to talk, in a cool room with a fan. Walk whenever you like.',
    posture: 'upright',
    place: 'indoors',
    impact: true,
  },
  easyRide: {
    title: 'An easy, flat ride',
    how: 'Light gears and no hills. A loop close to home makes it easy to stop.',
    posture: 'seated',
    place: 'outdoors',
  },
  indoorBike: {
    title: 'An easy indoor bike',
    how: 'Light resistance, in a cool room. A bike with a backrest is the gentlest, if there is one.',
    posture: 'seated',
    place: 'indoors',
  },
  flatWalk: {
    title: 'A slow walk on flat ground',
    how: 'Somewhere with places to sit, and close to a toilet if that helps.',
    posture: 'upright',
    place: 'outdoors',
  },
  indoorWalk: {
    title: 'A slow walk indoors',
    how: 'A treadmill, a shopping centre or laps of the hallway. Sit down whenever you like.',
    posture: 'upright',
    place: 'indoors',
  },
  easySwim: {
    title: 'An easy swim',
    how: 'Any stroke, with a rest at each end. Go when a lifeguard is there, and stay near the side.',
    posture: 'water',
    place: 'pool',
  },
  poolWalk: {
    title: 'Walking in the shallow end',
    how: 'The water takes some of your weight. Go when a lifeguard is there, and stay near the side.',
    posture: 'water',
    place: 'pool',
  },
  lighterStrength: {
    title: 'The same exercises, much lighter',
    how: 'Fewer sets, light weights and long rests, stopping well before it gets hard.',
    posture: 'upright',
    place: 'indoors',
    strain: true,
  },
  seatedMoves: {
    title: 'Seated strength without weights',
    how: 'On a sturdy chair: slow arm raises, straightening one leg at a time, heel raises. Skip any that hurt.',
    posture: 'seated',
    place: 'indoors',
    brief: true,
  },
  slowYoga: {
    title: 'A slower yoga session',
    how: 'Fewer standing poses, long rests, and nothing with your head below your heart.',
    posture: 'upright',
    place: 'indoors',
  },
  chairYoga: {
    title: 'Chair yoga',
    how: 'Slow movements sitting down, with your head up and no deep bends or twists.',
    posture: 'seated',
    place: 'indoors',
    brief: true,
  },
  floorStretch: {
    title: 'Gentle stretching lying down',
    how: 'On a bed or a mat, in a cool, quiet room. Afterwards, sit for a minute before you stand up.',
    posture: 'lying',
    place: 'indoors',
    brief: true,
  },
} satisfies Record<string, Omit<Move, 'id'>>;

type MoveId = keyof typeof MOVES;

/** The closest to the planned workout first. Every list ends with the two that suit anyone. */
const CLOSEST: Record<Activity, MoveId[]> = {
  run: ['easyRun', 'indoorRun', 'flatWalk', 'indoorBike', 'indoorWalk', 'poolWalk'],
  ride: ['easyRide', 'indoorBike', 'flatWalk', 'indoorWalk', 'poolWalk'],
  walk: ['flatWalk', 'indoorWalk', 'poolWalk', 'indoorBike'],
  swim: ['easySwim', 'poolWalk', 'indoorBike', 'flatWalk', 'indoorWalk'],
  strength: ['lighterStrength', 'seatedMoves', 'indoorBike', 'flatWalk'],
  yoga: ['slowYoga'],
};
const FOR_ANYONE: MoveId[] = ['chairYoga', 'floorStretch'];

type Rule = {
  id: Trouble;
  label: string;
  fits: (move: Omit<Move, 'id'>) => boolean;
  /** `same` keeps the planned length, `capped` keeps up to 30 minutes of it, `half` halves it. */
  length: 'same' | 'capped' | 'half';
  /** Why the swaps look the way they do. */
  why: string;
  source: { title: string; url: string };
};

export const TROUBLES: Rule[] = [
  {
    id: 'dizzy',
    label: 'Dizzy or lightheaded',
    fits: ({ posture, place }) => place === 'indoors' && posture !== 'upright',
    // The review's programme starts with 25 to 30 minutes, lying back or seated.
    length: 'capped',
    why: 'Only sitting or lying down, only indoors, and up to 30 minutes. With POTS, programmes usually start off your feet with sessions of about that length.',
    source: { title: 'Review of exercise and POTS', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6289756' },
  },
  {
    id: 'tired',
    label: 'Very tired',
    fits: () => true,
    // It can also be the start of a crash, and the app can't tell the two apart.
    length: 'half',
    why: 'Shorter and slower, with room to stop early. Fatigue can come on quickly.',
    source: { title: 'US Veterans Affairs, exercise and MS', url: 'https://www.va.gov/MS/TREATING_MS/Whole_Health/Exercise_Tips_for_MS.asp' },
  },
  {
    id: 'joints',
    label: 'Joint pain',
    fits: ({ impact, strain }) => !impact && !strain,
    length: 'same',
    why: 'Nothing that jolts and no weights. Leave out any movement that hurts, and rest a joint that is hot or swollen.',
    source: { title: 'Arthritis UK, moving during a flare', url: 'https://www.arthritis-uk.org/news/2025/january/how-to-maintain-movement-during-a-flare-up/' },
  },
  {
    id: 'heat',
    label: 'Heat',
    fits: ({ place }) => place !== 'outdoors',
    length: 'same',
    why: 'Indoors with a fan or air conditioning, or in a cool pool. Heat can make symptoms worse, in MS for one.',
    source: { title: 'US Veterans Affairs, exercise and MS', url: 'https://www.va.gov/MS/TREATING_MS/Whole_Health/Exercise_Tips_for_MS.asp' },
  },
  {
    id: 'breath',
    label: 'Wheezy or breathless',
    fits: ({ place, impact, strain }) => place === 'indoors' && !impact && !strain,
    length: 'half',
    why: 'Shorter. Treat the wheeze first and wait until it has settled. Then indoors, away from cold air and chlorine, with your reliever inhaler beside you if you have one.',
    source: { title: 'Asthma + Lung UK, exercise and asthma', url: 'https://asthmaandlung.org.uk/conditions/asthma/asthma-triggers/when-exercise-triggers-your-asthma' },
  },
  {
    id: 'head',
    label: 'Headache or migraine',
    fits: ({ place, impact, strain }) => place !== 'pool' && !impact && !strain,
    length: 'half',
    why: 'Shorter, and nothing strenuous. Even moving around makes a migraine worse for many people, while some find stretching or yoga helps them cope.',
    source: { title: 'The Migraine Trust, exercise', url: 'https://migrainetrust.org/live-with-migraine/self-management/exercise' },
  },
  {
    id: 'stomach',
    label: 'Stomach trouble',
    fits: ({ place, impact, strain }) => place !== 'pool' && !impact && !strain,
    length: 'same',
    why: 'Nothing that jolts, and easy to leave for the toilet at any point.',
    source: {
      title: "Crohn's & Colitis UK, being active",
      url: 'https://www.crohnsandcolitis.org.uk/info-support/information-about-crohns-and-colitis/all-information-about-crohns-and-colitis/living-with-crohns-or-colitis/being-active-with-crohns-or-colitis',
    },
  },
  {
    id: 'crash',
    label: 'In a crash after effort',
    fits: () => false,
    length: 'half',
    why: 'With ME/CFS, the advice in a flare-up is to cut back, and not to return to usual until it has passed.',
    source: { title: 'NICE guideline on ME/CFS', url: 'https://www.nice.org.uk/guidance/ng206/chapter/Recommendations' },
  },
];

export type Swap = Move & { minutes: number };

export type Swaps = {
  /** At least one swap is as long as the plan. */
  sameLength: boolean;
  rest: { title: string; text: string };
  /** At most three, the closest to the plan first. Empty after a crash. */
  swaps: Swap[];
  why: Pick<Rule, 'id' | 'label' | 'why' | 'source'>[];
};

const MOST_SHOWN = 3;

/** How long a swap for something short can be, in minutes. */
const BRIEF = 30;

const part = (planned: number, divisor: number) => Math.max(5, Math.floor(planned / divisor / 5) * 5);

/**
 * As long as the plan where that's reasonable. A third for two reasons to do less, or for three
 * things of any kind at once. Someone who crashes after effort never gets more than half, because
 * how they feel now doesn't show what the effort will do tomorrow.
 */
function gentlerMinutes(planned: number, rules: Rule[], crashProne: boolean) {
  const halves = rules.filter(({ length }) => length === 'half').length;
  if (halves > 1 || rules.length > 2) return part(planned, 3);
  const minutes = halves || crashProne ? part(planned, 2) : planned;
  return rules.some(({ length }) => length === 'capped') ? Math.min(minutes, BRIEF) : minutes;
}

function restFor(troubles: Trouble[]): Swaps['rest'] {
  if (troubles.includes('crash'))
    return { title: 'Rest today', text: 'No workout to swap to this time. The plan can wait until the crash has passed.' };
  if (troubles.length > 2)
    return { title: 'Resting is a good swap', text: 'That is a lot at once. Skipping today is a perfectly good choice.' };
  if (troubles.includes('tired'))
    return {
      title: 'Resting is a good swap',
      text: 'If effort tends to set you back the day after, resting is the safer choice today.',
    };
  return { title: 'Resting counts too', text: 'Skipping today is a perfectly good choice.' };
}

/**
 * null until something is picked, because there's nothing to swap for.
 * `crashProne` is for people who said they have ME/CFS or Long COVID.
 */
export function findSwaps(activity: Activity, planned: number, picked: Trouble[], crashProne = false): Swaps | null {
  const rules = TROUBLES.filter(({ id }) => picked.includes(id));
  if (!rules.length) return null;
  const minutes = gentlerMinutes(planned, rules, crashProne);
  const swaps = [...CLOSEST[activity], ...FOR_ANYONE]
    .filter((id) => rules.every(({ fits }) => fits(MOVES[id])))
    .slice(0, MOST_SHOWN)
    .map((id): Swap => {
      const move: Omit<Move, 'id'> = MOVES[id];
      return { id, ...move, minutes: move.brief ? Math.min(minutes, BRIEF) : minutes };
    });
  return {
    sameLength: swaps.some((swap) => swap.minutes === planned),
    rest: restFor(picked),
    swaps,
    why: rules.map(({ id, label, why, source }) => ({ id, label, why, source })),
  };
}

export const GET_HELP =
  'Skip exercise and get medical help for chest pain or tightness, fainting, dizziness that is new or much worse than you are used to, a racing or uneven heartbeat that will not settle, or trouble breathing at rest. If it is severe, call emergency services.';
