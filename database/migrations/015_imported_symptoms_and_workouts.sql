-- Symptoms, high heart rate alerts and workouts from an Apple Health export.
BEGIN;

-- One row per day and symptom. Kept apart from check-in answers, so an import can
-- never change something the person typed in themselves.
CREATE TABLE imported_symptoms (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    local_date DATE NOT NULL,
    symptom VARCHAR(40) NOT NULL CHECK (btrim(symptom) <> ''),
    -- The check-in's 1 (none) to 5 (severe) scale. NULL means it was logged without a severity.
    severity SMALLINT CHECK (severity BETWEEN 1 AND 5),
    source TEXT NOT NULL CHECK (source IN ('apple_health')),
    imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, local_date, symptom)
);

-- The activities table (002) has been empty until now. A workout from an export file has no
-- provider connection, so it carries its own source, and importing it again updates it.
ALTER TABLE activities ADD COLUMN import_source TEXT CHECK (import_source IN ('apple_health'));
CREATE UNIQUE INDEX activities_import_uq
    ON activities (user_id, import_source, started_at, activity_type)
    WHERE import_source IS NOT NULL;

INSERT INTO metric_definitions (metric_key, canonical_unit, value_kind, description)
VALUES ('high_heart_rate_alerts', 'count', 'daily_summary', 'High heart rate notifications from a watch in a day')
ON CONFLICT (metric_key) DO NOTHING;

COMMIT;
