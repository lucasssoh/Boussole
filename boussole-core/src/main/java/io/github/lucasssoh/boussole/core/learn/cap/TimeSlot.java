package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.Duration;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;

/** A stretch of free time in a day, such as 19:30–22:30. */
public record TimeSlot(LocalTime start, LocalTime end) {

    public TimeSlot {
        if (!end.isAfter(start)) {
            throw new InvalidCapSettingsException("a free time ends after it starts: " + start + "–" + end);
        }
    }

    public int minutes() {
        return (int) Duration.between(start, end).toMinutes();
    }

    public boolean overlaps(TimeSlot other) {
        return start.isBefore(other.end) && other.start.isBefore(end);
    }

    /** {@code 19:30-22:30}, as the database keeps it. */
    @Override
    public String toString() {
        return start + "-" + end;
    }

    /** Slots written {@code 09:00-12:00,14:00-18:00}; nothing for an empty text. */
    public static List<TimeSlot> parseAll(String text) {
        List<TimeSlot> slots = new ArrayList<>();
        for (String part : text.split(",")) {
            String slot = part.strip();
            if (!slot.isEmpty()) {
                slots.add(parse(slot));
            }
        }
        return List.copyOf(slots);
    }

    public static TimeSlot parse(String text) {
        String[] ends = text.strip().split("-");
        if (ends.length != 2) {
            throw new InvalidCapSettingsException("a free time is written 19:30-22:30, not " + text);
        }
        try {
            return new TimeSlot(LocalTime.parse(ends[0].strip()), LocalTime.parse(ends[1].strip()));
        } catch (DateTimeParseException e) {
            throw new InvalidCapSettingsException("a free time is written 19:30-22:30, not " + text);
        }
    }

    public static String format(List<TimeSlot> slots) {
        return String.join(",", slots.stream().map(TimeSlot::toString).toList());
    }

    /** In order, without overlaps: the learner's slots as one day holds them. */
    public static List<TimeSlot> ordered(List<TimeSlot> slots) {
        List<TimeSlot> sorted = slots.stream().sorted((a, b) -> a.start.compareTo(b.start)).toList();
        for (int at = 1; at < sorted.size(); at++) {
            if (sorted.get(at).overlaps(sorted.get(at - 1))) {
                throw new InvalidCapSettingsException("two free times of a day overlap: " + sorted.get(at - 1) + " and " + sorted.get(at));
            }
        }
        return sorted;
    }
}
