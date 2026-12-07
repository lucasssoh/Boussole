package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;

/** The settings of the Aside, the tokens spent today, and the providers to pick from. */
public record AssistantStatus(AssistantSettings settings, long usedToday, List<AssistantPreset> presets) {

    public AssistantStatus {
        presets = List.copyOf(presets);
    }
}
