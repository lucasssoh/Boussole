package io.github.lucasssoh.boussole.core.learn.cap;

/** A setting of the Heading that cannot be: a free time that ends before it starts, a confidence above 100. */
public final class InvalidCapSettingsException extends IllegalArgumentException {

    private static final long serialVersionUID = 1L;

    public InvalidCapSettingsException(String message) {
        super(message);
    }
}
