-- Private usage counts for the beta: which parts of Baseline+ get used, and on which days.
-- Never what anyone enters. Nothing is written until the owner starts counting in
-- Settings > Beta usage, so applying this migration collects nothing by itself.
BEGIN;

-- One row: whether counting is on for the site, and the day it last started.
CREATE TABLE usage_counting (
    only_row BOOLEAN PRIMARY KEY DEFAULT true CHECK (only_row),
    enabled BOOLEAN NOT NULL DEFAULT false,
    since DATE,
    CHECK (NOT enabled OR since IS NOT NULL)
);
INSERT INTO usage_counting DEFAULT VALUES;

-- A person's own choice, once they've made one. No row means counting is allowed.
CREATE TABLE usage_choices (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT true,
    -- Their counts were deleted that day (turned back on, or Delete all data), so their weeks start again from it.
    counted_from DATE
);

-- One row per person, day and part of the app, however often they used it. No times and no amounts.
CREATE TABLE usage_days (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    feature TEXT NOT NULL CHECK (feature IN ('dashboard', 'symptoms', 'journal', 'check_in', 'import', 'iphone_app')),
    PRIMARY KEY (user_id, day, feature)
);
CREATE INDEX usage_days_day_idx ON usage_days (day);

-- How often a page or request failed. Not linked to anyone.
CREATE TABLE error_counts (
    day DATE NOT NULL,
    place VARCHAR(120) NOT NULL,
    kind VARCHAR(80) NOT NULL,
    times INTEGER NOT NULL DEFAULT 1 CHECK (times > 0),
    PRIMARY KEY (day, place, kind)
);

COMMIT;
