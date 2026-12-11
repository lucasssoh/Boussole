package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.util.List;

/** A day of the Heading: its free time, the sessions planned in it, and the tracks whose exam it is. */
public record CapDay(LocalDate day, List<TimeSlot> free, List<CapItem> items, List<String> exams) {

    public CapDay {
        free = List.copyOf(free);
        items = List.copyOf(items);
        exams = List.copyOf(exams);
    }

    public int freeMinutes() {
        return free.stream().mapToInt(TimeSlot::minutes).sum();
    }

    public int plannedMinutes() {
        return items.stream().mapToInt(item -> item.session().minutes()).sum();
    }
}
