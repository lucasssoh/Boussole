package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** The free time of each day of the week, before the exceptions of particular days. */
public record CapWeek(Map<DayOfWeek, List<TimeSlot>> days) {

    /** Until the learner says: the evenings of the week, and two half days on Saturday and Sunday. */
    public static final CapWeek DEFAULT = defaults();

    public CapWeek {
        Map<DayOfWeek, List<TimeSlot>> copy = new EnumMap<>(DayOfWeek.class);
        for (DayOfWeek day : DayOfWeek.values()) {
            copy.put(day, TimeSlot.ordered(days.getOrDefault(day, List.of())));
        }
        days = Map.copyOf(copy);
    }

    public List<TimeSlot> slots(DayOfWeek day) {
        return days.get(day);
    }

    private static CapWeek defaults() {
        Map<DayOfWeek, List<TimeSlot>> days = new EnumMap<>(DayOfWeek.class);
        TimeSlot evening = new TimeSlot(LocalTime.of(19, 30), LocalTime.of(22, 30));
        for (DayOfWeek day : List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY)) {
            days.put(day, List.of(evening));
        }
        days.put(DayOfWeek.SATURDAY, List.of(new TimeSlot(LocalTime.of(9, 0), LocalTime.of(12, 0)), new TimeSlot(LocalTime.of(14, 0), LocalTime.of(18, 0))));
        days.put(DayOfWeek.SUNDAY, List.of(new TimeSlot(LocalTime.of(9, 0), LocalTime.of(12, 0)), new TimeSlot(LocalTime.of(14, 0), LocalTime.of(17, 0))));
        return new CapWeek(days);
    }
}
