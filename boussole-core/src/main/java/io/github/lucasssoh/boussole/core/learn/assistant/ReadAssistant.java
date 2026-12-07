package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import java.time.Clock;
import java.time.LocalDate;

/** The settings of the Aside, with the tokens it spent today, for the interface. */
public final class ReadAssistant {

    private final ProgressRepository progress;
    private final AssistantSettingsRepository settings;
    private final Clock clock;

    public ReadAssistant(ProgressRepository progress, AssistantSettingsRepository settings, Clock clock) {
        this.progress = progress;
        this.settings = settings;
        this.clock = clock;
    }

    public AssistantStatus read() {
        return new AssistantStatus(settings.read(), progress.assistantTokens(LocalDate.now(clock)), settings.presets());
    }
}
