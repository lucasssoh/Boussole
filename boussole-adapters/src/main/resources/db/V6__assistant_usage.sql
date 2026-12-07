-- The tokens the Aside spent each day, read and written, against the daily limit the learner
-- sets. Nothing else of the Aside is kept: neither the questions nor the answers.
CREATE TABLE assistant_usage (
    day    TEXT PRIMARY KEY,
    tokens INTEGER NOT NULL DEFAULT 0
);
