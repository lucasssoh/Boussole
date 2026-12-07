package io.github.lucasssoh.boussole.core.learn.assistant;

/** The Aside has no model to ask: none is set, or its provider needs a key and has none. */
public final class AssistantNotConfiguredException extends RuntimeException {

    public AssistantNotConfiguredException() {
        super("no model is set for the Aside, or its provider needs a key");
    }
}
