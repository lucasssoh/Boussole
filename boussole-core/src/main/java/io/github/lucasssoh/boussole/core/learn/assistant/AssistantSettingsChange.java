package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.Optional;

/**
 * Settings the learner chose in the interface. {@code apiKey}: empty to keep the key there is, an
 * empty text to remove it, else the new key.
 */
public record AssistantSettingsChange(
        String provider, Optional<String> baseUrl, Optional<String> model, Optional<String> strongModel, long dailyLimit,
        Optional<String> apiKey) {
}
