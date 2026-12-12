package io.github.lucasssoh.boussole.core.learn.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.ExampleContentRepository;
import io.github.lucasssoh.boussole.core.learn.InMemoryProgressRepository;
import io.github.lucasssoh.boussole.core.learn.LearningRuleException;
import io.github.lucasssoh.boussole.core.learn.SubmitAttempt;
import io.github.lucasssoh.boussole.core.learn.check.ChoicesResponse;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.reward.RewardedSubjects;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.LearnerProfile;
import io.github.lucasssoh.boussole.format.model.block.GraphBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/** The Aside on the example subject, with a model that answers what the test tells it. */
class AssistantTest {

    /** The steps of s11, as the player cuts them: 0 the goal, 4 the question s11-a1, 7 the MCQ s11-a2, 10 the end. */
    private static final int MAC_BITS_STEP = 4;
    private static final int MODELS_STEP = 7;

    private final ContentRepository content = new ExampleContentRepository();
    private final InMemoryProgressRepository progress = new InMemoryProgressRepository();
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-07T10:00:00Z"), ZoneOffset.UTC);
    private final FakeSettings settings = new FakeSettings();
    private final FakeModel model = new FakeModel();

    private AskAssistant assistant() {
        return new AskAssistant(content, progress, settings, model, clock);
    }

    private static AssistantQuestion question(int screen, String text) {
        return new AssistantQuestion("reseaux", "s11", Optional.empty(), screen, text, false, List.of(), Optional.empty());
    }

    @Test
    void the_steps_are_those_of_the_player() {
        var opened = new io.github.lucasssoh.boussole.core.learn.OpenSession(content, progress).open("reseaux", "s11", Optional.empty());

        List<SessionScreens.Kind> kinds = SessionScreens.of(opened.session().session(), opened.referenced()).stream()
                .map(SessionScreens.Screen::kind).toList();

        assertThat(kinds).containsExactly(SessionScreens.Kind.START, SessionScreens.Kind.QUESTION, SessionScreens.Kind.EXPLANATION,
                SessionScreens.Kind.EXAMPLE, SessionScreens.Kind.QUESTION, SessionScreens.Kind.EXPLANATION, SessionScreens.Kind.EXAMPLE,
                SessionScreens.Kind.QUESTION, SessionScreens.Kind.QUESTION, SessionScreens.Kind.QUESTION, SessionScreens.Kind.END);
    }

    @Test
    void the_model_reads_the_rules_the_format_the_session_and_the_step_on_screen() {
        model.answers("Une adresse MAC tient sur 6 octets.");

        AssistantAnswer answer = assistant().ask(question(MAC_BITS_STEP, "pourquoi 6 octets ?"));

        ModelRequest request = model.requests.getFirst();
        assertThat(request.model()).isEqualTo("fast");
        assertThat(request.maxOutputTokens()).isEqualTo(AssistantSettings.DEFAULT_MAX_OUTPUT_TOKENS);
        assertThat(request.system())
                .contains("Never digress", "extremely pedagogical", "Answer in French (`fr`)", "::::walkthrough[", "::::mcq{#practice}")
                .contains("Session: Rôle de la couche réseau", "Step 5: question s11-a1", "(on the learner's screen)",
                        "Step 8: question s11-a2", "Combien de bits fait une adresse MAC ?")
                .doesNotContain(":term[");
        assertThat(request.system().indexOf("Never digress")).isLessThan(request.system().indexOf("# The session"));
        assertThat(request.system().indexOf("# The session")).isLessThan(request.system().indexOf("# The step on the learner's screen"));
        assertThat(request.system().length()).isLessThan(48_000);
        assertThat(request.messages()).containsExactly(AssistantMessage.learner("pourquoi 6 octets ?"));
        assertThat(answer.blocks()).singleElement().isInstanceOf(ProseBlock.class);
        assertThat(answer.rawText()).isEqualTo("Une adresse MAC tient sur 6 octets.");
    }

    @Test
    void the_learner_profile_reaches_the_model_and_a_track_without_one_sends_nothing() {
        model.answers("Une adresse MAC tient sur 6 octets.");
        model.answers("Une adresse MAC tient sur 6 octets.");
        assistant().ask(question(MAC_BITS_STEP, "pourquoi 6 octets ?"));
        LearnerProfile profile = new LearnerProfile("M1 informatique.", LearnerProfile.Goal.TOP, 60,
                LearnerProfile.Explanations.DETAILED, LearnerProfile.Order.EXAMPLE_FIRST, true, LearnerProfile.Closing.BOTH,
                LearnerProfile.Videos.SOME, "Une preuve en chaîne alignée, une relation par ligne.", null);
        ContentRepository profiled = () -> content.courses().stream()
                .map(course -> new Course(course.root(), course.subject(), course.syllabus(), course.lexicon(), Optional.of(profile),
                        course.sources(), course.sessions()))
                .toList();

        new AskAssistant(profiled, progress, settings, model, clock).ask(question(MAC_BITS_STEP, "pourquoi 6 octets ?"));

        assertThat(model.requests.getFirst().system()).doesNotContain("# The learner");
        String system = model.requests.get(1).system();
        assertThat(system).contains("# The learner", "M1 informatique.", "Explanations: detailed",
                "Une preuve en chaîne alignée, une relation par ligne.");
        assertThat(system.indexOf("# The learner")).isLessThan(system.indexOf("# The session"));
    }

    @Test
    void a_question_not_answered_yet_reaches_the_model_without_its_solution() {
        model.answers("Un coup de pouce.");

        assistant().ask(question(MODELS_STEP, "c'est lequel ?"));

        assertThat(model.requests.getFirst().system())
                .contains("Question s11-a2 (MCQ, one right choice): NOT ANSWERED YET", "- Datagramme", "- Circuit virtuel")
                .contains("[NOT ANSWERED YET]")
                .doesNotContain("- [x] Circuit virtuel", "Non : en datagramme", "chaque routeur traversé garde", "L'adressage hiérarchique (agrégeable)",
                        "Lequel des deux doit");
    }

    @Test
    void a_question_answered_in_the_session_comes_with_its_solution_and_the_learner_outcome() {
        new SubmitAttempt(content, progress, RewardedSubjects.all(), clock)
                .submit(new ExerciseKey("reseaux", "s11-a2"), new ChoicesResponse(Set.of(0)), Optional.of("s11"), Optional.empty());
        model.answers("Parce que le datagramme ne garde rien.");

        assistant().ask(question(MODELS_STEP, "pourquoi pas datagramme ?"));

        assertThat(model.requests.getFirst().system())
                .contains("answered, at the first try wrong (0 of 3 stars)", "- [x] Circuit virtuel", "Non : en datagramme",
                        "chaque routeur traversé garde", "Lequel des deux doit", "[answered: wrong, 0 of 3 stars]")
                .doesNotContain("L'adressage hiérarchique (agrégeable)");
    }

    @Test
    void the_learner_answer_reaches_the_context_under_its_question_and_a_draft_stays_without_solution() {
        model.answers("Un coup de pouce.");

        assistant().ask(new AssistantQuestion("reseaux", "s11", Optional.empty(), MODELS_STEP, "pourquoi c'est faux ?", false, List.of(),
                Optional.empty(), List.of(new LearnerAnswer("s11-a2", "Datagramme"), new LearnerAnswer("s11-a1", "32 bits"))));

        assertThat(model.requests.getFirst().system())
                .contains("start from it: name in one sentence the confusion it shows")
                .contains("NOT ANSWERED YET", "The learner's answer, not checked yet (a draft: never say whether it is right): « Datagramme ».")
                .contains("[NOT ANSWERED YET] The learner's answer, not checked yet (a draft: never say whether it is right): « 32 bits ».")
                .doesNotContain("- [x] Circuit virtuel", "Non : en datagramme", "chaque routeur traversé garde");
    }

    @Test
    void the_learner_answer_to_a_question_answered_comes_with_its_solution() {
        new SubmitAttempt(content, progress, RewardedSubjects.all(), clock)
                .submit(new ExerciseKey("reseaux", "s11-a2"), new ChoicesResponse(Set.of(0)), Optional.of("s11"), Optional.empty());
        model.answers("Parce que le datagramme ne garde rien.");

        assistant().ask(new AssistantQuestion("reseaux", "s11", Optional.empty(), MODELS_STEP, "pourquoi c'est faux ?", false, List.of(),
                Optional.empty(), List.of(new LearnerAnswer("s11-a2", "Datagramme\nparce que"), new LearnerAnswer("", "rien"))));

        assertThat(model.requests.getFirst().system())
                .contains("The learner's answer: « Datagramme / parce que ».", "- [x] Circuit virtuel")
                .doesNotContain("« rien »");
    }

    @Test
    void an_answer_that_breaks_the_format_goes_back_once_with_the_problems() {
        model.answers("## Le circuit\nDu texte.", "**Le circuit**\n\nDu texte.");

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "explique"));

        assertThat(model.requests).hasSize(2);
        List<AssistantMessage> retry = model.requests.get(1).messages();
        assertThat(retry).hasSize(3);
        assertThat(retry.get(1)).isEqualTo(AssistantMessage.assistant("## Le circuit\nDu texte."));
        assertThat(retry.get(2).text()).contains("no heading in an answer, write the line in **bold** instead");
        assertThat(answer.blocks()).singleElement().isInstanceOf(ProseBlock.class);
        assertThat(answer.rawText()).isEqualTo("**Le circuit**\n\nDu texte.");
        assertThat(answer.usage()).isEqualTo(new AssistantUsage(200, 20, 220, 100_000));
        assertThat(progress.assistantTokens(LocalDate.of(2026, 12, 7))).isEqualTo(220);
    }

    @Test
    void maths_inside_backticks_goes_back_to_be_written_between_dollars() {
        model.answers("Ruban : `$\\hat 0$ 1 B`.", "Ruban : $\\hat{0}\\,1\\,B$.");

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "déroule"));

        assertThat(model.requests).hasSize(2);
        assertThat(model.requests.get(1).messages().get(2).text()).contains("maths inside backticks", "between dollars");
        assertThat(answer.rawText()).isEqualTo("Ruban : $\\hat{0}\\,1\\,B$.");
    }

    @Test
    void a_blank_written_as_in_the_course_file_goes_back_to_be_named() {
        model.answers("Dans la case [[4]], écris la valeur.", "Dans le trou 4, écris la valeur.");

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "et là ?"));

        assertThat(model.requests).hasSize(2);
        assertThat(model.requests.get(1).messages().get(2).text()).contains("[[4]]", "le trou 4");
        assertThat(answer.rawText()).isEqualTo("Dans le trou 4, écris la valeur.");
    }

    @Test
    void code_in_backticks_without_maths_stays() {
        model.answers("Écris `printf(\"%d\\n\", x)` puis `ls -l`.");

        assistant().ask(question(MODELS_STEP, "comment ?"));

        assertThat(model.requests).hasSize(1);
    }

    @Test
    void the_phases_are_told_as_they_happen_and_the_tokens_as_the_model_writes() {
        model.answers("Une adresse MAC tient sur 6 octets.");
        RecordedProgress told = new RecordedProgress();

        assistant().ask(question(MAC_BITS_STEP, "combien ?"), told);

        assertThat(told.events).containsExactly("READING", "WRITING", "10", "CHECKING");
    }

    @Test
    void the_correction_is_told_as_fixing_with_the_tokens_of_both_answers() {
        model.answers("## Le circuit\nDu texte.", "**Le circuit**\n\nDu texte.");
        RecordedProgress told = new RecordedProgress();

        assistant().ask(question(MODELS_STEP, "explique"), told);

        assertThat(told.events).containsExactly("READING", "WRITING", "10", "CHECKING", "FIXING", "20");
    }

    @Test
    void once_the_daily_limit_is_reached_no_phase_is_told() {
        progress.addAssistantTokens(LocalDate.of(2026, 12, 7), 100_000);
        RecordedProgress told = new RecordedProgress();

        assertThat(assistant().ask(question(MODELS_STEP, "encore ?"), told).limitReached()).isTrue();
        assertThat(told.events).isEmpty();
    }

    @Test
    void an_answer_still_broken_is_shown_as_its_text() {
        model.answers(":::example[Non]\nx\n:::", ":::note\nToujours non\n:::");

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "explique"));

        assertThat(model.requests).hasSize(2);
        assertThat(model.requests.get(1).messages().getLast().text()).contains("`example`");
        assertThat(answer.blocks()).singleElement().isEqualTo(answer.blocks().getFirst());
        assertThat(((ProseBlock) answer.blocks().getFirst()).markdown()).isEqualTo(":::note\nToujours non\n:::");
        assertThat(answer.practice()).isEmpty();
    }

    @Test
    void a_walkthrough_and_a_practice_question_are_read() {
        String text = """
                Le circuit garde un état par communication.

                ::::walkthrough[Un paquet sur un circuit]
                :::stage[On établit le circuit]
                Chaque routeur note une entrée.
                :::

                :::stage[On envoie]
                Le paquet porte un identifiant court $c$.
                :::
                ::::

                ::::mcq{#practice}
                Qui garde un état ?

                - [ ] Le datagramme
                  > Non, il ne garde rien.
                - [x] Le circuit virtuel

                :::solution
                Le circuit virtuel, une entrée par circuit.
                :::
                ::::
                """;
        model.answers(text);

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "montre"));

        assertThat(model.requests).hasSize(1);
        assertThat(answer.blocks()).hasSize(2);
        assertThat(answer.blocks().get(1)).isInstanceOf(WalkthroughBlock.class);
        assertThat(answer.practice()).contains(new PracticeQuestion("Qui garde un état ?", List.of("Le datagramme", "Le circuit virtuel"),
                List.of(1), "Le circuit virtuel, une entrée par circuit."));
        assertThat(answer.rawText()).contains("::::mcq{#practice}");
        assertThat(progress.attemptHistory()).isEmpty();
    }

    @Test
    void a_figure_is_read_a_table_with_marked_cells_and_a_graph_in_the_text_or_in_a_stage() {
        String text = """
                | $K[i][c]$ | $c=3$ | $c=4$ |
                |---|---|---|
                | $i=1$ | :mark[4]{as=focus} | 4 |

                :::graph[Les deux choix]{layout=layers}
                P "K[i][c]" !
                A "K[i-1][c]"
                P -> A : sans i
                :::

                ::::walkthrough[Remplir]
                :::stage[Sans l'objet]
                :::graph[Avant]
                A -> B
                :::
                :::

                :::stage[Avec l'objet]
                On prend :mark[9]{as=pivot}.
                :::
                ::::

                Chaque case ne regarde que la ligne d'au-dessus.
                """;
        model.answers(text);

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "une image ?"));

        assertThat(model.requests).hasSize(1);
        assertThat(answer.blocks()).hasSize(4);
        assertThat(answer.blocks().get(1)).isInstanceOf(GraphBlock.class);
        assertThat(answer.blocks().get(2)).isInstanceOf(WalkthroughBlock.class);
        assertThat(model.requests.getFirst().system()).contains(":::graph[", ":mark[", "an intuition, an image");
    }

    @Test
    void a_plane_of_the_step_reaches_the_model_in_the_syntax_of_the_format() {
        String plane = """
                :::plane[Les états]{x=0..7 y=-1..10.5 xlabel="capacité"}
                A "(3, 4)" @ 3,4
                B @ 4,5 !
                A -> B : prendre
                rect 0,0 7,9 "sac"
                polygon 0,0 3,4 0,4 !
                line y = 1.4x "pente"
                :::""";

        List<io.github.lucasssoh.boussole.format.model.block.Block> blocks = ReplyParser.parse(plane).blocks();

        assertThat(new BlockTranscript(Map.of(), Map.of(), Map.of(), Map.of()).write(blocks)).isEqualTo(plane);
    }

    @Test
    void the_figures_the_prompt_shows_are_read_as_written() {
        String format = AssistantPrompt.FORMAT;
        String table = format.substring(format.indexOf("| $K[i][c]$"), format.indexOf("- A graph"));
        String graph = format.substring(format.indexOf(":::graph["), format.indexOf(":::\n", format.indexOf(":::graph[") + 1) + 4);
        String plane = format.substring(format.indexOf(":::plane["), format.indexOf(":::\n", format.indexOf(":::plane[") + 1) + 4);

        ReplyParser.ParsedReply parsed = ReplyParser.parse(table + "\n" + graph + "\n" + plane);
        assertThat(parsed.problems()).isEmpty();
        assertThat(parsed.blocks()).hasSize(3);
    }

    @Test
    void a_step_by_step_asks_the_strong_model() {
        model.answers("Du texte.");

        assistant().ask(new AssistantQuestion("reseaux", "s11", Optional.empty(), MODELS_STEP, "pas à pas ?", true, List.of(),
                Optional.empty()));

        assertThat(model.requests.getFirst().model()).isEqualTo("strong");
        assertThat(model.requests.getFirst().messages().getLast().text()).contains("answer with one walkthrough");
    }

    @Test
    void the_model_sees_the_last_eight_exchanges_only() {
        List<AssistantMessage> history = new ArrayList<>();
        IntStream.range(0, 10).forEach(index -> {
            history.add(AssistantMessage.learner("question " + index));
            history.add(AssistantMessage.assistant("answer " + index));
        });
        model.answers("Du texte.");

        assistant().ask(new AssistantQuestion("reseaux", "s11", Optional.empty(), 2, "encore ?", false, history, Optional.empty()));

        List<AssistantMessage> messages = model.requests.getFirst().messages();
        assertThat(messages).hasSize(17);
        assertThat(messages.getFirst()).isEqualTo(AssistantMessage.learner("question 2"));
        assertThat(messages.getLast()).isEqualTo(AssistantMessage.learner("encore ?"));
    }

    @Test
    void a_wrong_practice_answer_asks_for_the_confusion_and_a_new_question() {
        PracticeAttempt attempt = new PracticeAttempt("Qui garde un état ?", List.of("Le datagramme", "Le circuit virtuel"), List.of(1),
                List.of(0), false);
        model.answers("Tu sembles avoir confondu les deux modèles.", """
                Tu sembles avoir confondu le datagramme avec le circuit virtuel.

                ::::mcq{#practice}
                Que garde un routeur en datagramme ?

                - [x] Rien sur la communication
                - [ ] Une entrée par circuit
                  > Non, c'est le circuit virtuel.

                :::solution
                Rien : chaque paquet porte l'adresse complète.
                :::
                ::::
                """);

        AssistantAnswer answer = assistant().ask(new AssistantQuestion("reseaux", "s11", Optional.empty(), MODELS_STEP, "", false,
                List.of(), Optional.of(attempt)));

        String asked = model.requests.getFirst().messages().getLast().text();
        assertThat(asked).contains("it is wrong", "Picked: 1. Le datagramme", "Right: 2. Le circuit virtuel",
                "Find the confusion", "« Tu sembles avoir confondu … avec … »", "NEW practice question");
        assertThat(model.requests).hasSize(2);
        assertThat(model.requests.get(1).messages().getLast().text()).contains("must end with a new practice question");
        assertThat(answer.practice()).map(PracticeQuestion::statement).contains("Que garde un routeur en datagramme ?");
    }

    @Test
    void a_right_practice_answer_with_a_check_asks_for_one_verification_question() {
        PracticeAttempt attempt = new PracticeAttempt("Qui garde un état ?", List.of("Le datagramme", "Le circuit virtuel"), List.of(1),
                List.of(1), true);
        model.answers("Allons plus loin.\n\n::::mcq{#practice}\nQuestion ?\n\n- [x] Oui\n- [ ] Non\n  > Non.\n\n:::solution\nOui.\n:::\n::::");

        assistant().ask(new AssistantQuestion("reseaux", "s11", Optional.empty(), MODELS_STEP, "", false, List.of(), Optional.of(attempt)));

        assertThat(model.requests.getFirst().messages().getLast().text())
                .contains("got your practice question right", "ONE verification question", "another angle")
                .doesNotContain("Find the confusion");
    }

    @Test
    void once_the_daily_limit_is_reached_the_model_is_not_asked() {
        progress.addAssistantTokens(LocalDate.of(2026, 12, 7), 100_000);

        AssistantAnswer answer = assistant().ask(question(MODELS_STEP, "encore ?"));

        assertThat(answer.limitReached()).isTrue();
        assertThat(answer.blocks()).isEmpty();
        assertThat(answer.usage()).isEqualTo(new AssistantUsage(0, 0, 100_000, 100_000));
        assertThat(model.requests).isEmpty();
    }

    @Test
    void without_a_model_or_a_needed_key_the_aside_is_not_configured() {
        settings.current = new AssistantSettings("openrouter", Optional.of("https://openrouter.ai/api/v1"), Optional.of("fast"),
                Optional.empty(), 100_000, 1200, false, true);

        assertThatThrownBy(() -> assistant().ask(question(MODELS_STEP, "?"))).isInstanceOf(AssistantNotConfiguredException.class);
        assertThat(new ReadAssistant(progress, settings, clock).read().settings().configured()).isFalse();
    }

    @Test
    void an_empty_question_is_refused_unless_it_carries_a_practice_answer() {
        assertThatThrownBy(() -> assistant().ask(question(MODELS_STEP, " "))).isInstanceOf(LearningRuleException.class);
        assertThat(model.requests).isEmpty();
    }

    @Test
    void settings_are_kept_for_a_provider_of_the_list_only() {
        ChangeAssistantSettings change = new ChangeAssistantSettings(progress, settings, clock);

        assertThatThrownBy(() -> change.change(new AssistantSettingsChange("nowhere", Optional.empty(), Optional.of("m"), Optional.empty(),
                1000, Optional.empty()))).isInstanceOf(LearningRuleException.class);
        assertThatThrownBy(() -> change.change(new AssistantSettingsChange("custom", Optional.empty(), Optional.of("m"), Optional.empty(),
                1000, Optional.empty()))).isInstanceOf(LearningRuleException.class);

        AssistantStatus status = change.change(new AssistantSettingsChange("custom", Optional.of("http://localhost:8080/v1"),
                Optional.of("m"), Optional.empty(), 5000, Optional.empty()));

        assertThat(settings.saved).isNotNull();
        assertThat(status.presets()).extracting(AssistantPreset::id).containsExactly("openrouter", "custom");
    }

    /** Answers the texts it is given, in order, each counting 100 tokens read and 10 written. */
    private static final class FakeModel implements LanguageModel {

        private final Deque<String> answers = new ArrayDeque<>();
        private final List<ModelRequest> requests = new ArrayList<>();

        void answers(String... texts) {
            answers.addAll(List.of(texts));
        }

        @Override
        public ModelReply reply(ModelRequest request) {
            requests.add(request);
            return new ModelReply(answers.removeFirst(), 100, 10);
        }
    }

    /** The phases and token counts told, in order: a phase by its name, a count by its number. */
    private static final class RecordedProgress implements AssistantProgress {

        private final List<String> events = new ArrayList<>();

        @Override
        public void phase(Phase phase) {
            events.add(phase.name());
        }

        @Override
        public void written(long tokens) {
            events.add(String.valueOf(tokens));
        }
    }

    private static final class FakeSettings implements AssistantSettingsRepository {

        private AssistantSettings current = new AssistantSettings("custom", Optional.of("http://localhost:11434/v1"), Optional.of("fast"),
                Optional.of("strong"), AssistantSettings.DEFAULT_DAILY_LIMIT, AssistantSettings.DEFAULT_MAX_OUTPUT_TOKENS, false, false);
        private AssistantSettingsChange saved;

        @Override
        public AssistantSettings read() {
            return current;
        }

        @Override
        public void save(AssistantSettingsChange change) {
            saved = change;
        }

        @Override
        public List<AssistantPreset> presets() {
            return List.of(new AssistantPreset("openrouter", Optional.of("https://openrouter.ai/api/v1"), true),
                    new AssistantPreset("custom", Optional.empty(), false));
        }
    }
}
