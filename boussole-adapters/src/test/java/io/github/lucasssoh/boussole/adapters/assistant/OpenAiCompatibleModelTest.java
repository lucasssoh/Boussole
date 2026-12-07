package io.github.lucasssoh.boussole.adapters.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantMessage;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModelException;
import io.github.lucasssoh.boussole.core.learn.assistant.ModelReply;
import io.github.lucasssoh.boussole.core.learn.assistant.ModelRequest;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The client of the Chat Completions API, against a provider played by a local HTTP server. */
class OpenAiCompatibleModelTest {

    private static final ModelRequest REQUEST = new ModelRequest("big-pickle", "Be short.",
            List.of(AssistantMessage.learner("Why?"), AssistantMessage.assistant("Because."), AssistantMessage.learner("And then?")), 1200);

    private HttpServer provider;
    private final AtomicReference<String> body = new AtomicReference<>();
    private final AtomicReference<String> authorization = new AtomicReference<>();

    private String start(int status, String answer, Duration delay) throws IOException {
        provider = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        provider.createContext("/v1/chat/completions", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            try {
                Thread.sleep(delay);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        provider.start();
        return "http://127.0.0.1:" + provider.getAddress().getPort() + "/v1";
    }

    @AfterEach
    void stop() {
        if (provider != null) {
            provider.stop(0);
        }
    }

    @Test
    void sends_the_instructions_and_the_conversation_and_reads_the_answer_and_its_tokens() throws Exception {
        String url = start(200, """
                {"choices":[{"message":{"role":"assistant","content":"A mental image."}}],"usage":{"prompt_tokens":5321,"completion_tokens":410}}
                """, Duration.ZERO);

        ModelReply reply = new OpenAiCompatibleModel(() -> new AssistantEndpoint(url + "/", Optional.of("sk-test"))).reply(REQUEST);

        assertThat(reply).isEqualTo(new ModelReply("A mental image.", 5321, 410));
        assertThat(authorization.get()).isEqualTo("Bearer sk-test");
        JsonNode sent = new ObjectMapper().readTree(body.get());
        assertThat(sent.path("model").asText()).isEqualTo("big-pickle");
        assertThat(sent.path("max_tokens").asInt()).isEqualTo(1200);
        assertThat(sent.path("messages").size()).isEqualTo(4);
        assertThat(sent.path("messages").path(0).path("role").asText()).isEqualTo("system");
        assertThat(sent.path("messages").path(0).path("content").asText()).isEqualTo("Be short.");
        assertThat(sent.path("messages").path(1).path("role").asText()).isEqualTo("user");
        assertThat(sent.path("messages").path(2).path("role").asText()).isEqualTo("assistant");
    }

    @Test
    void sends_no_key_to_a_provider_that_needs_none() throws Exception {
        String url = start(200, "{\"choices\":[{\"message\":{\"content\":\"Yes.\"}}]}", Duration.ZERO);

        ModelReply reply = new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST);

        assertThat(reply).isEqualTo(new ModelReply("Yes.", 0, 0));
        assertThat(authorization.get()).isNull();
    }

    @Test
    void says_what_the_provider_refused() throws Exception {
        String url = start(401, "{\"error\":{\"message\":\"Invalid API key\",\"code\":401}}", Duration.ZERO);

        assertThatThrownBy(() -> new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.of("wrong"))).reply(REQUEST))
                .isInstanceOf(LanguageModelException.class)
                .hasMessage("HTTP 401: Invalid API key");
    }

    @Test
    void gives_up_on_a_provider_that_does_not_answer_in_time() throws Exception {
        String url = start(200, "{}", Duration.ofSeconds(3));

        assertThatThrownBy(() -> new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty()), Duration.ofSeconds(1))
                .reply(REQUEST))
                .isInstanceOf(LanguageModelException.class)
                .hasMessage("no answer within 1 s");
    }

    @Test
    void an_answer_without_text_is_a_failure() throws Exception {
        String url = start(200, "{\"choices\":[{\"message\":{\"content\":null}}]}", Duration.ZERO);

        assertThatThrownBy(() -> new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST))
                .isInstanceOf(LanguageModelException.class)
                .hasMessage("the model wrote no text");
    }
}
