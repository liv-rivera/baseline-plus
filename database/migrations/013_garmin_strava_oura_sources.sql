-- Daily totals can now come from Garmin, Strava and Oura export files too.
-- (011 and 012 are taken by open pull requests, so this one is 013. It
-- doesn't depend on either and can run before or after them.)
ALTER TABLE daily_metrics DROP CONSTRAINT daily_metrics_source_check;
ALTER TABLE daily_metrics
    ADD CONSTRAINT daily_metrics_source_check
    CHECK (source IN ('demo', 'import', 'manual', 'apple_health', 'garmin', 'strava', 'oura'));
