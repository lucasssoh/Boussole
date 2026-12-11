package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.model.ExamImportance;
import io.github.lucasssoh.boussole.format.model.SessionKind;
import java.util.List;
import java.util.Optional;

/**
 * A session left to study before an exam: the minutes it takes at the learner's pace
 * ({@code planned} for the plan's own), what the exam asks of it, whether it is in the trunk (the
 * key sessions and every session they need), the sessions of its track it needs first and has not
 * finished, and the first session that needs it ({@code opens}).
 */
public record CapSession(String subject, String id, String title, String chapter, SessionKind kind, int planned, int minutes,
        ExamImportance importance, boolean trunk, List<String> prerequisites, Optional<String> opens) {

    public CapSession {
        prerequisites = List.copyOf(prerequisites);
    }
}
