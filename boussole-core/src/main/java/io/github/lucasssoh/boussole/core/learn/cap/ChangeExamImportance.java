package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.util.Optional;

/**
 * Corrects what the exam asks of a chapter, for every session of it, when the plan says otherwise.
 * Kept with the progress, never written in the track; none gives the chapter back to its plan.
 */
public final class ChangeExamImportance {

    private final CapRepository cap;

    public ChangeExamImportance(CapRepository cap) {
        this.cap = cap;
    }

    public void change(String subject, String chapter, Optional<ExamImportance> importance) {
        cap.saveImportance(subject, chapter, importance);
    }
}
