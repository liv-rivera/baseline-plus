-- Saved results of the analyses the server runs on a person's own records.
-- One row per person and analysis: the latest result, replaced when the records or the method change.
BEGIN;

CREATE TABLE analysis_results (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    analysis TEXT NOT NULL,
    -- Goes up when the method changes, so an old result is never shown as a new one.
    method_version SMALLINT NOT NULL CHECK (method_version > 0),
    -- SHA-256 of the exact records the result came from.
    input_fingerprint TEXT NOT NULL,
    -- The newest check-in the result includes.
    as_of DATE NOT NULL,
    result JSONB NOT NULL,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, analysis)
);

COMMIT;
