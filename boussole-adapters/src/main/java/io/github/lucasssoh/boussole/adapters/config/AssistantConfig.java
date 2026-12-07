package io.github.lucasssoh.boussole.adapters.config;

import java.util.Optional;
import java.util.OptionalInt;
import java.util.OptionalLong;

/**
 * The {@code assistant:} section of {@code config.yaml}, the model of the Aside: {@code provider},
 * {@code base_url} (that of the provider when not set; required for {@code custom}), {@code model},
 * {@code strong_model} (asked for a step by step; the model when not set), {@code daily_token_limit}
 * and {@code max_output_tokens}. Never the key: it is in {@code assistant-key}, beside the file.
 */
public record AssistantConfig(
        Optional<String> provider,
        Optional<String> baseUrl,
        Optional<String> model,
        Optional<String> strongModel,
        OptionalLong dailyTokenLimit,
        OptionalInt maxOutputTokens) {

    public static AssistantConfig none() {
        return new AssistantConfig(Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), OptionalLong.empty(),
                OptionalInt.empty());
    }
}
