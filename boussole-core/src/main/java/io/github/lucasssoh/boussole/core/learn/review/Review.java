package io.github.lucasssoh.boussole.core.learn.review;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * The review of the day: the questions of the series already {@code answered}, those {@code left}
 * (none once it is done), whether {@code another} series could follow it today, the day a question
 * answered now would come back, the {@code nextDay} with questions when none is due, and the
 * tracks that have some.
 */
public record Review(List<ReviewedQuestion> answered, List<ReviewQuestion> left, boolean another, LocalDate returns,
        Optional<LocalDate> nextDay, List<ReviewTrack> tracks) {

    public Review {
        answered = List.copyOf(answered);
        left = List.copyOf(left);
        tracks = List.copyOf(tracks);
    }
}
