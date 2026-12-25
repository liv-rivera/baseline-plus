-- An optional daily goal on a fluid question, typed in by the account's owner. It's in the
-- field's own unit, is only ever shown back to them, and is empty until they set one.
BEGIN;

ALTER TABLE check_in_fields
  ADD COLUMN goal numeric(8, 2),
  ADD CONSTRAINT check_in_fields_goal_check
    CHECK (goal IS NULL OR (goal > 0 AND kind = 'number' AND unit IS NOT NULL AND unit IN ('L', 'oz')));

COMMIT;
