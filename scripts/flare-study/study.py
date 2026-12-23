"""Can symptom scores alone say when a flare is coming?

Runs on Flaredown's public symptom diaries ("Chronic illness: symptoms, treatments and triggers",
CC BY-NC-SA 4.0, https://www.kaggle.com/datasets/flaredown/flaredown-autoimmune-symptom-tracker).
The data isn't in this repo. Results are written up in docs/flares.md.

    pip install numpy "scikit-learn>=1.10"
    python3 scripts/flare-study/study.py path/to/fd-export.csv

A flare is defined exactly as in src/lib/flares.ts. People are split in half: models are fitted on
one half, and every number printed is from the other half, which the models never saw.
"""

import csv
import hashlib
import sys
import warnings
from collections import defaultdict
from datetime import date

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore", category=RuntimeWarning)  # means of days with no answers

# The same numbers as FLARE_RULES and EARLY_SIGN_RULES.
USUAL_DAYS, MIN_USUAL, MIN_SHIFT, MIN_SPREADS, MIN_ALONE = 42, 10, 0.5, 1.5, 1.5
START_DAYS, START_WITHIN, END_AFTER, MAX_GAP = 3, 4, 2, 5
AHEAD = 5
MIN_DAYS = 28
# Tags people added themselves that say a day was a flare.
FLARE_WORDS = ("flare", "crash", "bad day", "relapse")
NOT_FLARES = ("not", "hope", "starting my", "then", "blood sugar", "post iv", "haven't", "half", "afternoon", "evening")


def read(path):
    symptoms, tags = defaultdict(lambda: defaultdict(dict)), defaultdict(lambda: defaultdict(set))
    with open(path, encoding="utf-8", errors="replace") as file:
        for row in csv.DictReader(file):
            name = row["trackable_name"].strip().lower()
            if row["trackable_type"] == "Symptom":
                try:
                    symptoms[row["user_id"]][row["checkin_date"]][name] = float(row["trackable_value"])
                except ValueError:
                    pass
            elif row["trackable_type"] == "Tag":
                tags[row["user_id"]][row["checkin_date"]].add(name)
    return symptoms, tags


def is_flare_tag(tag):
    return any(w in tag for w in FLARE_WORDS) and not any(w in tag for w in NOT_FLARES)


class Person:
    def __init__(self, days, tags):
        first = min(map(date.fromisoformat, days))
        index = lambda day: (date.fromisoformat(day) - first).days
        length = min(2000, max(map(index, days)) + 1)
        fields = {f: i for i, f in enumerate(sorted({f for d in days.values() for f in d}))}
        scores = np.full((length, len(fields)), np.nan)
        for day, answers in days.items():
            if index(day) < length:
                for field, value in answers.items():
                    scores[index(day), fields[field]] = value
        self.tagged = np.zeros(length, bool)
        for day, names in tags.items():
            if 0 <= index(day) < length:
                self.tagged[index(day)] = any(map(is_flare_tag, names))
        self.shift, self.spread, self.most = (np.full(length, np.nan) for _ in range(3))
        self.raised, self.answered = np.zeros(length), np.zeros(length)
        level = np.nanmean(scores, axis=1)
        for i in range(1, length):
            before = scores[max(0, i - USUAL_DAYS) : i]
            usable = ((~np.isnan(before)).sum(0) >= MIN_USUAL) & ~np.isnan(scores[i])
            if not usable.any():
                continue
            rises = scores[i, usable] - np.nanmedian(before[:, usable], axis=0)
            self.shift[i], self.most[i] = rises.mean(), rises.max()
            self.raised[i], self.answered[i] = (rises >= 1).sum(), usable.sum()
            self.spread[i] = np.nanstd(level[max(0, i - USUAL_DAYS) : i])
        self.level = level
        self.known = ~np.isnan(self.shift)
        backed = np.where(self.answered == 1, self.shift >= MIN_ALONE, self.raised >= 2)
        self.harder = self.known & backed & (self.shift >= np.maximum(MIN_SHIFT, MIN_SPREADS * self.spread))
        self.flares = self.group()
        self.in_flare = np.zeros(length, bool)
        for start, end in self.flares:
            self.in_flare[start : end + 1] = True

    def group(self):
        flares, i, length = [], 0, len(self.harder)
        while i < length:
            if not (self.harder[i] and self.harder[i : i + START_WITHIN + 1].sum() >= START_DAYS):
                i += 1
                continue
            end, easier, j = i, 0, i + 1
            while j < length and easier < END_AFTER and j - end <= MAX_GAP:
                if self.known[j]:
                    end, easier = (j, 0) if self.harder[j] else (end, easier + 1)
                j += 1
            flares.append((i, end))
            i = end + 1
        return flares

    def examples(self):
        """One row for each ordinary day: what was known that day, and whether a flare started soon after."""
        starts = {start for start, _ in self.flares}
        average = lambda a, b: np.nanmean(self.shift[max(0, a) : b]) if self.known[max(0, a) : b].any() else 0
        if not self.known.any():
            return
        first = int(np.argmax(self.known))
        for t in range(first + 14, len(self.shift) - AHEAD - START_WITHIN):
            if not self.known[t] or self.in_flare[t] or self.harder[t] or self.known[t + 1 : t + AHEAD + 1].sum() < 3:
                continue
            past = [f for f in self.flares if f[1] < t]
            recent = average(t - 2, t + 1)
            yield (
                [
                    self.shift[t],
                    self.shift[t] / max(0.25, self.spread[t]),
                    recent,
                    recent - average(t - 9, t - 2),
                    self.raised[t] / self.answered[t],
                    self.most[t],
                    self.spread[t],
                    np.log((len(past) + 1) / (self.known[first:t].sum() + 60)),
                    np.log(min(60, t - past[-1][1])) if past else np.log(60),
                    self.level[t],
                    np.nanstd(self.shift[max(0, t - 6) : t + 1]),
                ],
                any(d in starts for d in range(t + 1, t + AHEAD + 1)),
            )


def dataset(people):
    rows = [(x, y, name) for name, person in people.items() for x, y in person.examples()]
    x, y, who = zip(*rows)
    return np.nan_to_num(np.array(x, float)), np.array(y), np.array(who)


def main(path):
    symptoms, tags = read(path)
    people = {u: Person(d, tags.get(u, {})) for u, d in symptoms.items() if len(d) >= MIN_DAYS}
    people = {u: p for u, p in people.items() if p.known.sum() >= MIN_DAYS}
    fitted = lambda u: int(hashlib.md5(("s" + u).encode()).hexdigest(), 16) % 10 < 5
    halves = {True: {}, False: {}}
    for u, p in people.items():
        halves[fitted(u)][u] = p

    print(f"{len(people)} people, {sum(p.known.sum() for p in people.values())} days that could be compared")
    per_90 = [90 * len(p.flares) / p.known.sum() for p in people.values()]
    lengths = [end - start + 1 for p in people.values() for start, end in p.flares]
    print(f"Flares: {len(lengths)}, {np.mean(per_90):.1f} per 90 days, middle length {np.median(lengths):.0f} days, {np.mean(np.array(per_90) == 0):.0%} of people had none")
    marked, others = [], []
    for p in people.values():
        tagged = p.tagged & p.known
        if 0 < tagged.sum() < p.known.sum() / 2:
            marked.append(p.in_flare[tagged].mean())
            others.append(p.in_flare[p.known & ~tagged].mean())
    print(f"Days {len(marked)} people tagged as a flare themselves: {np.mean(marked):.0%} fell in a detected flare, against {np.mean(others):.0%} of their other days")

    x, y, _ = dataset(halves[True])
    test_x, test_y, who = dataset(halves[False])
    names = np.unique(who)
    rows = {u: np.where(who == u)[0] for u in names}
    random = np.random.default_rng(1)
    resamples = [np.concatenate([rows[u] for u in random.choice(names, len(names))]) for _ in range(1000)]
    interval = lambda values: "{:.2f} to {:.2f}".format(*np.percentile(values, [2.5, 97.5]))
    print(f"\nPrediction: fitted on {len(halves[True])} people, tested on {len(names)} others ({len(test_y)} days). A flare started within {AHEAD} days of {test_y.mean():.1%} of them")
    today = test_x[:, 0]
    print(f"  {'today against usual':22s} ranking {roc_auc_score(test_y, today):.2f}")
    models = {
        "logistic regression": LogisticRegression(alpha=10),
        "boosted trees": HistGradientBoostingClassifier(max_depth=3, learning_rate=0.03, max_iter=150, min_samples_leaf=60, random_state=1),
    }
    for name, model in models.items():
        model = make_pipeline(StandardScaler(), model).fit(x, y)
        guess = model.predict_proba(test_x)[:, 1]
        warned = guess >= np.quantile(model.predict_proba(x)[:, 1], 0.95)
        gain = [roc_auc_score(test_y[i], guess[i]) - roc_auc_score(test_y[i], today[i]) for i in resamples]
        right = [test_y[i][warned[i]].mean() for i in resamples if warned[i].any()]
        print(
            f"  {name:22s} ranking {roc_auc_score(test_y, guess):.2f}, gain over today's score {interval(gain)}. "
            f"Warning on {warned.mean():.0%} of days: right {test_y[warned].mean():.0%} ({interval(right)}), caught {test_y[warned].sum() / test_y.sum():.0%}"
        )


if __name__ == "__main__":
    main(sys.argv[1])
