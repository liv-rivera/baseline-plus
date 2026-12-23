// The safety rules as a check on wording. Tests run it over every sentence the analyses can
// produce, the panels that show them and the research library, so a new analysis can't break one.

const ACTIVITY = "(?:train(?:ing)?|exercis(?:e|ing)|activity|minutes|sessions?|mileage|workouts?|intensity)";
const SYMPTOM = "(?:symptoms?|flares?|crash(?:es)?|pain|fatigue|dizziness|energy|attacks?)";

const RULES: Array<{ rule: string; pattern: RegExp }> = [
  { rule: "Never suggest training more.", pattern: new RegExp(`\\b(?:${ACTIVITY} (?:more(?! \\w+ly)|harder|longer)|(?:increase|add|build up|step up|push) (?:your |more |up )*${ACTIVITY}(?! effort)|push through|do more|ready for more|safe to (?:train|exercise|do|increase))\\b`, "i") },
  { rule: "Never set a target or a safe amount.", pattern: /(?<!isn't a safe amount to )\b(?:aim for|your (?:target|limit|safe amount) is|stay (?:under|below) \d|you should|you need to|try to)\b/i },
  // Early signs can say that days look like the ones before past flares. They can't say one is coming.
  { rule: "Never say a flare is coming.", pattern: new RegExp(`\\b(?:${SYMPTOM} (?:is|are) (?:likely|coming|due|expected)|(?:will|going to|likely to|about to) (?:cause |have |get |trigger )?(?:a |an |your |more )?${SYMPTOM}|(?:flare|crash) (?:risk|warning|forecast)|at risk of)\\b`, "i") },
  { rule: "Never show an injury risk.", pattern: /\b(?:injury[- ]risk (?:is|of|:)|risk of injury|likely to (?:get )?injur)/i },
  // "Not what caused it" is the app keeping to the rule.
  { rule: "Never say what caused a symptom.", pattern: /(?<!not what )(?<!never says what )\b(?:caused|causes|triggered|triggers|led to|leads to|because of your|due to your|made your)\b/i },
  { rule: "Never claim the app improves symptoms.", pattern: new RegExp(`(?<!claim that )\\b(?:tracking|baseline\\+|this app) (?:will |can |helps? )?(?:improves?|reduces?|treats?|eases?|cures?) (?:your )?${SYMPTOM}\\b`, "i") },
];

/** The safety rules a piece of text breaks. Empty when it's fine. */
export const brokenRules = (text: string) => RULES.filter(({ pattern }) => pattern.test(text)).map(({ rule }) => rule);
