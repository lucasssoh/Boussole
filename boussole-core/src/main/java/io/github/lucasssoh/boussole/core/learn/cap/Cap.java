package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The Heading (le Cap): what to study each day, in which track, until the exams. It plans only
 * once the learner gave an exam date still ahead ({@code active}); its settings come with it either
 * way. {@code days} run from today to the last exam.
 */
public record Cap(boolean active, LocalDate today, List<CapTrackStatus> tracks, List<CapDay> days, List<CapLater> later,
        Optional<CapNotice> notice, Optional<CapOffer> offer, CapWeek week, Map<LocalDate, List<TimeSlot>> exceptions,
        List<CapTrackSettings> settings) {

    public Cap {
        tracks = List.copyOf(tracks);
        days = List.copyOf(days);
        later = List.copyOf(later);
        exceptions = Map.copyOf(exceptions);
        settings = List.copyOf(settings);
    }
}
