package io.github.lucasssoh.boussole.server;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import io.github.lucasssoh.boussole.adapters.assistant.AssistantSettingsFile;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.ObjectMapper;

/** The HTTP API on the example subject, through a real server; the model of the Aside is played by a local HTTP server. */
class ServerApiTest {

    static {
        System.setProperty("jdk.httpclient.allowRestrictedHeaders", "host");
    }

    @TempDir
    static Path data;

    private static RunningServer server;
    private static HttpServer provider;
    private static String providerUrl;
    private static final AtomicReference<String> sentToProvider = new AtomicReference<>();
    private static final AtomicReference<String> keySent = new AtomicReference<>();
    private final HttpClient client = HttpClient.newHttpClient();

    private static final String MODEL_ANSWER = """
            Le circuit virtuel **établit** un chemin d'abord.

            ::::mcq{#practice}
            Qui garde un état par communication ?

            - [ ] Le datagramme
              > Non, il ne garde rien.
            - [x] Le circuit virtuel

            :::solution
            Le circuit virtuel, une entrée par circuit.
            :::
            ::::
            """;

    @BeforeAll
    static void start() throws IOException {
        ObjectMapper json = new ObjectMapper();
        provider = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        provider.createContext("/v1/chat/completions", exchange -> {
            String request = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            sentToProvider.set(request);
            keySent.set(exchange.getRequestHeaders().getFirst("Authorization"));
            boolean fail = request.contains("PROVIDER-FAIL");
            byte[] bytes = json.writeValueAsBytes(fail
                    ? Map.of("error", Map.of("message", "overloaded"))
                    : Map.of("choices", List.of(Map.of("message", Map.of("content", MODEL_ANSWER))),
                            "usage", Map.of("prompt_tokens", 100, "completion_tokens", 10)));
            exchange.sendResponseHeaders(fail ? 500 : 200, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        provider.start();
        providerUrl = "http://127.0.0.1:" + provider.getAddress().getPort() + "/v1";
        Files.writeString(data.resolve("config.yaml"), "assistant:\n  provider: custom\n  base_url: " + providerUrl + "\n  model: fake\n");
        server = BoussoleServer.start(new ServerSettings(
                0, () -> List.of(Path.of("../examples/reseaux")), List.of(), data.resolve("state.db"), Optional.empty(), false, Optional.empty(),
                AssistantSettingsFile.beside(data.resolve("config.yaml"), Optional.empty())));
    }

    @AfterAll
    static void stop() {
        server.close();
        provider.stop(0);
    }

    private HttpResponse<String> put(String path, String json) throws IOException, InterruptedException {
        return client.send(HttpRequest.newBuilder(uri(path))
                .header("Content-Type", "application/json")
                .header("X-Boussole", "1")
                .PUT(HttpRequest.BodyPublishers.ofString(json))
                .build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(String path) throws IOException, InterruptedException {
        return client.send(HttpRequest.newBuilder(uri(path)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(String path, String json) throws IOException, InterruptedException {
        return client.send(HttpRequest.newBuilder(uri(path))
                .header("Content-Type", "application/json")
                .header("X-Boussole", "1")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> postStreamed(String path, String json) throws IOException, InterruptedException {
        return client.send(HttpRequest.newBuilder(uri(path))
                .header("Content-Type", "application/json")
                .header("Accept", "text/event-stream")
                .header("X-Boussole", "1")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build(), HttpResponse.BodyHandlers.ofString());
    }

    /** The names of the events of a stream, in order. */
    private static List<String> eventNames(String stream) {
        return stream.lines().filter(line -> line.startsWith("event:")).map(line -> line.substring("event:".length()).strip()).toList();
    }

    /** The data of the first event of that name. */
    private static String eventData(String stream, String name) {
        List<String> lines = stream.lines().toList();
        int at = lines.indexOf("event:" + name);
        return lines.get(at + 1).substring("data:".length());
    }

    private static URI uri(String path) {
        return URI.create("http://localhost:" + server.port() + path);
    }

    @Test
    void lists_the_subjects() throws Exception {
        assertThat(get("/api/subjects").body()).contains("\"id\":\"reseaux\"", "\"written\":2");
    }

    @Test
    void a_track_keeps_its_colour_and_the_learner_may_choose_another() throws Exception {
        assertThat(get("/api/subjects").body()).contains("\"color\":", "\"domain\":\"information-technology\"",
                "\"chapters\":[{\"title\":", "\"planned\":", "\"current\":", "\"answered\":", "\"questions\":3");

        assertThat(put("/api/subjects/reseaux/color", "{\"color\":4}").statusCode()).isEqualTo(204);
        assertThat(get("/api/subjects").body()).contains("\"id\":\"reseaux\"", "\"color\":4");
        assertThat(put("/api/subjects/reseaux/color", "{\"color\":9}").statusCode()).isEqualTo(409);
        assertThat(put("/api/subjects/nowhere/color", "{\"color\":1}").statusCode()).isEqualTo(404);
    }

    @Test
    void the_heading_plans_once_an_exam_date_is_given_and_keeps_its_settings() throws Exception {
        assertThat(get("/api/cap").body()).contains("\"active\":false", "\"subject\":\"reseaux\"", "\"planned\":\"key\"");

        String exam = LocalDate.now().plusDays(3).toString();
        HttpResponse<String> planned = put("/api/cap/tracks/reseaux",
                "{\"exam\":{\"day\":\"" + exam + "\",\"start\":\"08:00\",\"end\":\"10:00\"},\"confidence\":30,\"pace\":null}");
        assertThat(planned.statusCode()).isEqualTo(200);
        assertThat(planned.body()).contains("\"active\":true", "\"exams\":[\"reseaux\"]", "\"confidence\":30", "\"trunkLeft\":");

        assertThat(put("/api/cap/importance/reseaux/couche-reseau", "{\"importance\":\"none\"}").body()).contains("\"learner\":\"none\"");
        assertThat(put("/api/cap/importance/reseaux/couche-reseau", "{\"importance\":\"maybe\"}").statusCode()).isEqualTo(400);
        assertThat(put("/api/cap/days/" + exam, "{\"slots\":[{\"start\":\"14:00\",\"end\":\"16:00\"}]}").body())
                .contains("\"exceptions\":[{\"day\":\"" + exam + "\",\"slots\":[{\"start\":\"14:00\",\"end\":\"16:00\"}]}]");
        assertThat(put("/api/cap/days/" + exam, "{\"slots\":[{\"start\":\"16:00\",\"end\":\"14:00\"}]}").statusCode()).isEqualTo(400);
        assertThat(client.send(HttpRequest.newBuilder(uri("/api/cap/days/" + exam)).header("X-Boussole", "1").DELETE().build(),
                HttpResponse.BodyHandlers.ofString()).body()).contains("\"exceptions\":[]");
        assertThat(post("/api/cap/notice/close", "{}").statusCode()).isEqualTo(200);

        put("/api/cap/importance/reseaux/couche-reseau", "{\"importance\":null}");
        assertThat(put("/api/cap/tracks/reseaux", "{\"exam\":null,\"confidence\":50,\"pace\":null}").body()).contains("\"active\":false");
    }

    @Test
    void a_session_never_carries_answers_nor_solutions() throws Exception {
        HttpResponse<String> session = get("/api/subjects/reseaux/sessions/s11");

        assertThat(session.statusCode()).isEqualTo(200);
        assertThat(session.body())
                .contains("\"type\":\"mcq\"", "\"kind\":\"notion\"", "Circuit virtuel")
                .doesNotContain("Le circuit virtuel : chaque routeur", "Non : en datagramme", "\"correct\":");
    }

    @Test
    void a_review_shows_the_questions_it_asks_again() throws Exception {
        assertThat(get("/api/subjects/reseaux/sessions/r19").body()).contains("\"id\":\"s11-a1\"", "\"reused\":true");
    }

    @Test
    void an_attempt_is_checked_then_the_solution_opens() throws Exception {
        assertThat(get("/api/subjects/reseaux/exercises/s11-w1/solution").statusCode()).isEqualTo(409);

        HttpResponse<String> attempt = post("/api/subjects/reseaux/exercises/s11-w1/attempts",
                "{\"kind\":\"value\",\"value\":\"  Le Forwarding \"}");

        assertThat(attempt.body()).contains("\"verdict\":\"correct\"", "\"attempts\":1", "consulte la table", "\"stars\":3");
        assertThat(get("/api/subjects/reseaux/exercises/s11-w1/solution").body())
                .contains("\"kind\":\"value\"", "forwarding", "consulte la table");
    }

    @Test
    void reports_points_ranks_and_streak() throws Exception {
        post("/api/subjects/reseaux/exercises/s11-a1/attempts?session=s11", "{\"kind\":\"value\",\"value\":\"48\"}");

        assertThat(get("/api/stats").body()).contains("\"points\":", "\"culture\":{\"tier\":\"curious\",\"division\":5,\"level\":1",
                "\"domain\":\"information-technology\"", "\"specialty\":{\"tier\":\"novice\"", "\"streakDays\":",
                "\"records\":{\"bestStreak\":", "\"route\":[{\"tier\":\"curious\",\"division\":5,\"from\":0.0,\"firstLevel\":1}");
        assertThat(get("/api/achievements").body()).contains("{\"id\":\"drop-by-drop\",\"value\":", "\"thresholds\":[3,7,21,60,365]}",
                "\"id\":\"from-stream-to-ocean\"");
        assertThat(get("/api/ranks").body()).contains("{\"tier\":\"grand-sage\",\"division\":0,\"from\":400000.0,\"firstLevel\":491}",
                "{\"tier\":\"luminary\",\"division\":0,\"from\":80000.0,\"firstLevel\":421}");
    }

    @Test
    void the_stars_of_an_answer_stay_with_the_lesson_and_its_session() throws Exception {
        post("/api/subjects/reseaux/exercises/s11-a1/attempts?session=s11", "{\"kind\":\"value\",\"value\":\"48\"}");

        assertThat(get("/api/subjects/reseaux/sessions/s11").body()).contains("\"answeredHere\":\"correct\",\"answeredStars\":3");
        assertThat(get("/api/subjects/reseaux").body()).contains("\"stars\":3,\"possibleStars\":12");
    }

    @Test
    void a_wrong_choice_brings_its_feedback() throws Exception {
        assertThat(post("/api/subjects/reseaux/exercises/s11-a2/attempts", "{\"kind\":\"choices\",\"picked\":[0]}").body())
                .contains("\"verdict\":\"wrong\"", "Non : en datagramme");
    }

    @Test
    void hints_come_one_at_a_time() throws Exception {
        assertThat(post("/api/subjects/reseaux/exercises/s11-p1/hints", "").body()).contains("\"number\":1", "\"total\":1");
        assertThat(post("/api/subjects/reseaux/exercises/s11-p1/hints", "").statusCode()).isEqualTo(409);
    }

    @Test
    void the_subject_resumes_in_the_session_answered_in() throws Exception {
        post("/api/subjects/reseaux/exercises/s11-a1/attempts?session=r19", "{\"kind\":\"value\",\"value\":\"48\"}");

        assertThat(get("/api/subjects/reseaux").body()).contains("\"resume\":{\"id\":\"r19\"");
    }

    @Test
    void the_choices_of_an_mcq_are_shown_shuffled_the_same_way_each_time() throws Exception {
        String session = get("/api/subjects/reseaux/sessions/s11").body();
        int mcq = session.indexOf("\"id\":\"s11-a2\"");
        String order = session.substring(session.indexOf("\"order\":", mcq), session.indexOf("]", session.indexOf("\"order\":", mcq)) + 1);

        assertThat(order).doesNotContain("[0,1,2]").doesNotContain("[0,1]").doesNotContain("[0,1,2,3]");
        assertThat(get("/api/subjects/reseaux/sessions/s11").body()).contains(order);
    }

    @Test
    void a_track_says_how_demanding_it_is_its_field_and_its_score() throws Exception {
        assertThat(get("/api/subjects/reseaux").body()).contains("\"level\":\"master\"", "\"domain\":\"information-technology\"",
                "\"score\":{\"earned\":", "\"possible\":18.0}");
    }

    @Test
    void a_session_says_which_prerequisites_it_waits_for() throws Exception {
        assertThat(get("/api/subjects/reseaux").body())
                .contains("\"waitingFor\":[{\"subject\":\"reseaux\",\"session\":\"s11\",\"title\":\"Rôle de la couche réseau\"}]");
    }

    @Test
    void a_chapter_says_which_chapters_it_waits_for() throws Exception {
        assertThat(get("/api/subjects/reseaux").body())
                .contains("{\"id\":\"couche-reseau\",\"title\":", "\"after\":[],\"waitingFor\":[],\"sessions\":[",
                        "\"after\":[\"s11\"]");
    }

    @Test
    void a_finished_session_shows_in_the_course() throws Exception {
        assertThat(post("/api/subjects/reseaux/sessions/s11/finish", "{\"spentSeconds\":3000}").body()).contains("\"bonus\":0.0");
        assertThat(get("/api/subjects/reseaux").body()).contains("\"id\":\"s11\"", "\"finished\":true");
    }

    @Test
    void a_finished_session_can_be_played_again_and_earns_nothing() throws Exception {
        post("/api/subjects/reseaux/sessions/s11/finish", "{\"spentSeconds\":3000}");

        HttpResponse<String> replay = post("/api/subjects/reseaux/exercises/s11-a2/attempts?session=s11&replay=true", "{\"kind\":\"choices\",\"picked\":[1]}");
        assertThat(replay.statusCode()).isEqualTo(200);
        assertThat(replay.body()).contains("\"pointsGained\":0.0");
    }

    @Test
    void a_missed_question_waits_in_the_review_and_its_track_can_be_left_out() throws Exception {
        post("/api/subjects/reseaux/exercises/s11-a2/attempts", "{\"kind\":\"choices\",\"picked\":[0]}");

        assertThat(get("/api/review").body()).contains("\"answered\":[]", "\"left\":[]", "\"another\":false", "\"nextDay\":\"" + LocalDate.now().plusDays(7) + "\"",
                "\"tracks\":[{\"id\":\"reseaux\"", "\"reviewed\":true}]");
        assertThat(put("/api/review/tracks/reseaux", "{\"reviewed\":false}").body()).contains("\"nextDay\":null", "\"reviewed\":false}]");
        assertThat(put("/api/review/tracks/reseaux", "{\"reviewed\":true}").body()).contains("\"reviewed\":true}]");
    }

    @Test
    void an_answer_no_longer_known_counts_as_wrong_and_shows_the_solution() throws Exception {
        post("/api/subjects/reseaux/exercises/s11-a2/attempts", "{\"kind\":\"choices\",\"picked\":[0]}");

        assertThat(post("/api/subjects/reseaux/exercises/s11-a2/forgotten", "").body())
                .contains("\"verdict\":\"wrong\"", "\"expected\":{\"kind\":\"choices\"", "\"pointsGained\":0.0", "\"stars\":0");
    }

    @Test
    void a_rubric_comes_with_the_solution_and_its_criteria_give_the_stars() throws Exception {
        String session = get("/api/subjects/reseaux/sessions/s11").body();
        assertThat(session).contains("\"kind\":\"free\",\"paper\":true,\"rubric\":true").doesNotContain("Un argument pour");

        assertThat(get("/api/subjects/reseaux/exercises/s11-p1/solution").body())
                .contains("\"kind\":\"rubric\"", "Un argument pour", "\"weight\":1.0");
        HttpResponse<String> attempt = post("/api/subjects/reseaux/exercises/s11-p1/attempts", "{\"kind\":\"rubric\",\"met\":[0,2]}");
        assertThat(attempt.body()).contains("\"verdict\":\"partly\"", "\"stars\":2", "\"pointsGained\":0.0");
    }

    @Test
    void an_algorithm_comes_line_by_line_and_the_session_says_whether_code_is_coloured() throws Exception {
        String session = get("/api/subjects/reseaux/sessions/s11").body();

        assertThat(session).contains("{\"type\":\"algorithm\",\"label\":\"Un routeur, pour chaque datagramme\",\"lines\":[",
                "{\"depth\":0,\"text\":\"pour chaque datagramme reçu faire\"}",
                "{\"depth\":2,\"text\":\"envoyer le datagramme sur l'interface de cette entrée   // aucun état par communication\"}",
                "\"codeColors\":true");
    }

    @Test
    void each_block_read_in_a_session_carries_its_time() throws Exception {
        String session = get("/api/subjects/reseaux/sessions/s11").body();

        assertThat(session)
                .containsPattern("\\{\"type\":\"prose\",\"markdown\":\"(?:[^\"\\\\]|\\\\.)*\",\"minutes\":0\\.\\d+}")
                .containsPattern("\\{\"type\":\"example\",\"label\":\"Ce que vaut la hiérarchie\",\"blocks\":\\[.*?],\"minutes\":\\d")
                .contains("{\"depth\":2,\"text\":\"jeter le datagramme\"}],\"minutes\":0.6");
    }

    @Test
    void serves_the_documents_of_the_subject_only() throws Exception {
        assertThat(get("/api/subjects/reseaux/files/sources/Reseaux_Cours_Intro_2026.pdf").headers().firstValue("Content-Type"))
                .contains("application/pdf");
        assertThat(get("/api/subjects/reseaux/files/sources/Reseaux_Cours_Intro_2026.pdf?original").headers().firstValue("Content-Type"))
                .contains("application/pdf");
        assertThat(get("/api/subjects/reseaux/files/../../pom.xml").statusCode()).isEqualTo(404);
        assertThat(get("/api/subjects/reseaux/files/%2E%2E/%2E%2E/pom.xml").statusCode()).isEqualTo(404);
    }

    @Test
    void refuses_a_post_without_the_boussole_header() throws Exception {
        HttpResponse<String> forged = client.send(HttpRequest.newBuilder(uri("/api/subjects/reseaux/exercises/s11-a1/attempts"))
                .header("Content-Type", "text/plain")
                .POST(HttpRequest.BodyPublishers.ofString("{\"kind\":\"value\",\"value\":\"48\"}"))
                .build(), HttpResponse.BodyHandlers.ofString());

        assertThat(forged.statusCode()).isEqualTo(403);
    }

    @Test
    void refuses_another_host_name() throws Exception {
        HttpResponse<String> rebound = client.send(HttpRequest.newBuilder(uri("/api/subjects"))
                .header("Host", "evil.example:" + server.port())
                .build(), HttpResponse.BodyHandlers.ofString());

        assertThat(rebound.statusCode()).isEqualTo(403);
    }

    @Test
    void the_settings_of_the_aside_never_show_a_key() throws Exception {
        assertThat(get("/api/assistant").body()).contains("\"configured\":true", "\"provider\":\"custom\"", "\"model\":\"fake\"",
                "\"strongModel\":null", "\"hasKey\":false", "\"dailyLimit\":100000", "\"usedToday\":",
                "\"presets\":[{\"id\":\"openrouter\",\"baseUrl\":\"https://openrouter.ai/api/v1\",\"needsKey\":true}",
                "{\"id\":\"custom\",\"baseUrl\":null,\"needsKey\":false}");
    }

    @Test
    void the_aside_answers_in_blocks_of_the_format_with_a_practice_question() throws Exception {
        HttpResponse<String> answer = post("/api/subjects/reseaux/sessions/s11/assistant",
                "{\"screen\":7,\"question\":\"pourquoi ?\",\"stepByStep\":false,\"history\":[{\"role\":\"learner\",\"text\":\"avant\"},"
                        + "{\"role\":\"assistant\",\"text\":\"une réponse\"}]}");

        assertThat(answer.statusCode()).isEqualTo(200);
        assertThat(answer.body()).contains(
                "\"blocks\":[{\"type\":\"prose\",\"markdown\":\"Le circuit virtuel **établit** un chemin d'abord.\",\"minutes\":0.035}]",
                "\"rawText\":\"Le circuit virtuel", "::::mcq{#practice}",
                "\"practice\":{\"statement\":\"Qui garde un état par communication ?\",\"choices\":[\"Le datagramme\",\"Le circuit virtuel\"],"
                        + "\"correct\":[1],\"explanation\":\"Le circuit virtuel, une entrée par circuit.\"}",
                "\"usage\":{\"input\":100,\"output\":10,\"usedToday\":", "\"dailyLimit\":100000}", "\"limitReached\":false");
        assertThat(sentToProvider.get()).contains("\"model\":\"fake\"", "une réponse", "pourquoi ?", "NOT ANSWERED YET")
                .doesNotContain("chaque routeur traversé garde");
    }

    @Test
    void the_aside_reads_the_learner_answers_in_both_ways_of_asking() throws Exception {
        String request = "{\"screen\":7,\"question\":\"pourquoi faux ?\",\"history\":[],"
                + "\"answers\":[{\"question\":\"s11-a2\",\"answer\":\"Datagramme du brouillon\"}]}";

        assertThat(post("/api/subjects/reseaux/sessions/s11/assistant", request).statusCode()).isEqualTo(200);
        assertThat(sentToProvider.get()).contains("The learner's answer, not checked yet", "Datagramme du brouillon")
                .doesNotContain("chaque routeur traversé garde");

        assertThat(postStreamed("/api/subjects/reseaux/sessions/s11/assistant", request.replace("brouillon", "flux")).statusCode()).isEqualTo(200);
        assertThat(sentToProvider.get()).contains("Datagramme du flux");
    }

    @Test
    void the_aside_streamed_tells_its_phases_then_sends_the_same_answer() throws Exception {
        String request = "{\"screen\":7,\"question\":\"pourquoi en flux ?\",\"stepByStep\":false,\"history\":[]}";

        HttpResponse<String> streamed = postStreamed("/api/subjects/reseaux/sessions/s11/assistant", request);

        assertThat(streamed.statusCode()).isEqualTo(200);
        assertThat(streamed.headers().firstValue("Content-Type")).hasValueSatisfying(type -> assertThat(type).startsWith("text/event-stream"));
        List<String> names = eventNames(streamed.body());
        assertThat(names.stream().filter(name -> !name.equals("progress"))).containsExactly("phase", "phase", "phase", "answer");
        assertThat(names.getLast()).isEqualTo("answer");
        assertThat(streamed.body()).contains("data:{\"phase\":\"reading\"}", "data:{\"phase\":\"writing\"}", "data:{\"phase\":\"checking\"}");
        String whole = post("/api/subjects/reseaux/sessions/s11/assistant", request).body();
        assertThat(eventData(streamed.body(), "answer").replaceAll("\"usedToday\":\\d+", ""))
                .isEqualTo(whole.replaceAll("\"usedToday\":\\d+", ""));
    }

    @Test
    void the_aside_streamed_sends_an_error_event_when_the_provider_fails() throws Exception {
        HttpResponse<String> streamed = postStreamed("/api/subjects/reseaux/sessions/s11/assistant", "{\"screen\":1,\"question\":\"PROVIDER-FAIL\"}");

        assertThat(eventNames(streamed.body())).containsExactly("phase", "phase", "error");
        assertThat(eventData(streamed.body(), "error")).isEqualTo("{\"error\":\"provider\",\"message\":\"HTTP 500: overloaded\"}");
    }

    @Test
    void a_provider_that_fails_is_told_apart() throws Exception {
        HttpResponse<String> answer = post("/api/subjects/reseaux/sessions/s11/assistant", "{\"screen\":1,\"question\":\"PROVIDER-FAIL\"}");

        assertThat(answer.statusCode()).isEqualTo(502);
        assertThat(answer.body()).isEqualTo("{\"error\":\"provider\",\"message\":\"HTTP 500: overloaded\"}");
    }

    @Test
    void settings_changed_from_the_interface_apply_at_once_and_keep_the_key_out_of_the_answers() throws Exception {
        String custom = "{\"provider\":\"custom\",\"baseUrl\":\"" + providerUrl + "\",\"model\":\"fake\",\"strongModel\":null,\"dailyLimit\":100000,";
        try {
            HttpResponse<String> noKey = put("/api/assistant/settings",
                    "{\"provider\":\"openrouter\",\"baseUrl\":null,\"model\":\"m\",\"strongModel\":null,\"dailyLimit\":100000,\"apiKey\":\"\"}");
            assertThat(noKey.body()).contains("\"configured\":false", "\"provider\":\"openrouter\"", "\"hasKey\":false");
            HttpResponse<String> refused = post("/api/subjects/reseaux/sessions/s11/assistant", "{\"screen\":1,\"question\":\"?\"}");
            assertThat(refused.statusCode()).isEqualTo(409);
            assertThat(refused.body()).contains("\"error\":\"not_configured\"");
            HttpResponse<String> refusedStreamed = postStreamed("/api/subjects/reseaux/sessions/s11/assistant", "{\"screen\":1,\"question\":\"?\"}");
            assertThat(eventNames(refusedStreamed.body())).containsExactly("error");
            assertThat(eventData(refusedStreamed.body(), "error")).startsWith("{\"error\":\"not_configured\",\"message\":");

            HttpResponse<String> withKey = put("/api/assistant/settings", custom + "\"apiKey\":\"sk-test-key\"}");
            assertThat(withKey.body()).contains("\"configured\":true", "\"hasKey\":true").doesNotContain("sk-test-key");
            assertThat(Files.readString(data.resolve("config.yaml"))).doesNotContain("sk-test-key");
            assertThat(post("/api/subjects/reseaux/sessions/s11/assistant", "{\"screen\":1,\"question\":\"?\"}").statusCode()).isEqualTo(200);
            assertThat(keySent.get()).isEqualTo("Bearer sk-test-key");
        } finally {
            put("/api/assistant/settings", custom + "\"apiKey\":\"\"}");
        }
    }
}
