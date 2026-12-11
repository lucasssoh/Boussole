package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

/**
 * A track as the Heading plans it: its exam, the learner's confidence, the sessions to place in
 * order (the trunk first, then the useful ones), the final mock exam kept for the day before the
 * exam, and the sessions the exam does not ask.
 */
record CapTrack(String subject, CapExam exam, int confidence, List<CapSession> queue, Optional<CapSession> finalExam,
        List<CapSession> outOfExam) {

    CapTrack {
        queue = List.copyOf(queue);
        outOfExam = List.copyOf(outOfExam);
    }

    /**
     * How much the track asks for time on a day: more as its exam comes closer and as the learner
     * feels less sure of it. Never nothing, so that a track the learner is sure of still gets time.
     */
    double weight(LocalDate day) {
        long days = Math.max(1, ChronoUnit.DAYS.between(day, exam.day()));
        return (100 - confidence + 5) / (double) days;
    }
}
