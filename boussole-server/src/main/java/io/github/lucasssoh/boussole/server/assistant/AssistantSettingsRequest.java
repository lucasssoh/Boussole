package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettingsChange;
import java.util.Optional;

/**
 * Settings of the Aside chosen in the interface. {@code apiKey}: null keeps the key there is, an
 * empty text removes it. {@code dailyLimit} null is the default limit.
 */
record AssistantSettingsRequest(String provider, String baseUrl, String model, String strongModel, Long dailyLimit, String apiKey) {

    AssistantSettingsChange change() {
        return new AssistantSettingsChange(provider == null ? "" : provider, Optional.ofNullable(baseUrl), Optional.ofNullable(model),
                Optional.ofNullable(strongModel), dailyLimit == null ? AssistantSettings.DEFAULT_DAILY_LIMIT : dailyLimit,
                Optional.ofNullable(apiKey));
    }
}
