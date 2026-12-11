package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.core.learn.reward.SessionFinishedRecord;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * How long the learner takes on the lessons of a track, against the time planned: the median of
 * time spent over time planned on the lessons finished. A lesson finished in less than a quarter of
 * its time was skipped or played again, and tells nothing. Under three lessons measured, the
 * Heading counts a fifth more than planned, to be safe. The learner may force the pace.
 * Reviews and mock exams are timed: they always take their time.
 */
public record TrackPace(double factor, int measured, boolean forced) {

    /** The pace while too few lessons are measured. */
    public static final double CAUTIOUS = 1.2;
    /** How many lessons a measure needs. */
    public static final int ENOUGH = 3;

    /** {@code planned}: the minutes planned for each lesson of the track, by session ID. */
    public static TrackPace of(String subject, Map<String, Integer> planned, List<SessionFinishedRecord> history, Optional<Double> forced) {
        List<Double> ratios = history.stream()
                .filter(finished -> finished.subject().equals(subject) && planned.containsKey(finished.session()))
                .map(finished -> finished.spent().toSeconds() / 60.0 / planned.get(finished.session()))
                .filter(ratio -> ratio >= 0.25)
                .sorted()
                .toList();
        if (forced.isPresent()) {
            return new TrackPace(forced.get(), ratios.size(), true);
        }
        if (ratios.size() < ENOUGH) {
            return new TrackPace(CAUTIOUS, ratios.size(), false);
        }
        int middle = ratios.size() / 2;
        double median = ratios.size() % 2 == 1 ? ratios.get(middle) : (ratios.get(middle - 1) + ratios.get(middle)) / 2;
        return new TrackPace(Math.round(median * 100) / 100.0, ratios.size(), false);
    }

    /** The minutes a lesson planned for {@code minutes} takes at this pace, to the next five. */
    public int lesson(int minutes) {
        return (int) Math.ceil(minutes * factor / 5.0) * 5;
    }
}
