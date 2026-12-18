-- The colour of each track: its place in the palette of the interface, given the first time
-- Boussole lists the track, or chosen by the learner. Kept, so that a new track repaints no other.
CREATE TABLE track_color (
    subject TEXT PRIMARY KEY,
    color   INTEGER NOT NULL
);
