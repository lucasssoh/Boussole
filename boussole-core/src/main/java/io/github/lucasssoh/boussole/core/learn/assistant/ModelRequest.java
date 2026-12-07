package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;

/**
 * What the model is asked: its instructions ({@code system}, the stable part first, so that a
 * provider can cache it), then the conversation, the last message being the learner's.
 */
public record ModelRequest(String model, String system, List<AssistantMessage> messages, int maxOutputTokens) {

    public ModelRequest {
        messages = List.copyOf(messages);
    }
}
