package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantPreset;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantStatus;
import java.util.List;

/**
 * The settings of the Aside as the interface shows them: never the key, only whether there is one.
 * {@code strongModel} is null when the model itself is asked for a step by step.
 */
record AssistantView(
        boolean configured,
        String provider,
        String baseUrl,
        String model,
        String strongModel,
        boolean hasKey,
        long dailyLimit,
        long usedToday,
        List<PresetView> presets) {

    static AssistantView of(AssistantStatus status) {
        AssistantSettings settings = status.settings();
        return new AssistantView(settings.configured(), settings.provider(), settings.baseUrl().orElse(null), settings.model().orElse(null),
                settings.strongModel().orElse(null), settings.hasKey(), settings.dailyLimit(), status.usedToday(),
                status.presets().stream().map(PresetView::of).toList());
    }

    /** A provider to pick, its address null for {@code custom}. */
    record PresetView(String id, String baseUrl, boolean needsKey) {

        static PresetView of(AssistantPreset preset) {
            return new PresetView(preset.id(), preset.baseUrl().orElse(null), preset.needsKey());
        }
    }
}
