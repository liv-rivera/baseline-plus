-- Automatic sync from connected services (Oura and Garmin).
-- provider_connections (002) already holds the connection and its encrypted
-- tokens. This adds what the sync itself needs to remember.
BEGIN;

-- One sync at a time per connection (Oura's refresh tokens only work once, so
-- two syncs refreshing together would break the connection), and not too often.
ALTER TABLE provider_connections
    ADD COLUMN IF NOT EXISTS sync_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS sync_lease_until TIMESTAMPTZ;

-- One connection per service and account.
CREATE UNIQUE INDEX IF NOT EXISTS provider_connections_user_provider_uq
    ON provider_connections (user_id, provider);

-- The last value each service's sync wrote to a day. A later sync may update a
-- total only while it still holds this value, so today's steps can grow without
-- ever replacing a number that came from somewhere else. A day that has a row
-- here but no daily_metrics row was deleted by its owner and isn't added back.
CREATE TABLE IF NOT EXISTS synced_day_totals (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('oura', 'garmin', 'apple_health')),
    local_date DATE NOT NULL,
    metric_type TEXT NOT NULL CHECK (metric_type IN ('steps', 'move_calories', 'rest', 'breathwork')),
    value INTEGER NOT NULL CHECK (value >= 0),
    synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, provider, local_date, metric_type)
);

COMMIT;
