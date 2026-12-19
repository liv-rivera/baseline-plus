-- Profile photos.
-- One small square photo per account, resized in the browser before upload (512 x 512,
-- WebP or JPEG, at most 256 KB), so photos stay well inside Neon's free storage.
-- users.image points at /api/profile-photo?v=<version> while a photo is set, so the
-- session (web and phone app) carries a fresh address whenever the photo changes.
-- Numbered 012 because 011 is the auth rate-limit table (PR #32).
BEGIN;

CREATE TABLE IF NOT EXISTS profile_photos (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL CHECK (content_type IN ('image/webp', 'image/jpeg', 'image/png')),
    data BYTEA NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 262144),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
