package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;

/** Time to add to a day before the exam, so that a session left for later can be kept. */
public record CapOffer(CapSession session, LocalDate day, TimeSlot slot) {
}
