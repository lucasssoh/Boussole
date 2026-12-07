package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantMessage;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantQuestion;
import io.github.lucasssoh.boussole.core.learn.assistant.LearnerAnswer;
import io.github.lucasssoh.boussole.core.learn.assistant.PracticeAttempt;
import java.util.List;
import java.util.Optional;

/**
 * A question to the Aside: the step on screen ({@code screen}, counted from 0 as the player counts
 * them, the goal of the session being 0), the question, whether the learner asks for a step by
 * step, the conversation so far (each answer as the model wrote it, its {@code rawText}), and the
 * answer to a practice question when the learner just gave one (the question may then be empty),
 * and the learner's answers to the questions of the session as the browser keeps them, in readable
 * text, drafts included (optional). {@code lang} is the version of the track, as {@code ?lang=} on the other calls.
 */
record AssistantRequest(
        Integer screen,
        String question,
        Boolean stepByStep,
        List<HistoryItem> history,
        PracticeAttemptRequest practiceAttempt,
        String lang,
        List<AnswerItem> answers) {

    /** {@code role} is {@code learner} or {@code assistant}. */
    record HistoryItem(String role, String text) {

        AssistantMessage message() {
            String said = text == null ? "" : text;
            return "assistant".equals(role) ? AssistantMessage.assistant(said) : AssistantMessage.learner(said);
        }
    }

    /** {@code question}: the ID of a question of the session; {@code answer}: what the learner gave, in readable text. */
    record AnswerItem(String question, String answer) {

        LearnerAnswer learnerAnswer() {
            return new LearnerAnswer(question, answer);
        }
    }

    record PracticeAttemptRequest(String statement, List<String> choices, List<Integer> correct, List<Integer> picked, Boolean verification) {

        PracticeAttempt attempt() {
            return new PracticeAttempt(statement == null ? "" : statement, orEmpty(choices), orEmpty(correct), orEmpty(picked), Boolean.TRUE.equals(verification));
        }
    }

    AssistantQuestion question(String subject, String session, Optional<String> queryLang) {
        return new AssistantQuestion(subject, session, queryLang.or(() -> Optional.ofNullable(lang)), screen == null ? 0 : screen,
                question == null ? "" : question, Boolean.TRUE.equals(stepByStep), orEmpty(history).stream().map(HistoryItem::message).toList(),
                Optional.ofNullable(practiceAttempt).map(PracticeAttemptRequest::attempt),
                orEmpty(answers).stream().filter(item -> item != null).map(AnswerItem::learnerAnswer).toList());
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}
