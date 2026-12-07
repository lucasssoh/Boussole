package io.github.lucasssoh.boussole.adapters.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantPreset;
import java.util.Arrays;
import java.util.Optional;

/**
 * The providers of models the Aside knows, all reached through the Chat Completions API of OpenAI,
 * which they share: two on the web (with free models, a key needed), two on this computer, and any
 * other at the address the learner gives.
 */
public enum AssistantProvider {

    OPENROUTER("openrouter", "https://openrouter.ai/api/v1", true),
    OPENCODE_ZEN("opencode-zen", "https://opencode.ai/zen/v1", true),
    OLLAMA("ollama", "http://localhost:11434/v1", false),
    LMSTUDIO("lmstudio", "http://localhost:1234/v1", false),
    CUSTOM("custom", null, false);

    /** The provider of a new Boussole: OpenCode Zen has a free model, Big Pickle. */
    public static final AssistantProvider DEFAULT = OPENCODE_ZEN;

    private final String id;
    private final String baseUrl;
    private final boolean needsKey;

    AssistantProvider(String id, String baseUrl, boolean needsKey) {
        this.id = id;
        this.baseUrl = baseUrl;
        this.needsKey = needsKey;
    }

    public String id() {
        return id;
    }

    /** Empty for {@code custom}, whose address the learner gives. */
    public Optional<String> baseUrl() {
        return Optional.ofNullable(baseUrl);
    }

    public boolean needsKey() {
        return needsKey;
    }

    public AssistantPreset preset() {
        return new AssistantPreset(id, baseUrl(), needsKey);
    }

    public static Optional<AssistantProvider> of(String id) {
        return Arrays.stream(values()).filter(provider -> provider.id.equals(id)).findFirst();
    }
}
