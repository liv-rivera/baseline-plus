-- Requests for beta access from the form on the homepage (T349).
-- The owner reads these in Settings > Beta invites. Approving one adds the address to
-- beta_invites and deletes the row here; dismissing one just deletes it.
BEGIN;

CREATE TABLE beta_requests (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND email LIKE '%_@_%' AND length(email) <= 254),
  -- What the person wrote about their training, if anything.
  message varchar(300),
  -- They ticked "I have an iPhone" and want to test the app.
  has_iphone boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX beta_requests_created_at_idx ON beta_requests (created_at);

-- Kept after approval, so Settings can count people with iPhones who want to test the app.
ALTER TABLE beta_invites ADD COLUMN has_iphone boolean NOT NULL DEFAULT false;

COMMIT;
