package io.github.lucasssoh.boussole.core.learn.assistant;

/** The text a model wrote, and the tokens it read and wrote for it. */
public record ModelReply(String text, long inputTokens, long outputTokens) {
}
