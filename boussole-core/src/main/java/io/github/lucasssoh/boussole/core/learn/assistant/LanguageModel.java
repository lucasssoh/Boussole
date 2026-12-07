package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.function.LongConsumer;

/** A language model the Aside asks, wherever it runs: on a provider's servers or on this computer (port). */
public interface LanguageModel {

    /**
     * The model's answer to one request, with the tokens it counted.
     *
     * @throws LanguageModelException when the provider refuses, fails or does not answer in time
     */
    ModelReply reply(ModelRequest request);

    /**
     * The same answer, telling {@code written} the tokens written so far while it comes, for the
     * Aside to show its progress. A model that does not stream tells them once, at the end.
     *
     * @throws LanguageModelException when the provider refuses, fails or does not answer in time
     */
    default ModelReply reply(ModelRequest request, LongConsumer written) {
        ModelReply reply = reply(request);
        written.accept(reply.outputTokens());
        return reply;
    }
}
