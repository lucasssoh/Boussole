package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;
import java.util.Optional;

/**
 * What the learner asks the Aside, on the step {@code screen} of a session (counted from 0 as the
 * player counts its screens: the goal, then the steps of each part, then the end), with the
 * conversation so far and, when the learner just answered a practice question, that answer.
 */
public record AssistantQuestion(
        String subject,
        String session,
        Optional<String> language,
        int screen,
        String question,
        boolean stepByStep,
        List<AssistantMessage> history,
        Optional<PracticeAttempt> practiceAttempt) {

    public AssistantQuestion {
        history = List.copyOf(history);
    }
}
