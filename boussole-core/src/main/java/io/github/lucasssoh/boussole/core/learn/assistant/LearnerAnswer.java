package io.github.lucasssoh.boussole.core.learn.assistant;

/**
 * The learner's answer to a question of the session, as the browser keeps it, in readable text:
 * the texts of the choices picked, the values of the gaps, the text written. It may be a draft:
 * the question tells whether it was checked, from the progress, never from the browser.
 */
public record LearnerAnswer(String question, String answer) {

    /** The text of an answer, beyond which it is cut: the context must stay tight. */
    static final int CHARACTERS = 2_000;

    public LearnerAnswer {
        question = question == null ? "" : question.strip();
        answer = answer == null ? "" : answer.strip();
    }

    /** The answer on one paragraph, cut when too long. */
    String text() {
        String text = answer.replaceAll("\\s*\\R\\s*", " / ");
        return text.length() > CHARACTERS ? text.substring(0, CHARACTERS) + "…" : text;
    }
}
