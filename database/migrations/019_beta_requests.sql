-- Requests for beta access from the form on the homepage (T350).
-- The owner reads these in Settings > Beta invites. Approving one adds the address to
-- beta_invites and deletes the row here; dismissing one just deletes it.
BEGIN;

CREATE TABLE beta_requests (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND email LIKE '%_@_%' AND length(email) <= 254),
  -- What the person wrote about their training, if anything.
  message varchar(300),
  -- Which phone they use, for when testing reaches the phone apps. Null if they didn't say.
  phone text CHECK (phone IN ('iphone', 'android')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX beta_requests_created_at_idx ON beta_requests (created_at);

COMMIT;
