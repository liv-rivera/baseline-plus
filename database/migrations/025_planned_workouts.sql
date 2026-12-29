-- The weekly plan: workouts someone means to do, and the lighter version they picked on a rough day.
-- The original is never overwritten, so it can always be brought back. What was bothering them
-- isn't stored. The rules live in src/lib/weekPlan.ts and mobile/src/features/week/lighter.ts.
BEGIN;

CREATE TABLE IF NOT EXISTS planned_workouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workout_date DATE NOT NULL,
    activity TEXT NOT NULL,
    -- Their own name for it, such as "Hilly ride". Empty means the activity's name is enough.
    name VARCHAR(60) NOT NULL DEFAULT '',
    minutes SMALLINT NOT NULL CHECK (minutes BETWEEN 5 AND 600),
    hard BOOLEAN NOT NULL DEFAULT false,
    done BOOLEAN NOT NULL DEFAULT false,
    -- The lighter version, together or not at all. 0 minutes is rest.
    lighter_title VARCHAR(80),
    lighter_minutes SMALLINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((lighter_title IS NULL) = (lighter_minutes IS NULL)),
    -- A change can only make a workout shorter or keep its length, never longer.
    CHECK (lighter_minutes IS NULL OR lighter_minutes BETWEEN 0 AND minutes)
);
CREATE INDEX IF NOT EXISTS planned_workouts_user_date_idx ON planned_workouts (user_id, workout_date);

COMMIT;
