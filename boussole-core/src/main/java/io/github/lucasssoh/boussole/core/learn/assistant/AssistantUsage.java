package io.github.lucasssoh.boussole.core.learn.assistant;

/** The tokens an answer took, read and written, and those spent today against the daily limit. */
public record AssistantUsage(long input, long output, long usedToday, long dailyLimit) {
}
