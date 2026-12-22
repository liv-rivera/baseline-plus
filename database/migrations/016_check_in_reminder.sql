-- A daily check-in reminder sent to a phone or computer that asked for it (web push).
BEGIN;

-- The hour is in the person's own time zone. NULL means no reminder.
ALTER TABLE check_in_settings
  ADD COLUMN reminder_hour smallint CHECK (reminder_hour BETWEEN 0 AND 23),
  ADD COLUMN reminder_time_zone text,
  -- The local date of the last reminder, so a repeated run can't send a second one.
  ADD COLUMN reminder_sent_on date,
  ADD CONSTRAINT check_in_settings_reminder_zone CHECK (reminder_hour IS NULL OR reminder_time_zone IS NOT NULL);

-- One row per browser that turned reminders on. The endpoint is an address at Apple, Google,
-- Mozilla or Microsoft, and the keys let only that browser read the message.
CREATE TABLE push_subscriptions (
  endpoint text PRIMARY KEY CHECK (length(endpoint) <= 2000),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_user ON push_subscriptions (user_id);

COMMIT;
