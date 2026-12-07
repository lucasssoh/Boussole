package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;

/** Where the settings of the Aside and its key are kept (port). */
public interface AssistantSettingsRepository {

    AssistantSettings read();

    void save(AssistantSettingsChange change);

    /** The providers the learner may pick, {@code custom} last. */
    List<AssistantPreset> presets();
}
