package io.github.lucasssoh.boussole.adapters.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpHandler;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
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
    private final List<String> bodies = new CopyOnWriteArrayList<>();

    private String start(int status, String answer, Duration delay) throws IOException {
        return start(exchange -> {
            sleep(delay);
            byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
    }

    /** A provider that streams its answer: each piece is written and sent at once, after {@code pause}. */
    private String startStreaming(Duration pause, String... pieces) throws IOException {
        return start(exchange -> {
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
            exchange.sendResponseHeaders(200, 0);
            try (OutputStream out = exchange.getResponseBody()) {
                for (String piece : pieces) {
                    sleep(pause);
                    out.write(piece.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
            } catch (IOException e) {
                // The client gave up: the test says whether it should have.
            }
        });
    }

    private String start(HttpHandler answer) throws IOException {
        provider = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        provider.createContext("/v1/chat/completions", exchange -> {
            String sent = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            body.set(sent);
            bodies.add(sent);
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            answer.handle(exchange);
        });
        provider.start();
        return "http://127.0.0.1:" + provider.getAddress().getPort() + "/v1";
    }

    private static void sleep(Duration delay) {
        try {
            Thread.sleep(delay);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static String chunk(String content) {
        return "data: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"" + content + "\"}}]}\n\n";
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

        assertThat(authorization.get()).isNull();
        // No usage: estimated, one token for four characters ("Yes." written; 30 characters read).
        assertThat(reply).isEqualTo(new ModelReply("Yes.", 8, 1));
    }

    @Test
    void reads_a_streamed_answer_telling_the_tokens_as_they_come_then_those_the_provider_counted() throws Exception {
        String url = startStreaming(Duration.ofMillis(5),
                "data: {\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":\"\"}}]}\n\n",
                chunk("A mental "), chunk("image, "), chunk("drawn."),
                "data: {\"choices\":[],\"usage\":{\"prompt_tokens\":5321,\"completion_tokens\":7}}\n\n",
                "data: [DONE]\n\n");
        List<Long> told = new ArrayList<>();

        ModelReply reply = new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST, told::add);

        assertThat(reply).isEqualTo(new ModelReply("A mental image, drawn.", 5321, 7));
        assertThat(told).containsExactly(3L, 4L, 6L, 7L);
        JsonNode sent = new ObjectMapper().readTree(body.get());
        assertThat(sent.path("stream").asBoolean()).isTrue();
        assertThat(sent.path("stream_options").path("include_usage").asBoolean()).isTrue();
    }

    @Test
    void a_model_that_only_reasoned_is_asked_again_to_reason_briefly_and_both_counts_add_up() throws Exception {
        String thinking = "data: {\"choices\":[{\"delta\":{\"reasoning\":\"Let me think about it at length.\"},\"finish_reason\":\"length\"}],"
                + "\"usage\":{\"prompt_tokens\":900,\"completion_tokens\":1200}}\n\ndata: [DONE]\n\n";
        String answering = chunk("Short.") + "data: {\"choices\":[],\"usage\":{\"prompt_tokens\":900,\"completion_tokens\":40}}\n\ndata: [DONE]\n\n";
        String url = start(exchange -> {
            byte[] bytes = (bodies.size() == 1 ? thinking : answering).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        List<Long> told = new ArrayList<>();

        ModelReply reply = new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST, told::add);

        assertThat(reply.text()).isEqualTo("Short.");
        assertThat(told.getLast()).isEqualTo(1240L);
        assertThat(new ObjectMapper().readTree(bodies.getFirst()).has("reasoning")).isFalse();
        assertThat(new ObjectMapper().readTree(bodies.getLast()).path("reasoning").path("effort").asText()).isEqualTo("low");
    }

    @Test
    void a_streamed_answer_without_usage_is_counted_by_its_characters() throws Exception {
        String url = startStreaming(Duration.ZERO, ": OPENROUTER PROCESSING\n\n", chunk("Twelve chars"), chunk(" more."), "data: [DONE]\n\n");
        List<Long> told = new ArrayList<>();

        ModelReply reply = new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST, told::add);

        assertThat(reply).isEqualTo(new ModelReply("Twelve chars more.", 8, 5));
        assertThat(told).containsExactly(3L, 5L, 5L);
    }

    @Test
    void a_provider_that_refuses_the_streamed_request_is_asked_again_without_it() throws Exception {
        String url = start(exchange -> {
            boolean streamed = bodies.getLast().contains("\"stream\":true");
            byte[] bytes = (streamed ? "{\"error\":{\"message\":\"unknown field stream_options\"}}"
                    : "{\"choices\":[{\"message\":{\"content\":\"Whole.\"}}],\"usage\":{\"prompt_tokens\":9,\"completion_tokens\":2}}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(streamed ? 400 : 200, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });

        ModelReply reply = new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST);

        assertThat(reply).isEqualTo(new ModelReply("Whole.", 9, 2));
        assertThat(bodies).hasSize(2);
        assertThat(bodies.getLast()).doesNotContain("stream");
    }

    @Test
    void an_error_in_the_middle_of_a_streamed_answer_is_what_the_provider_said() throws Exception {
        String url = startStreaming(Duration.ZERO, chunk("Half"), "data: {\"error\":{\"message\":\"Provider overloaded\"}}\n\n");

        assertThatThrownBy(() -> new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty())).reply(REQUEST))
                .isInstanceOf(LanguageModelException.class)
                .hasMessage("Provider overloaded");
    }

    @Test
    void gives_up_on_a_streamed_answer_that_stops_in_the_middle() throws Exception {
        String url = startStreaming(Duration.ofMillis(2500), chunk("Never"), "data: [DONE]\n\n");

        assertThatThrownBy(() -> new OpenAiCompatibleModel(() -> new AssistantEndpoint(url, Optional.empty()), Duration.ofSeconds(1))
                .reply(REQUEST))
                .isInstanceOf(LanguageModelException.class)
                .hasMessage("no answer within 1 s");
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
