package io.github.lucasssoh.boussole.core.learn.review;

import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import java.time.Instant;
import java.time.LocalDate;

/**
 * A question waiting in the review: how many times in a row it was found again, a week apart,
 * since it was last {@code missed}, whether it came back at least once ({@code seen}), and the day
 * it is {@code due}.
 */
record ReviewCard(ExerciseKey question, int found, boolean seen, LocalDate due, Instant missed) {

    /** A right answer now would take the question out of the review. */
    boolean lastTime() {
        return found + 1 >= ReviewQueue.TIMES;
    }
}
