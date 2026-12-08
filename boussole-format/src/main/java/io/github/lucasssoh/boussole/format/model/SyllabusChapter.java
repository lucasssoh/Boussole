package io.github.lucasssoh.boussole.format.model;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.util.List;

/** A chapter of the plan; {@code exam} is what it weighs for the exam, {@code useful} when the syllabus does not say. */
public record SyllabusChapter(
        String id, String title, String dir, List<SourceReference> sources, ExamImportance exam, List<SyllabusSession> sessions,
        SourcePosition position) {
}
