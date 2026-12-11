package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Days passed without a session, and what the Heading moved since: a session to another day, or
 * left for later. Shown the next time, until a session is finished or the learner closes it.
 */
public record CapNotice(List<LocalDate> missed, List<Change> changes) {

    public CapNotice {
        missed = List.copyOf(missed);
        changes = List.copyOf(changes);
    }

    /** A session planned on {@code from}, now on {@code to}, or left for later. */
    public record Change(CapSession session, LocalDate from, Optional<LocalDate> to) {
    }
}
