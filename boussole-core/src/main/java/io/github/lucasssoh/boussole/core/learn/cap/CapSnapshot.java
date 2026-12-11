package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The Heading as it stood on a day: the day each session was planned for. Compared with the
 * Heading of today, it tells what moved after a day passed without a session.
 */
public record CapSnapshot(LocalDate made, Map<SessionKey, LocalDate> planned) {

    public CapSnapshot {
        planned = Collections.unmodifiableMap(new LinkedHashMap<>(planned));
    }

    /** The two the Heading keeps: the one of today, and the last one of an earlier day. */
    public enum Kind {
        LATEST,
        PREVIOUS
    }
}
