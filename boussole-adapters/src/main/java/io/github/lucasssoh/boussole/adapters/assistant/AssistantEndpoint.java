package io.github.lucasssoh.boussole.adapters.assistant;

import java.util.Optional;

/** Where the model of the Aside answers, and the key it is sent with, when there is one. */
public record AssistantEndpoint(String baseUrl, Optional<String> key) {

    @Override
    public String toString() {
        return baseUrl + (key.isPresent() ? " (with a key)" : "");
    }
}
