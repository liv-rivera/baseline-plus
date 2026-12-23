# Finding flares, and why the app rarely predicts them

The code is `src/lib/flares.ts`. This page says how it works, how it was tested, and what the tests can't show.

## What counts as a flare

Every answer is compared with the person's own middle answer over the 42 days before it. Nobody is compared with anyone else.

1. **A harder day** is one where the answers are on average at least half a point worse than usual, and at least 1.5 times this person's normal day-to-day spread. Two symptoms have to be up by a point or more. If only one symptom was answered, it has to be up by 1.5.
2. **A flare** is three harder days within five. It ends after two check-ins in a row that aren't harder.
3. **The person's own answer wins.** "Flare today: yes" is a flare whatever the scores say. "No" means the day isn't counted.

Soreness is left out, because two or three days of it after training is normal. So are custom scores where the app can't tell whether 5 is the good or the bad end.

## Early signs

The signs are fixed in advance: symptoms up, HRV down and resting heart rate up, averaged over three days and measured against the person's own usual. Nothing is fitted to them, because a handful of flares is too few to learn from.

The app then tries the signs on the person's last year. They're only shown if all of these hold:

- at least 5 past flares, and the signs came up at least 6 times
- a flare started within 5 days at least a third of the time
- the signs came before at least a third of the flares (the three days after a flare are skipped, because their averages still include it)
- fewer than 1 in 20 mismatched calendars did as well (the same luck check as "What lines up")

When they pass, the app always says how often they came up and how often a flare followed. When they don't, it says that too. It never says a flare is coming, and never says anything about training because of them.

## Test on real diaries

Flaredown published its users' symptom diaries. We used the version that runs from May 2015 to November 2017 and kept the 278 people with at least 28 comparable days (28,173 days in all).

| Question | Result |
| --- | --- |
| How many flares does the definition find? | 1.0 per person per 90 days. The middle one lasted 4 days. 49% of people had none. |
| Does it match what people said? | 47 people had tagged some days as a flare, crash, relapse or bad day themselves. 15% of those days fell in a detected flare, against 4% of their other days. |
| Can scores alone say a flare is coming? | Not well enough to use. See below. |

The scores miss most of the days people call a flare. That's why marking one yourself always counts.

For prediction, models were fitted on 160 people and tested on 118 others. Ranking is the chance that a day before a flare scores higher than an ordinary day, where 0.5 is a coin toss. A flare started within 5 days of 6.1% of days.

| Method | Ranking | Right when it warned | Flares caught |
| --- | --- | --- | --- |
| Today's scores against usual | 0.59 | | |
| Logistic regression, 11 measures | 0.64 | 14% (10 to 18%) | 12% |
| Boosted trees, 11 measures | 0.65 | 18% (14 to 22%) | 16% |

The models were a little better than looking at today's scores, but at least four in five warnings were wrong. So the app has no trained model. Running the app's own early-signs test on the same diaries showed early signs to nobody: 8 people had enough flares to test, and a flare followed 27 of the 192 times the signs came up.

## Test on made-up people

The bench builds people whose flares are known (`npm run bench:analysis`, 200 people with a year of days each).

| Question | Result |
| --- | --- |
| Planted flares found | 55% |
| Found, but not a planted flare | 19% |
| Early signs shown when nothing comes before a flare | 0% |
| Early signs shown when heart readings move strongly 3 days before | 52% |

## What this doesn't show

- **Heart readings haven't been tested on real flares.** Flaredown's diaries don't have any. A study of 309 people with IBD found they change before flares, but as a group difference. The per-person check is there because we don't know.
- The limits were chosen with these diaries and made-up people in view, and the test half was looked at more than once along the way. That could make the results look slightly better than they would on new people.
- Flaredown's users chose to track, and many tracked a dozen symptoms or more. Someone tracking three will look different.
- No clinician has reviewed the definition.

## Running it again

The data is Flaredown's "Chronic illness: symptoms, treatments and triggers", licensed CC BY-NC-SA 4.0. Get it from [Kaggle](https://www.kaggle.com/datasets/flaredown/flaredown-autoimmune-symptom-tracker) and keep it out of this repo. A newer download will give slightly different numbers.

```bash
pip install numpy "scikit-learn>=1.10"
python3 scripts/flare-study/study.py fd-export.csv        # the definition and the models
FLAREDOWN_CSV=fd-export.csv npm run bench:diaries         # the app's own code
```
