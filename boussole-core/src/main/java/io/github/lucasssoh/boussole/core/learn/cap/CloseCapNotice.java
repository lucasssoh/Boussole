package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.Clock;
import java.time.LocalDate;

/** Closes, for today, the notice of a day passed without a session: the learner has read it, or begins a session. */
public final class CloseCapNotice {

    private final CapRepository cap;
    private final Clock clock;

    public CloseCapNotice(CapRepository cap, Clock clock) {
        this.cap = cap;
        this.clock = clock;
    }

    public void close() {
        cap.closeNotice(LocalDate.now(clock));
    }
}
