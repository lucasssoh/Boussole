package io.github.lucasssoh.boussole.server.cap;

import io.github.lucasssoh.boussole.core.learn.cap.CapExam;
import io.github.lucasssoh.boussole.core.learn.cap.InvalidCapSettingsException;
import io.github.lucasssoh.boussole.core.learn.cap.TimeSlot;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Optional;

/** What the browser sends to change the Heading: days {@code 2026-12-14}, times {@code 19:30}. */
final class CapRequests {

    private CapRequests() {
    }

    record Slot(String start, String end) {
        TimeSlot slot() {
            return new TimeSlot(time(start), time(end));
        }
    }

    record Exam(String day, String start, String end) {
        CapExam exam() {
            return new CapExam(CapRequests.day(day), time(start), time(end));
        }
    }

    /** {@code exam} null: no exam; {@code pace} null: measured. */
    record Track(Exam exam, int confidence, Double pace) {
    }

    record WeekDay(int weekday, List<Slot> slots) {
    }

    record Week(List<WeekDay> days) {
    }

    record Day(List<Slot> slots) {
    }

    /** {@code importance} null: back to what the plan says. */
    record Importance(String importance) {
        Optional<ExamImportance> value() {
            return Optional.ofNullable(importance).map(word -> ExamImportance.of(word)
                    .orElseThrow(() -> new InvalidCapSettingsException("what the exam asks is key, useful or none, not " + word)));
        }
    }

    static List<TimeSlot> slots(List<Slot> slots) {
        return slots == null ? List.of() : slots.stream().map(Slot::slot).toList();
    }

    static LocalDate day(String text) {
        try {
            return LocalDate.parse(text);
        } catch (DateTimeParseException | NullPointerException e) {
            throw new InvalidCapSettingsException("a day is written 2026-12-14, not " + text);
        }
    }

    static LocalTime time(String text) {
        try {
            return LocalTime.parse(text);
        } catch (DateTimeParseException | NullPointerException e) {
            throw new InvalidCapSettingsException("a time is written 19:30, not " + text);
        }
    }
}
