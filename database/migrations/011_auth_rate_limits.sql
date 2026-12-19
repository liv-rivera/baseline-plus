-- Sign-in, sign-up and email throttles kept in the database (T085).
-- Better Auth's default keeps throttle counts in each server process's memory. On a host
-- that runs several short-lived copies of the app (Vercel), every copy starts at zero,
-- so the limits barely apply. Storing them here makes them shared and lasting.
-- Rows hold a client address + auth path key and a counter. Old rows are pruned by Better Auth.
BEGIN;

CREATE TABLE auth_rate_limits (
  id uuid PRIMARY KEY,
  key text NOT NULL UNIQUE,
  count integer NOT NULL,
  -- Milliseconds since 1970, as Better Auth writes it.
  last_request bigint NOT NULL
);

CREATE INDEX auth_rate_limits_last_request_idx ON auth_rate_limits (last_request);

COMMIT;
