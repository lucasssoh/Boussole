package io.github.lucasssoh.boussole.core.learn.cap;

/**
 * A track in the Heading: its exam, how many of its trunk sessions left fit before it
 * ({@code trunkPlaced} of {@code trunkLeft}), and the minutes missing for the others.
 */
public record CapTrackStatus(String subject, String name, String lang, CapExam exam, int confidence, TrackPace pace, int trunkPlaced,
        int trunkLeft, int shortfall) {
}
