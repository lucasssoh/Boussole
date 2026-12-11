package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalTime;

/** A session planned on a day, with the time it could start: only the order counts. */
public record CapItem(CapSession session, LocalTime start) {
}
