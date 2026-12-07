package io.github.lucasssoh.boussole.core.learn.assistant;

/** The provider of the model refused, failed or did not answer in time; the message says what it said, shortly. */
public final class LanguageModelException extends RuntimeException {

    public LanguageModelException(String message) {
        super(message);
    }

    public LanguageModelException(String message, Throwable cause) {
        super(message, cause);
    }
}
