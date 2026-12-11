package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.time.LocalTime;

/** The exam of a track: its day and its hours, as the learner gives them. */
public record CapExam(LocalDate day, LocalTime start, LocalTime end) {

    public CapExam {
        if (!end.isAfter(start)) {
            throw new InvalidCapSettingsException("an exam ends after it starts: " + start + "–" + end);
        }
    }

    public TimeSlot hours() {
        return new TimeSlot(start, end);
    }
}
