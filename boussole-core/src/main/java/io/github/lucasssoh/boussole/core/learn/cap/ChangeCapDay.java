package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Sets the free time of one day in place of its day of the week (none: nothing that day), or gives the day back to the week. */
public final class ChangeCapDay {

    private final CapRepository cap;

    public ChangeCapDay(CapRepository cap) {
        this.cap = cap;
    }

    /** {@code slots}: the free time of the day; empty gives the day back to its day of the week. */
    public void change(LocalDate day, Optional<List<TimeSlot>> slots) {
        cap.saveDay(day, slots.map(TimeSlot::ordered));
    }
}
