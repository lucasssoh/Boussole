package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.Optional;

/** A provider the learner may pick: its address, empty for {@code custom}, and whether it needs a key. */
public record AssistantPreset(String id, Optional<String> baseUrl, boolean needsKey) {
}
