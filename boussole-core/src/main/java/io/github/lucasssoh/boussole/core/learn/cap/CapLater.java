package io.github.lucasssoh.boussole.core.learn.cap;

import java.util.List;
import java.util.Optional;

/**
 * What of a track does not fit before its exam, in the order it would come back; the chapters the
 * exam does not ask; and the first review or mock exam that waits for sessions left aside.
 */
public record CapLater(String subject, List<CapSession> sessions, List<OutOfExam> outOfExam, Optional<Waiting> waiting) {

    public CapLater {
        sessions = List.copyOf(sessions);
        outOfExam = List.copyOf(outOfExam);
    }

    /** A chapter the exam does not ask, with its sessions left. */
    public record OutOfExam(String chapter, int sessions) {
    }

    /** A session left for later because it needs {@code missing} sessions left aside. */
    public record Waiting(String title, int missing) {
    }
}
