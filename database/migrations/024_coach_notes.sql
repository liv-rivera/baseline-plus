-- Notes for a coach or doctor: one page someone writes about themselves, to hand over from the app.
-- Off until the person turns it on. No row means it was never used.
-- Numbered 024 because 021 to 023 belong to pull requests that were open at the same time.
BEGIN;

CREATE TABLE coach_notes (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT false,
    affects VARCHAR(400) NOT NULL DEFAULT '',
    limits VARCHAR(400) NOT NULL DEFAULT '',
    helps VARCHAR(400) NOT NULL DEFAULT '',
    -- What to add from their account and records: 'name', 'conditions', 'flares'.
    include TEXT[] NOT NULL DEFAULT '{}' CHECK (include <@ ARRAY['name', 'conditions', 'flares']),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
