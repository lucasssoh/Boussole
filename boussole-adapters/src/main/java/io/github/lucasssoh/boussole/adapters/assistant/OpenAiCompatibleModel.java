package io.github.lucasssoh.boussole.adapters.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantMessage;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModel;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModelException;
import io.github.lucasssoh.boussole.core.learn.assistant.ModelReply;
import io.github.lucasssoh.boussole.core.learn.assistant.ModelRequest;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.function.Supplier;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * A model reached through the Chat Completions API of OpenAI ({@code POST {baseUrl}/chat/completions}),
 * which OpenRouter, OpenCode Zen, Ollama, LM Studio and most providers speak. The answer comes
 * whole, not streamed.
 */
public final class OpenAiCompatibleModel implements LanguageModel {

    public static final Duration TIMEOUT = Duration.ofSeconds(60);
    private static final int MESSAGE_LENGTH = 300;
    private static final ObjectMapper JSON = new ObjectMapper();

    private final Supplier<AssistantEndpoint> endpoint;
    private final HttpClient client;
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
        AssistantEndpoint target = endpoint.get();
        HttpRequest.Builder http = HttpRequest.newBuilder(uri(target.baseUrl()))
                .timeout(timeout)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body(request))));
        target.key().ifPresent(key -> http.header("Authorization", "Bearer " + key));
        HttpResponse<String> response;
        try {
            response = client.send(http.build(), HttpResponse.BodyHandlers.ofString());
        } catch (HttpTimeoutException e) {
            throw new LanguageModelException("no answer within " + timeout.toSeconds() + " s", e);
        } catch (IOException e) {
            throw new LanguageModelException("cannot reach " + target.baseUrl() + ": " + shortened(String.valueOf(e.getMessage())), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new LanguageModelException("interrupted", e);
        }
        return read(response);
    }

    private static URI uri(String baseUrl) {
        String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        try {
            return URI.create(base + "/chat/completions");
        } catch (IllegalArgumentException e) {
            throw new LanguageModelException("not a web address: " + baseUrl, e);
        }
    }

    private static ObjectNode body(ModelRequest request) {
        ObjectNode body = JSON.createObjectNode().put("model", request.model()).put("max_tokens", request.maxOutputTokens());
        ArrayNode messages = body.putArray("messages");
        messages.addObject().put("role", "system").put("content", request.system());
        for (AssistantMessage message : request.messages()) {
            messages.addObject().put("role", message.role() == AssistantMessage.Role.LEARNER ? "user" : "assistant").put("content", message.text());
        }
        return body;
    }

    private static ModelReply read(HttpResponse<String> response) {
        JsonNode body;
        try {
            body = JSON.readTree(response.body());
        } catch (JacksonException e) {
            throw new LanguageModelException(response.statusCode() / 100 == 2
                    ? "an answer that is not JSON"
                    : "HTTP " + response.statusCode() + ": " + shortened(response.body()));
        }
        if (response.statusCode() / 100 != 2) {
            throw new LanguageModelException("HTTP " + response.statusCode() + ": " + shortened(error(body)));
        }
        JsonNode content = body.path("choices").path(0).path("message").path("content");
        if (content.isMissingNode() || content.isNull() || content.asText().isBlank()) {
            throw new LanguageModelException(body.has("error") ? shortened(error(body)) : "the model wrote no text");
        }
        JsonNode usage = body.path("usage");
        return new ModelReply(content.asText(), usage.path("prompt_tokens").asLong(0), usage.path("completion_tokens").asLong(0));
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
