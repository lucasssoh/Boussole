package io.github.lucasssoh.boussole.core.learn.assistant;

/** A language model the Aside asks, wherever it runs: on a provider's servers or on this computer (port). */
public interface LanguageModel {

    /**
     * The model's answer to one request, with the tokens it counted.
     *
     * @throws LanguageModelException when the provider refuses, fails or does not answer in time
     */
    ModelReply reply(ModelRequest request);
}
