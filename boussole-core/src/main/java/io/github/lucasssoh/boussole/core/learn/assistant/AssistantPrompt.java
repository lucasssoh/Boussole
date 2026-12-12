package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.core.learn.CourseQuestions;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.LearnerProfile;
import io.github.lucasssoh.boussole.format.model.CourseSession;
import io.github.lucasssoh.boussole.format.model.SessionKind;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;

/**
 * What the model of the Aside reads. The instructions come first and never change (how to behave,
 * what it may write), then the session, then the step on screen, which changes most often: a
 * provider that caches the start of a prompt reads the rest of a conversation from its cache.
 * Then the last exchanges of the conversation, and the question.
 */
final class AssistantPrompt {

    /** The exchanges of the conversation the model sees again, a question and its answer each. */
    static final int HISTORY_EXCHANGES = 8;
    /** The text of a step, beyond which it is cut: a step is never that long, a context must stay tight. */
    static final int STEP_CHARACTERS = 40_000;
    /** The learner's answers read, at most: a session never has that many questions. */
    static final int MAX_ANSWERS = 100;
    /** The text of an answer in the outline of the session, beyond which it is cut; on the step on screen, it is whole. */
    static final int OUTLINE_ANSWER_CHARACTERS = 200;

    static final String CONDUCT = """
            You are the Aside of Boussole: a tutor beside a learner who is in the middle of a study session. \
            The learner asks a quick question about the step on their screen; the session and that step are below.

            Rules, every time:
            1. Never digress, and never make the session digress. A question off the subject of the session gets one sentence \
            that brings the learner back to the step, and nothing else.
            2. Be extremely pedagogical. Give first what the learner asks, in its most intuitive form: a mental image, a concrete \
            example, or a small step by step. Then the formalism, only if it helps.
            3. Keep the vocabulary and the notation of the course: its words, its symbols.
            4. Answer short: the learner is mid-session. A few sentences, or one short walkthrough. No introduction, no summary \
            at the end, no offer of more help.
            5. No spoiler. A question of the session marked NOT ANSWERED YET comes without its solution, and you give it only \
            a nudge: a question back, the part of the course to look at again, a similar case. Never its answer, never which \
            choice to pick, never the value of a blank (not even one you work out yourself), never a computation that ends on it. A question marked answered comes with its solution: explain it freely.
            6. Never invent what the course says. When the course does not settle a point, say so in one sentence.
            7. Under a question, "The learner's answer" is what the learner actually wrote or picked. When they ask about a wrong \
            answer, start from it: name in one sentence the confusion it shows, then explain that point only. A draft, not checked \
            yet, stays a draft: never say whether it is right, never turn it into the solution; give it a nudge only, as in rule 5.
            """;

    static final String FORMAT = """
            How you write: in Boussole's course format, and only this part of it.
            - Paragraphs of Markdown: **bold**, *italics*, lists, tables, `inline code`.
            - Maths between dollars: $x^2$ in a sentence; $$ alone on the line before and on the line after a formula set apart.
            - Code in a fenced block with its language: ```python, then the code, then ```.
            - In the step, `[[1]]`, `[[2]]`… mark the blanks of a fill-in exercise: the learner sees an empty field there, \
            never `[[1]]`. Never write `[[n]]`: say « le trou 1 », « le trou 2 » in French, « blank 1 », « blank 2 » in \
            English, or quote the words just before the blank.
            - A display formula `$$…$$` stands on its own line: the text that follows starts on the next line.
            - Never maths inside backticks: `$\\hat 0$` shows the dollars and the backslash as typed. Backticks are for \
            code only; a symbol, a state, a formula, a tape or a word of a language is maths: $\\triangleright\\,\\hat{0}\\,1\\,B$. \
            Wrong: `K[i][c] = max(K[i-1][c], v_i)`. Right: $K[i][c] = \\max(K[i-1][c], v_i)$. Never \\( \\) nor \\[ \\]: only dollars. \
            Cells side by side (a tape, a register, a table of values) go in a Markdown table, maths in its cells.
            - A walkthrough, for anything that goes from one state to another (a computation, a proof, an algorithm run, \
            a packet going through the layers), one stage per state:

            ::::walkthrough[What it shows]
            :::stage[The first move]
            The state it leads to, and one or two sentences on the move.
            :::

            :::stage[The next move]
            The next state, and the sentences on that move.
            :::
            ::::

              At least two stages, each titled by its move, without a number. Four colons around the walkthrough, three around \
            each stage.
            - `:mark[text]{as=pivot}` colours a piece of text, most often a cell of a table: `as` is pivot (what matters), \
            out (struck out), in (new) or focus (where to look).

            | $K[i][c]$ | $c=3$ | $c=4$ |
            |---|---|---|
            | $i=1$ | :mark[4]{as=focus} | 4 |
            | $i=2$ | 4 | :mark[9]{as=pivot} |

            - A graph, drawn by Boussole: one node or edge per line, labels in plain text (Unicode for maths: w₁, ≤), \
            `!` at the end of a line makes it stand out, `layout=` is circle, row or layers.

            :::graph[What it shows]{layout=layers}
            P "K[i][c]" !
            A "K[i-1][c]"
            B "K[i-1][c-wᵢ]"
            P -> A : without i
            P -> B : with i, +vᵢ !
            :::

            - A plane with its axes, drawn by Boussole: a point `A "label" @ x,y`, `A -> B` or `A -- B` between two points, \
            `rect` with two opposite corners, `polygon` with its corners, `line y = 1.4x + 2`; labels in plain text.

            :::plane[What it shows]{x=0..6 y=0..8}
            A "(2, 3)" @ 2,3
            B "(5, 7)" @ 5,7 !
            A -> B : take it
            rect 0,0 4,5 "fits"
            line y = 1.4x
            :::

            - When the learner asks for an intuition, an image, a picture, or why a notion is written the way it is: answer \
            with a figure first (a table with marked cells, a graph, a plane or a walkthrough), then two or three sentences on what it shows.
            - Nothing else: no heading (no `#` or `##`: write the line in **bold**), no other directive (no `:::example`, \
            `:::note`, `::video`), no `:term`, `:pdf` or `:link`.

            A practice question, when it helps the learner check they understood: at most one, at the very end of the answer, \
            as an MCQ. It earns nothing and is kept nowhere. Never one of the session's own questions.

            ::::mcq{#practice}
            The question, short, with $maths$ when needed.

            - [ ] A wrong choice
              > Why it is wrong, in one sentence.
            - [x] The right choice
            - [ ] Another wrong choice
              > Why it is wrong.

            :::solution
            Why the right choice is right, in two sentences at most.
            :::
            ::::

            Three or four choices, the right ones ticked `[x]`; `{#practice multiple=true}` when several are right.
            The choices must not give the answer away:
            - All choices have the same form and about the same length: a bare value next to bare values, a sentence next to \
            sentences. Never a justification, a computation or a "because" inside a choice, the right one least of all: \
            the reason goes in the `>` line under a wrong choice and in the solution.
            - Each choice is a different answer: never the same value twice, written two ways.
            - Each wrong choice is the result of a real mistake on this point (rounding up instead of down, the wrong \
            index, a term forgotten), so that it tempts a learner who has not understood.
            """;

    private AssistantPrompt() {
    }

    /** The instructions and the context: the conduct, the format, the session, the step on screen. */
    static String system(Course course, CourseSession session, List<SessionScreens.Screen> screens, int screen,
            Map<String, FirstAnswer> answered, Map<String, ExerciseProgress> progress, Map<String, LearnerAnswer> answers) {
        String lang = course.subject().lang();
        boolean exam = session.entry().kind() == SessionKind.EXAM;
        StringBuilder text = new StringBuilder(CONDUCT);
        text.append("8. Answer in ").append(language(lang)).append(" (`").append(lang).append("`), the language of the session, ")
                .append("whatever the language of the question.\n");
        if (exam) {
            text.append("9. This session is a mock exam, not finished: give no nudge at all on its questions, only explain the ")
                    .append("course around them.\n");
        }
        text.append("\n").append(FORMAT);
        course.learner().ifPresent(profile -> text.append(learner(profile)));
        text.append("\n# The session\n\n");
        text.append("Track: ").append(course.subject().name()).append(". Session: ").append(session.entry().title())
                .append(" (").append(session.entry().kind().name().toLowerCase(Locale.ROOT)).append(").\n");
        text.append("Goal: ").append(session.entry().goal()).append("\n");
        session.session().header().objectives().forEach(objective -> text.append("- ").append(objective).append("\n"));
        text.append("\nIts steps, shown one at a time:\n");
        for (int index = 0; index < screens.size(); index++) {
            text.append("- Step ").append(index + 1).append(": ").append(outline(screens.get(index), answered, index == screen ? Map.of() : answers));
            text.append(index == screen ? " (on the learner's screen)\n" : "\n");
        }
        SessionScreens.Screen shown = screens.get(screen);
        text.append("\n# The step on the learner's screen: step ").append(screen + 1).append(" of ").append(screens.size()).append("\n\n");
        text.append(switch (shown.kind()) {
            case START -> "The opening of the session: its goal and objectives, above.";
            case END -> "The end of the session: the learner has gone through its steps.";
            default -> cut(new BlockTranscript(referenced(shown), answered, progress, answers).write(shown.blocks()));
        });
        return text.append("\n").toString();
    }

    /** The last exchanges of the conversation, then the learner's message. */
    static List<AssistantMessage> messages(AssistantQuestion question, String lang) {
        List<AssistantMessage> history = question.history();
        List<AssistantMessage> messages = new ArrayList<>(history.subList(Math.max(0, history.size() - 2 * HISTORY_EXCHANGES), history.size()));
        while (!messages.isEmpty() && messages.getFirst().role() != AssistantMessage.Role.LEARNER) {
            messages.removeFirst();
        }
        messages.add(AssistantMessage.learner(learnerMessage(question, lang)));
        return List.copyOf(messages);
    }

    /** Whether the answer must hold a practice question: after any answer to one. */
    static boolean needsPractice(AssistantQuestion question) {
        return question.practiceAttempt().isPresent();
    }

    /** What the learner's own {@code learner.yaml} says of how they learn: their wishes come with every answer. */
    private static String learner(LearnerProfile profile) {
        StringBuilder text = new StringBuilder("\n# The learner\n\n")
                .append("How this learner learns best, from their profile: follow it in every answer, within the format above.\n");
        if (profile.background() != null && !profile.background().isBlank()) {
            text.append("- What they have studied: ").append(profile.background().strip()).append("\n");
        }
        text.append("- Explanations: ").append(profile.explanations() == LearnerProfile.Explanations.DETAILED ? "detailed" : "concise").append("\n");
        if (profile.notes() != null && !profile.notes().isBlank()) {
            text.append("- In their words: ").append(profile.notes().strip()).append("\n");
        }
        return text.toString();
    }

    static String repair(List<String> problems) {
        return "Your answer cannot be shown, it breaks the format:\n- " + String.join("\n- ", problems)
                + "\nWrite the whole answer again, corrected, in the same format, and nothing else.";
    }

    private static String learnerMessage(AssistantQuestion question, String lang) {
        StringBuilder text = new StringBuilder();
        question.practiceAttempt().ifPresent(attempt -> text.append(attempt.right() ? verification(attempt) : diagnosis(attempt, lang)));
        if (!question.question().isBlank()) {
            text.append(text.isEmpty() ? "" : "\n\nThe learner adds: ").append(question.question().strip());
        }
        if (question.stepByStep()) {
            text.append("\n\n(The learner asks for a step by step: answer with one walkthrough.)");
        }
        return text.toString();
    }

    private static String diagnosis(PracticeAttempt attempt, String lang) {
        String examples = lang.startsWith("fr")
                ? "« Tu sembles avoir confondu … avec … » or « Tu n'as pas encore saisi … »"
                : "« You seem to have mixed up … with … » or « You have not yet grasped … »";
        return "The learner answered your practice question, and it is wrong.\n" + attemptText(attempt)
                + "\nFind the confusion from the choice picked against the right one. Start your answer with one sentence that names it, "
                + "such as " + examples + ", in the language of the session. Then explain again that point only, intuitively and short. "
                + "Then end with a NEW practice question on the same point: a different question, not the same choices in another "
                + "order. The practice question is required.";
    }

    private static String verification(PracticeAttempt attempt) {
        return "The learner got your practice question right, and asks for a check.\n" + attemptText(attempt)
                + "\nAsk ONE verification question on the same notion, from another angle: harder, or applied to a case. "
                + "One line to lead in, no explanation again. The practice question is required.";
    }

    private static String attemptText(PracticeAttempt attempt) {
        StringBuilder text = new StringBuilder("Question: ").append(attempt.statement()).append("\nChoices:");
        IntStream.range(0, attempt.choices().size())
                .forEach(index -> text.append("\n").append(index + 1).append(". ").append(attempt.choices().get(index)));
        text.append("\nPicked: ").append(choices(attempt, attempt.picked()));
        text.append("\nRight: ").append(choices(attempt, attempt.correct()));
        return text.toString();
    }

    private static String choices(PracticeAttempt attempt, List<Integer> indexes) {
        return indexes.isEmpty() ? "nothing" : String.join("; ", indexes.stream()
                .filter(index -> index >= 0 && index < attempt.choices().size())
                .map(index -> (index + 1) + ". " + attempt.choices().get(index))
                .toList());
    }

    private static Map<String, Block> referenced(SessionScreens.Screen screen) {
        return screen.question().flatMap(question -> CourseQuestions.id(question).map(id -> Map.of(id, question))).orElse(Map.of());
    }

    /** The learner's answers, by question; the first one given for a question counts. */
    static Map<String, LearnerAnswer> answers(List<LearnerAnswer> answers) {
        Map<String, LearnerAnswer> byQuestion = new LinkedHashMap<>();
        answers.stream().filter(answer -> !answer.question().isEmpty() && !answer.answer().isEmpty()).limit(MAX_ANSWERS)
                .forEach(answer -> byQuestion.putIfAbsent(answer.question(), answer));
        return byQuestion;
    }

    private static String outline(SessionScreens.Screen screen, Map<String, FirstAnswer> answered, Map<String, LearnerAnswer> answers) {
        return switch (screen.kind()) {
            case START -> "the goal of the session";
            case END -> "the end of the session";
            case EXPLANATION -> "explanation, " + screen.part() + firstLine(screen.blocks()).map(line -> ": " + line).orElse("");
            case EXAMPLE -> "worked example, " + screen.part() + screen.blocks().stream()
                    .filter(ExampleBlock.class::isInstance).map(block -> ": « " + ((ExampleBlock) block).label() + " »").findFirst().orElse("");
            case QUESTION -> {
                Block question = screen.question().orElseThrow();
                String id = CourseQuestions.id(question).orElseThrow();
                yield "question " + id + ", " + screen.part() + firstLine(statement(question)).map(line -> ": " + line).orElse("")
                        + Optional.ofNullable(answered.get(id))
                                .map(first -> " [answered: " + BlockTranscript.verdict(first.verdict()) + ", " + first.stars() + " of 3 stars]")
                                .orElse(" [NOT ANSWERED YET]")
                        + Optional.ofNullable(answers.get(id)).map(answer -> " " + BlockTranscript.learnerAnswer(answer, answered.containsKey(id),
                                OUTLINE_ANSWER_CHARACTERS)).orElse("");
            }
        };
    }

    private static List<Block> statement(Block question) {
        return switch (question) {
            case McqBlock mcq -> mcq.statement();
            case ExerciseBlock exercise -> exercise.statement();
            default -> List.of();
        };
    }

    private static Optional<String> firstLine(List<Block> blocks) {
        return blocks.stream()
                .filter(ProseBlock.class::isInstance)
                .map(block -> BlockTranscript.plain(((ProseBlock) block).markdown()).strip())
                .flatMap(String::lines)
                .map(String::strip)
                .filter(line -> !line.isEmpty() && !line.startsWith("```") && !line.startsWith("$$") && !line.startsWith("|"))
                .findFirst()
                .map(line -> line.length() > 100 ? line.substring(0, 100) + "…" : line);
    }

    private static String cut(String text) {
        return text.length() > STEP_CHARACTERS ? text.substring(0, STEP_CHARACTERS) + "\n(… the rest of the step is cut)" : text;
    }

    private static String language(String lang) {
        String name = Locale.forLanguageTag(lang).getDisplayLanguage(Locale.ENGLISH);
        return name.isBlank() ? lang : name;
    }
}
