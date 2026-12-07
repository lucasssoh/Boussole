package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.core.learn.LearningRuleException;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import java.time.Clock;

/** Keeps the settings of the Aside the learner chose: a provider of the list, a model, a daily limit, a key. */
public final class ChangeAssistantSettings {

    private final ReadAssistant read;
    private final AssistantSettingsRepository settings;

    public ChangeAssistantSettings(ProgressRepository progress, AssistantSettingsRepository settings, Clock clock) {
        this.read = new ReadAssistant(progress, settings, clock);
        this.settings = settings;
    }

    public AssistantStatus change(AssistantSettingsChange change) {
        AssistantPreset preset = settings.presets().stream()
                .filter(found -> found.id().equals(change.provider()))
                .findFirst()
                .orElseThrow(() -> new LearningRuleException("no provider " + change.provider() + ": pick one of "
                        + settings.presets().stream().map(AssistantPreset::id).toList()));
        if (preset.baseUrl().isEmpty() && change.baseUrl().filter(url -> url.startsWith("http://") || url.startsWith("https://")).isEmpty()) {
            throw new LearningRuleException("a custom provider needs its address, starting with http:// or https://");
        }
        if (change.dailyLimit() <= 0) {
            throw new LearningRuleException("the daily limit is a number of tokens above 0");
        }
        settings.save(change);
        return read.read();
    }
}
