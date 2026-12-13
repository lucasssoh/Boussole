package io.github.lucasssoh.boussole.format.model.block;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.load.SessionFileReader;
import java.util.List;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** How long a block takes at a normal pace: reading it, or answering it. */
class TimeEstimatorTest {

    private final DiagnosticCollector diagnostics = new DiagnosticCollector();

    /** The top-level blocks of a session body. */
    private List<Block> blocks(String body) {
        List<Block> blocks = SessionFileReader.read("---\nid: s1\nobjectives: [Faire.]\n---\n" + body, "s1.md", diagnostics)
                .parts().getFirst().blocks();
        assertThat(diagnostics.list()).isEmpty();
        return blocks;
    }

    private Block only(String body) {
        return blocks(body).getFirst();
    }

    private static String words(int count) {
        return "mot ".repeat(count).strip();
    }

    @Nested
    class Reading {

        @Test
        void proseReadsAtTwoHundredWordsAMinute() {
            assertThat(ReadingTimeEstimator.minutes(only(words(200) + "\n"))).isCloseTo(1, within(0.001));
            assertThat(ReadingTimeEstimator.minutes(only(words(50) + "\n"))).isCloseTo(0.25, within(0.001));
        }

        @Test
        void formulasTablesAndCodeCountOnTop() {
            String markdown = """
                    Soit $x$ et $y$.

                    $$
                    a = b \\\\
                    c = d
                    $$

                    | a | b |
                    |---|---|
                    | 1 | 2 |

                    ```java
                    int a = 1;
                    int b = 2;
                    ```
                    """;

            double words = 2 / ReadingTimeEstimator.WORDS_PER_MINUTE;
            assertThat(ReadingTimeEstimator.minutes(only(markdown))).isCloseTo(words
                    + 2 * ReadingTimeEstimator.INLINE_FORMULA
                    + 2 * ReadingTimeEstimator.FORMULA_LINE
                    + 2 * ReadingTimeEstimator.TABLE_ROW
                    + 2 * ReadingTimeEstimator.CODE_LINE, within(0.001));
        }

        @Test
        void aWalkthroughCountsEachStage() {
            Block walkthrough = only("""
                    ::::walkthrough[Deux étapes]
                    :::stage[La première]
                    %s
                    :::

                    :::stage[La seconde]
                    %s
                    :::
                    ::::
                    """.formatted(words(100), words(100)));

            assertThat(ReadingTimeEstimator.minutes(walkthrough)).isCloseTo(1 + 2 * ReadingTimeEstimator.STAGE, within(0.001));
        }

        @Test
        void anExampleAddsUpWhatItHoldsUnlessItSaysItsTime() {
            assertThat(ReadingTimeEstimator.minutes(only(":::example[Un exemple]\n" + words(400) + "\n:::\n"))).isCloseTo(2, within(0.001));
            assertThat(ReadingTimeEstimator.minutes(only(":::example[Un exemple]{minutes=7}\n" + words(400) + "\n:::\n"))).isEqualTo(7);
        }

        @Test
        void whatOpensBesideTheTextCountsNothing() {
            assertThat(ReadingTimeEstimator.minutes(only("::link[La page]{url=https://example.org}\n"))).isZero();
        }
    }

    @Nested
    class Questions {

        private static final String HINT = ":::hint\nIndice.\n:::\n";

        @Test
        void aFillTakesAMinutePerTypedGapAndHalfAMinutePerChoice() {
            ExerciseBlock fill = (ExerciseBlock) only("""
                    ::::exercise{#s1-a1 type=fill}
                    [[1]] [[2]] [[3]]

                    :::answer
                    1: oui
                    2: number 4
                    3: choice *a | b
                    :::

                    %s
                    :::solution
                    Oui.
                    :::
                    ::::
                    """.formatted(HINT));

            assertThat(QuestionTimeEstimator.minutes(fill)).isCloseTo(2.5, within(0.01));
        }

        @Test
        void theWorkItsSolutionShowsCountsHalfItsReading() {
            ExerciseBlock simulation = (ExerciseBlock) only("""
                    ::::::exercise{#s1-a1 type=numeric}
                    Que renvoie l'algorithme ?

                    :::answer
                    9
                    :::

                    :::::solution
                    ::::walkthrough[Les états tâche par tâche]
                    :::stage[Tâche 1]
                    %s
                    :::

                    :::stage[Tâche 2]
                    %s
                    :::
                    ::::
                    :::::
                    ::::::
                    """.formatted(words(400), words(400)));

            double statement = 3 / ReadingTimeEstimator.WORDS_PER_MINUTE;
            double solution = 4 + 2 * ReadingTimeEstimator.STAGE;
            assertThat(QuestionTimeEstimator.minutes(simulation))
                    .isCloseTo(statement + QuestionTimeEstimator.TYPED + solution / 2, within(0.001));
        }

        @Test
        void aFreeAnswerOnPaperTakesLongerThanOnScreen() {
            String free = "::::exercise{#s1-%s type=free%s}\nDémontre-le.\n\n:::solution\nAinsi.\n:::\n::::\n\n";
            List<Block> blocks = blocks(free.formatted("a1", "") + free.formatted("a2", " paper=true"));

            assertThat(QuestionTimeEstimator.minutes((ExerciseBlock) blocks.get(0))).isCloseTo(QuestionTimeEstimator.FREE, within(0.02));
            assertThat(QuestionTimeEstimator.minutes((ExerciseBlock) blocks.get(1))).isCloseTo(QuestionTimeEstimator.PAPER, within(0.02));
        }

        @Test
        void orderingTakesHalfAMinutePerItemAndAtLeastTwo() {
            String order = "::::exercise{#s1-%s type=order}\nRange.\n\n:::answer\n%s:::\n\n:::solution\nAinsi.\n:::\n::::\n\n";
            List<Block> blocks = blocks(order.formatted("a1", "1. a\n2. b\n") + order.formatted("a2", "1. a\n2. b\n3. c\n4. d\n5. e\n6. f\n"));

            assertThat(QuestionTimeEstimator.minutes((ExerciseBlock) blocks.get(0))).isCloseTo(2, within(0.02));
            assertThat(QuestionTimeEstimator.minutes((ExerciseBlock) blocks.get(1))).isCloseTo(3, within(0.02));
        }

        @Test
        void theAuthorsTimeIsTheAuthority() {
            ExerciseBlock exercise = (ExerciseBlock) only("::::exercise{#s1-a1 type=free paper=true minutes=25}\nÉcris la séance.\n\n"
                    + ":::solution\n" + words(2000) + "\n:::\n::::\n");

            assertThat(QuestionTimeEstimator.minutes(exercise)).isEqualTo(25);
        }

        @Test
        void anMcqTakesAMinuteItsReadingIncluded() {
            McqBlock mcq = (McqBlock) only("::::mcq{#s1-a1}\n" + words(60) + "\n\n- [x] Oui\n- [ ] Non\n  > Non.\n\n:::solution\nOui.\n:::\n::::\n");

            assertThat(QuestionTimeEstimator.minutes(mcq)).isEqualTo(QuestionTimeEstimator.SINGLE_CHOICE);
        }
    }
}
