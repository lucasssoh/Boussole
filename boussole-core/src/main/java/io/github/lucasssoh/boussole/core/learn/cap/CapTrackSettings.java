package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.util.List;
import java.util.Optional;

/** What the learner may set for a track: its exam, their confidence, its pace, and what the exam asks of each chapter. */
public record CapTrackSettings(String subject, String name, String lang, Optional<CapExam> exam, int confidence, TrackPace pace,
        List<Chapter> chapters) {

    public CapTrackSettings {
        chapters = List.copyOf(chapters);
    }

    /** A chapter: what its plan says the exam asks of it, and what the learner says instead, if they did. */
    public record Chapter(String id, String title, ExamImportance planned, Optional<ExamImportance> learner) {
    }
}
