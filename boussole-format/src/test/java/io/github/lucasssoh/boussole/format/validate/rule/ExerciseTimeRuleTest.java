package io.github.lucasssoh.boussole.format.validate.rule;

import static io.github.lucasssoh.boussole.format.fixture.Snippets.exercise;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.diagnostic.Diagnostic;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.fixture.SubjectFixture;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ExerciseTimeRuleTest {

    @TempDir
    Path dir;

    private static String proof(String id, String attributes) {
        return """
                ::::exercise{#%s type=free%s}
                Démontre que la somme de deux nombres pairs est paire.

                :::hint
                Écris chacun comme le double d'un entier.
                :::

                :::solution
                $a = 2k$ et $b = 2m$, donc $a + b = 2(k + m)$.
                :::
                ::::
                """.formatted(id, attributes);
    }

    @Test
    void aLongExerciseSaysItsTime() {
        var report = SubjectFixture.in(dir)
                .session("s1", "## A {#a}\n\n" + proof("p1", " paper=true") + "\n" + proof("p2", " paper=true minutes=6")
                        + "\n" + proof("p3", "") + "\n" + exercise("e1"))
                .inspect();

        assertThat(report.withCode(DiagnosticCode.P018)).extracting(Diagnostic::message).containsExactly(
                "`p1` looks long, about 10 min by its statement, its answer and its solution: write the time a learner needs"
                        + " at a normal pace, such as `minutes=10`, after doing it yourself");
        assertThat(report.errors()).isEmpty();
    }
}
