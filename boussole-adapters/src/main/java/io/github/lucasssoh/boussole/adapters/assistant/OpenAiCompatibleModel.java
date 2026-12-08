package io.github.lucasssoh.boussole.adapters.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantMessage;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModel;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModelException;
import io.github.lucasssoh.boussole.core.learn.assistant.ModelReply;
import io.github.lucasssoh.boussole.core.learn.assistant.ModelRequest;
import java.io.BufferedReader;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.OptionalLong;
import java.util.function.LongConsumer;
import java.util.function.Supplier;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * A model reached through the Chat Completions API of OpenAI ({@code POST {baseUrl}/chat/completions}),
 * which OpenRouter, OpenCode Zen, Ollama, LM Studio and most providers speak. The answer is asked
 * streamed ({@code "stream": true}, with the usage in the last chunk), so that the tokens written
 * so far can be told while it comes. A provider that answers whole all the same is read whole; one
 * that refuses the streamed request (400 or 422) is asked once more without it.
 *
 * <p>The tokens counted against the daily limit are those the provider gives in its usage. When it
 * gives none, they are estimated from the characters, one token for four: read (instructions and
 * conversation) and written (the answer, and the reasoning a model streams before it).
 */
public final class OpenAiCompatibleModel implements LanguageModel {

    public static final Duration TIMEOUT = Duration.ofSeconds(60);
    private static final int MESSAGE_LENGTH = 300;
    /** Characters for one token, for an estimate: about right for English and French prose. */
    private static final int CHARACTERS_PER_TOKEN = 4;
    private static final ObjectMapper JSON = new ObjectMapper();

    private final Supplier<AssistantEndpoint> endpoint;
    private final HttpClient client;
    /** How long to wait for the answer to start, and then for each piece of it. */
    private final Duration timeout;

    public OpenAiCompatibleModel(Supplier<AssistantEndpoint> endpoint) {
        this(endpoint, TIMEOUT);
    }

    OpenAiCompatibleModel(Supplier<AssistantEndpoint> endpoint, Duration timeout) {
        this.endpoint = endpoint;
        this.timeout = timeout;
        this.client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).followRedirects(HttpClient.Redirect.NORMAL).build();
    }

    @Override
    public ModelReply reply(ModelRequest request) {
        return reply(request, written -> {
        });
    }

    /**
     * A model that reasons before it answers may spend all its tokens on its reasoning and write
     * nothing: it is asked once more, told to reason briefly ({@code "reasoning": {"effort": "low"}},
     * which providers that do not know it ignore).
     */
    @Override
    public ModelReply reply(ModelRequest request, LongConsumer written) {
        try {
            return reply(request, written, false);
        } catch (OnlyThought thought) {
            long spent = thought.spent;
            try {
                return reply(request, more -> written.accept(spent + more), true);
            } catch (OnlyThought again) {
                throw new LanguageModelException("the model spent all its tokens thinking and wrote no answer: ask again in fewer words, "
                        + "or raise max_output_tokens in config.yaml");
            }
        }
    }

    /** The model reasoned and wrote no answer: with the tokens it spent. */
    private static final class OnlyThought extends RuntimeException {

        private final long spent;

        OnlyThought(long spent) {
            super(null, null, false, false);
            this.spent = spent;
        }
    }

    private ModelReply reply(ModelRequest request, LongConsumer written, boolean briefly) {
        AssistantEndpoint target = endpoint.get();
        HttpResponse<InputStream> response = send(target, body(request, true, briefly));
        if (response.statusCode() == 400 || response.statusCode() == 422) {
            close(response.body());
            response = send(target, body(request, false, false));
        }
        try (InputStream in = response.body()) {
            if (response.statusCode() / 100 == 2 && streamed(response)) {
                return readStream(in, request, written);
            }
            ModelReply reply = readWhole(response.statusCode(), new String(in.readAllBytes(), StandardCharsets.UTF_8), request);
            written.accept(reply.outputTokens());
            return reply;
        } catch (IOException e) {
            throw new LanguageModelException("the answer was cut: " + shortened(String.valueOf(e.getMessage())), e);
        }
    }

    private HttpResponse<InputStream> send(AssistantEndpoint target, ObjectNode body) {
        HttpRequest.Builder http = HttpRequest.newBuilder(uri(target.baseUrl()))
                .timeout(timeout)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
        target.key().ifPresent(key -> http.header("Authorization", "Bearer " + key));
        try {
            return client.send(http.build(), HttpResponse.BodyHandlers.ofInputStream());
        } catch (HttpTimeoutException e) {
            throw noAnswerInTime(e);
        } catch (IOException e) {
            throw new LanguageModelException("cannot reach " + target.baseUrl() + ": " + shortened(String.valueOf(e.getMessage())), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new LanguageModelException("interrupted", e);
        }
    }

    private LanguageModelException noAnswerInTime(Exception cause) {
        return new LanguageModelException("no answer within " + timeout.toSeconds() + " s", cause);
    }

    private static boolean streamed(HttpResponse<?> response) {
        return response.headers().firstValue("Content-Type").orElse("").toLowerCase(Locale.ROOT).startsWith("text/event-stream");
    }

    /**
     * Reads the chunks of a streamed answer, as server-sent events: {@code data: {...}} lines, an
     * event ending at a blank line, {@code data: [DONE]} at the end; a line starting with {@code :}
     * is a comment some providers send to keep the connection open.
     */
    private ModelReply readStream(InputStream in, ModelRequest request, LongConsumer written) throws IOException {
        StreamedReply reply = new StreamedReply();
        try (Watchdog watchdog = new Watchdog(in, timeout);
                BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            StringBuilder data = new StringBuilder();
            String line;
            boolean done = false;
            while (!done && (line = reader.readLine()) != null) {
                watchdog.alive();
                if (line.isEmpty()) {
                    done = reply.read(data.toString(), written);
                    data.setLength(0);
                } else if (line.startsWith("data:")) {
                    data.append(data.isEmpty() ? "" : "\n").append(line.substring(line.startsWith("data: ") ? 6 : 5));
                }
            }
            if (!done && !data.isEmpty()) {
                reply.read(data.toString(), written);
            }
            if (watchdog.expired()) {
                throw noAnswerInTime(null);
            }
        } catch (IOException e) {
            throw new LanguageModelException("the answer was cut: " + shortened(String.valueOf(e.getMessage())), e);
        }
        if (reply.text.toString().isBlank()) {
            if (reply.reasoningCharacters > 0 || reply.cutForLength) {
                long spent = reply.outputTokens.orElse(estimate(reply.writtenCharacters));
                written.accept(spent);
                throw new OnlyThought(spent);
            }
            throw new LanguageModelException("the model wrote no text");
        }
        long output = reply.outputTokens.orElse(estimate(reply.writtenCharacters));
        written.accept(output);
        return new ModelReply(reply.text.toString(), reply.inputTokens.orElse(estimate(request)), output);
    }

    /** What the chunks have brought so far: the text, the characters written, the usage when it came. */
    private static final class StreamedReply {

        private final StringBuilder text = new StringBuilder();
        private long writtenCharacters;
        private long reasoningCharacters;
        /** The provider stopped the answer at the limit of tokens ({@code finish_reason: length}). */
        private boolean cutForLength;
        private OptionalLong inputTokens = OptionalLong.empty();
        private OptionalLong outputTokens = OptionalLong.empty();

        /** Reads the data of one event; true at {@code [DONE]}. */
        boolean read(String data, LongConsumer written) {
            String payload = data.strip();
            if (payload.isEmpty()) {
                return false;
            }
            if (payload.equals("[DONE]")) {
                return true;
            }
            JsonNode chunk;
            try {
                chunk = JSON.readTree(payload);
            } catch (JacksonException e) {
                throw new LanguageModelException("a piece of the answer that is not JSON: " + shortened(payload));
            }
            if (chunk.has("error")) {
                throw new LanguageModelException(shortened(error(chunk)));
            }
            JsonNode delta = chunk.path("choices").path(0).path("delta");
            String content = textOf(delta.path("content"));
            // Reasoning comes before the answer with some models: not shown, but written, and counted.
            int reasoning = textOf(delta.path("reasoning")).length() + textOf(delta.path("reasoning_content")).length();
            text.append(content);
            reasoningCharacters += reasoning;
            if ("length".equals(chunk.path("choices").path(0).path("finish_reason").asText(""))) {
                cutForLength = true;
            }
            if (content.length() + reasoning > 0) {
                writtenCharacters += content.length() + reasoning;
                // The usage comes at the end only: until then, the tokens written are estimated.
                written.accept(estimate(writtenCharacters));
            }
            JsonNode usage = chunk.path("usage");
            if (usage.path("prompt_tokens").isNumber()) {
                inputTokens = OptionalLong.of(usage.path("prompt_tokens").asLong());
            }
            if (usage.path("completion_tokens").isNumber()) {
                outputTokens = OptionalLong.of(usage.path("completion_tokens").asLong());
            }
            return false;
        }

        private static String textOf(JsonNode node) {
            return node.isString() ? node.asText() : "";
        }
    }

    /**
     * Closes the answer when nothing came for {@code timeout}: a provider that stops in the middle
     * would otherwise keep the learner waiting forever. A closed answer reads as its end, so the
     * reader asks {@link #expired()} after it.
     */
    private static final class Watchdog implements AutoCloseable {

        private final Closeable stream;
        private final long timeoutNanos;
        private final Thread thread;
        private volatile long last = System.nanoTime();
        private volatile boolean expired;

        Watchdog(Closeable stream, Duration timeout) {
            this.stream = stream;
            this.timeoutNanos = timeout.toNanos();
            this.thread = Thread.ofVirtual().name("aside-answer-watchdog").start(this::watch);
        }

        void alive() {
            last = System.nanoTime();
        }

        boolean expired() {
            return expired;
        }

        private void watch() {
            try {
                while (true) {
                    long left = last + timeoutNanos - System.nanoTime();
                    if (left <= 0) {
                        expired = true;
                        stream.close();
                        return;
                    }
                    Thread.sleep(Duration.ofNanos(left));
                }
            } catch (InterruptedException | IOException e) {
                // The answer is over, or closing it failed: either way there is nothing left to watch.
            }
        }

        @Override
        public void close() {
            thread.interrupt();
        }
    }

    private static void close(InputStream in) {
        try {
            in.close();
        } catch (IOException e) {
            // A refused request: what it said does not matter, it is asked again.
        }
    }

    private static long estimate(long characters) {
        return (characters + CHARACTERS_PER_TOKEN - 1) / CHARACTERS_PER_TOKEN;
    }

    /** The tokens read, estimated from the instructions and the conversation sent. */
    private static long estimate(ModelRequest request) {
        return estimate(request.system().length() + request.messages().stream().mapToLong(message -> message.text().length()).sum());
    }

    private static URI uri(String baseUrl) {
        String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        try {
            return URI.create(base + "/chat/completions");
        } catch (IllegalArgumentException e) {
            throw new LanguageModelException("not a web address: " + baseUrl, e);
        }
    }

    private static ObjectNode body(ModelRequest request, boolean stream, boolean briefly) {
        ObjectNode body = JSON.createObjectNode().put("model", request.model()).put("max_tokens", request.maxOutputTokens());
        if (briefly) {
            body.putObject("reasoning").put("effort", "low");
        }
        if (stream) {
            body.put("stream", true);
            body.putObject("stream_options").put("include_usage", true);
        }
        ArrayNode messages = body.putArray("messages");
        messages.addObject().put("role", "system").put("content", request.system());
        for (AssistantMessage message : request.messages()) {
            messages.addObject().put("role", message.role() == AssistantMessage.Role.LEARNER ? "user" : "assistant").put("content", message.text());
        }
        return body;
    }

    /** An answer that came whole: a refusal, or a provider that does not stream. */
    private static ModelReply readWhole(int status, String text, ModelRequest request) {
        JsonNode body;
        try {
            body = JSON.readTree(text);
        } catch (JacksonException e) {
            throw new LanguageModelException(status / 100 == 2 ? "an answer that is not JSON" : "HTTP " + status + ": " + shortened(text));
        }
        if (status / 100 != 2) {
            throw new LanguageModelException("HTTP " + status + ": " + shortened(error(body)));
        }
        JsonNode content = body.path("choices").path(0).path("message").path("content");
        if (content.isMissingNode() || content.isNull() || content.asText().isBlank()) {
            throw new LanguageModelException(body.has("error") ? shortened(error(body)) : "the model wrote no text");
        }
        JsonNode usage = body.path("usage");
        long input = usage.path("prompt_tokens").isNumber() ? usage.path("prompt_tokens").asLong() : estimate(request);
        long output = usage.path("completion_tokens").isNumber() ? usage.path("completion_tokens").asLong() : estimate(content.asText().length());
        return new ModelReply(content.asText(), input, output);
    }

    /** What a provider says went wrong: {@code error.message}, {@code error} or {@code message}, as they differ. */
    private static String error(JsonNode body) {
        JsonNode error = body.path("error");
        if (error.path("message").isValueNode()) {
            return error.path("message").asText();
        }
        if (error.isValueNode()) {
            return error.asText();
        }
        return body.path("message").isValueNode() ? body.path("message").asText() : body.toString();
    }

    private static String shortened(String text) {
        String line = text.strip().replaceAll("\\s+", " ");
        return line.length() > MESSAGE_LENGTH ? line.substring(0, MESSAGE_LENGTH) + "…" : line;
    }
}
