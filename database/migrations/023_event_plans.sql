-- Event plans: what someone wrote down for a race, long ride or other event.
-- The parts of a plan and the ways it can end live in src/lib/eventPlans.ts, which checks them on
-- save, so adding a part doesn't need a migration.
-- Numbered 023 because 021 belongs to the fluid goal (PR #99) and 022 to workout swaps.
BEGIN;

CREATE TABLE IF NOT EXISTS event_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL CHECK (name <> ''),
    event_date DATE NOT NULL,
    start_time TIME,
    place VARCHAR(120) NOT NULL DEFAULT '',
    -- Part id to the person's own text, for example {"heat": "Ice vest at the start"}.
    plan JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(plan) = 'object'),
    -- How it went, once they say so. Dropping out is one of the answers, not a missing one.
    outcome TEXT,
    next_time VARCHAR(1000) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS event_plans_user_date_idx ON event_plans (user_id, event_date);

COMMIT;
