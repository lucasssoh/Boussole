package io.github.lucasssoh.boussole.core.learn.assistant;

/** One message of an Aside: the learner's question, or the text the model wrote, as it wrote it. */
public record AssistantMessage(Role role, String text) {

    public enum Role {
        LEARNER,
        ASSISTANT
    }

    public static AssistantMessage learner(String text) {
        return new AssistantMessage(Role.LEARNER, text);
    }

    public static AssistantMessage assistant(String text) {
        return new AssistantMessage(Role.ASSISTANT, text);
    }
}
