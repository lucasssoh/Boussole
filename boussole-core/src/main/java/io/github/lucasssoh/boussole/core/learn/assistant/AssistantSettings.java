package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.Optional;

/**
 * How the Aside reaches its model: the provider, its address, the model asked, the stronger one
 * asked for a step by step (the model itself when none is set), the tokens it may spend in a day
 * and in one answer, and whether a key is there (never the key itself).
 */
public record AssistantSettings(
        String provider,
        Optional<String> baseUrl,
        Optional<String> model,
        Optional<String> strongModel,
        long dailyLimit,
        int maxOutputTokens,
        boolean hasKey,
        boolean needsKey) {

    public static final long DEFAULT_DAILY_LIMIT = 100_000;
    public static final int DEFAULT_MAX_OUTPUT_TOKENS = 1200;

    /** Whether there is a model to ask, at an address, with a key when its provider needs one. */
    public boolean configured() {
        return model.isPresent() && baseUrl.isPresent() && (hasKey || !needsKey);
    }

    /** The model asked: the strong one for a step by step, when there is one. */
    public String modelFor(boolean stepByStep) {
        return (stepByStep ? strongModel.or(() -> model) : model).orElseThrow(AssistantNotConfiguredException::new);
    }
}
