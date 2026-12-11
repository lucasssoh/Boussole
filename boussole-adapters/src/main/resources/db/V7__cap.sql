-- The Heading (le Cap): what the learner sets to plan their sessions until the exams. Kept with
-- the progress, never in the folders of the tracks.
-- Per track: the exam (day and hours, none without an exam), the confidence (0 to 100), a pace
-- forced by the learner (none: measured from the sessions finished).
CREATE TABLE cap_track (
    subject    TEXT PRIMARY KEY,
    exam_day   TEXT,
    exam_start TEXT,
    exam_end   TEXT,
    confidence INTEGER NOT NULL DEFAULT 50,
    pace       REAL
);
-- The free time of each day of the week (1 Monday to 7 Sunday), as 19:30-22:30,… (no row: the default).
CREATE TABLE cap_week (
    weekday INTEGER PRIMARY KEY,
    slots   TEXT NOT NULL
);
-- The free time of a particular day, in place of its day of the week (empty: no free time that day).
CREATE TABLE cap_day (
    day   TEXT PRIMARY KEY,
    slots TEXT NOT NULL
);
-- What the exam asks of a chapter (KEY, USEFUL, NONE), when the learner corrects the plan.
CREATE TABLE cap_importance (
    subject    TEXT NOT NULL,
    chapter    TEXT NOT NULL,
    importance TEXT NOT NULL,
    PRIMARY KEY (subject, chapter)
);
-- The plan as it stood on a day (LATEST, the one of an earlier day PREVIOUS): the day of each session.
CREATE TABLE cap_snapshot (
    kind TEXT PRIMARY KEY,
    made TEXT NOT NULL
);
CREATE TABLE cap_snapshot_session (
    kind     TEXT    NOT NULL,
    position INTEGER NOT NULL,
    subject  TEXT    NOT NULL,
    session  TEXT    NOT NULL,
    day      TEXT    NOT NULL,
    PRIMARY KEY (kind, position)
);
-- The last day the learner closed the notice of a day passed without a session.
CREATE TABLE cap_notice (
    id     INTEGER PRIMARY KEY CHECK (id = 1),
    closed TEXT NOT NULL
);
