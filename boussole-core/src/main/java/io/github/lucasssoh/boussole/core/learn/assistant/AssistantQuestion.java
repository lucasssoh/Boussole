package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;
import java.util.Optional;

/**
 * What the learner asks the Aside, on the step {@code screen} of a session (counted from 0 as the
 * player counts its screens: the goal, then the steps of each part, then the end), with the
 * conversation so far, when the learner just answered a practice question, that answer, and the
 * learner's answers to the questions of the session the browser keeps, drafts included.
 */
public record AssistantQuestion(
        String subject,
        String session,
        Optional<String> language,
        int screen,
        String question,
        boolean stepByStep,
        List<AssistantMessage> history,
        Optional<PracticeAttempt> practiceAttempt,
        List<LearnerAnswer> answers) {

    public AssistantQuestion {
        history = List.copyOf(history);
        answers = List.copyOf(answers);
    }

    /** A question with none of the learner's answers. */
    public AssistantQuestion(String subject, String session, Optional<String> language, int screen, String question, boolean stepByStep,
            List<AssistantMessage> history, Optional<PracticeAttempt> practiceAttempt) {
        this(subject, session, language, screen, question, stepByStep, history, practiceAttempt, List.of());
    }
}
