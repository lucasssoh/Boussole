package io.github.lucasssoh.boussole.core.learn.assistant;

/**
 * What the Aside is doing while it answers, told as it happens: the phases it goes through and
 * the tokens the model has written so far. Nothing here is made up to look busy: a phase is told
 * when the work starts, the tokens when the model sends them. The answer itself is what
 * {@link AskAssistant#ask(AssistantQuestion, AssistantProgress)} returns.
 */
public interface AssistantProgress {

    /** Told by none: the answer alone counts. */
    AssistantProgress NONE = new AssistantProgress() {
        @Override
        public void phase(Phase phase) {
        }

        @Override
        public void written(long tokens) {
        }
    };

    enum Phase {
        /** The context of the step is put together: the session, the step on screen, what was answered. */
        READING,
        /** The model writes the answer. */
        WRITING,
        /** The answer is read with the parser of the course format. */
        CHECKING,
        /** The answer broke the format: the model corrects it, once, and the correction is read. */
        FIXING
    }

    void phase(Phase phase);

    /**
     * The tokens the model has written for this answer so far, the correction included: an
     * estimate while it writes, unless the provider counts them (see {@link LanguageModel}).
     */
    void written(long tokens);
}
