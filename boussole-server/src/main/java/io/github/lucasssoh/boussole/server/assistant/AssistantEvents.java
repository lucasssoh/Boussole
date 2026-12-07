package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.ContentNotFoundException;
import io.github.lucasssoh.boussole.core.learn.LearningRuleException;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantAnswer;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantNotConfiguredException;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantProgress;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModelException;
import io.github.lucasssoh.boussole.server.api.ApiFailure;
import java.io.IOException;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * A question to the Aside answered as server-sent events: {@code phase} when the use case starts
 * reading, writing, checking or fixing; {@code progress} with the tokens written so far, at most
 * every {@link #PROGRESS_EVERY}; then one {@code answer}, the same JSON as the answer not streamed,
 * or one {@code error}, with the code the answer not streamed would have in its body
 * ({@code not_configured}, {@code provider}, {@code refused}, {@code not_found}).
 *
 * <p>When the page has gone, the answer is still finished, so that the tokens it spent are
 * counted against the daily limit; nothing more is sent.
 */
final class AssistantEvents implements AssistantProgress {

    static final Duration PROGRESS_EVERY = Duration.ofMillis(200);
    /** Long enough for two calls to the model, each allowed a minute of silence between its pieces. */
    static final Duration TIMEOUT = Duration.ofMinutes(10);
    private static final Logger LOG = LoggerFactory.getLogger(AssistantEvents.class);

    private final SseEmitter emitter = new SseEmitter(TIMEOUT.toMillis());
    private volatile boolean gone;
    private long lastProgress = Long.MIN_VALUE;

    SseEmitter emitter() {
        return emitter;
    }

    /** Runs the question off the request thread, then sends its answer or why there is none. */
    void answer(Supplier<AssistantAnswer> ask) {
        Thread.ofVirtual().name("aside-answer").start(() -> {
            try {
                send("answer", AssistantAnswerView.of(ask.get()));
            } catch (AssistantNotConfiguredException e) {
                fail("not_configured", e);
            } catch (LanguageModelException e) {
                fail("provider", e);
            } catch (LearningRuleException e) {
                fail("refused", e);
            } catch (ContentNotFoundException e) {
                fail("not_found", e);
            } catch (RuntimeException e) {
                LOG.error("the Aside could not answer", e);
                fail("internal", e);
            }
            emitter.complete();
        });
    }

    @Override
    public void phase(Phase phase) {
        send("phase", Map.of("phase", phase.name().toLowerCase(Locale.ROOT)));
    }

    @Override
    public synchronized void written(long tokens) {
        long now = System.nanoTime();
        if (lastProgress == Long.MIN_VALUE || now - lastProgress >= PROGRESS_EVERY.toNanos()) {
            lastProgress = now;
            send("progress", Map.of("tokens", tokens));
        }
    }

    private void fail(String code, RuntimeException e) {
        send("error", new ApiFailure(code, e.getMessage()));
    }

    private synchronized void send(String name, Object data) {
        if (gone) {
            return;
        }
        try {
            emitter.send(SseEmitter.event().name(name).data(data, MediaType.APPLICATION_JSON));
        } catch (IOException | IllegalStateException e) {
            gone = true;
        }
    }
}
