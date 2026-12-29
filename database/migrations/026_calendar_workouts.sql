-- Workouts that come from a calendar on the person's iPhone. The phone reads the calendar and sends
-- each entry's title, day and length. Its time, place, notes and guests stay on the phone.
BEGIN;

ALTER TABLE planned_workouts
    -- The entry's id on that phone. Empty for a workout someone typed in.
    ADD COLUMN IF NOT EXISTS calendar_event VARCHAR(200),
    -- What the entry said last time. While that's unchanged, what the person changed here stays.
    ADD COLUMN IF NOT EXISTS calendar_seen VARCHAR(100),
    -- Removed here, but still in the calendar. Kept so that it doesn't come back.
    ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS planned_workouts_user_event_uq
    ON planned_workouts (user_id, calendar_event) WHERE calendar_event IS NOT NULL;

-- Like Apple Health, the connection says the person wants the sync. "Delete all data" removes it,
-- and a phone that sends workouts afterwards is turned away.
ALTER TABLE provider_connections DROP CONSTRAINT IF EXISTS provider_connections_provider_check;
ALTER TABLE provider_connections ADD CONSTRAINT provider_connections_provider_check CHECK (provider IN (
    'apple_health', 'health_connect', 'garmin', 'whoop', 'oura', 'strava', 'calendar'
));

COMMIT;
