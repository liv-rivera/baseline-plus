-- Answers to the sign-up questionnaire (Settings > About you).
-- One row per account once the questionnaire was finished or skipped. Every answer is optional.
-- The lists of goals, activities and conditions live in src/lib/aboutYou.ts, which checks them on
-- save, so adding a choice doesn't need a migration.
-- Numbered 017 because 015 and 016 belong to the symptom panel and check-in reminder (PR #50).
BEGIN;

CREATE TABLE IF NOT EXISTS about_you (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    birth_year SMALLINT CHECK (birth_year BETWEEN 1900 AND 2100),
    -- Ids of check-in starter sets, for example 'pots'.
    conditions TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(conditions) <= 40),
    other_conditions VARCHAR(200) NOT NULL DEFAULT '',
    goals TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(goals) <= 40),
    activities TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(activities) <= 40),
    exercise_frequency TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
