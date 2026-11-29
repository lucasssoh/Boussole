package io.github.lucasssoh.boussole.format.validate.rule;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.fixture.SubjectFixture;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class BorrowedDataRuleTest {

    @TempDir
    Path dir;

    private static String exercise(String id, String statement) {
        return """
                ::::exercise{#%s type=free}
                %s

                :::hint
                Indice.
                :::

                :::solution
                Le tableau final, et la suite.
                :::
                ::::
                """.formatted(id, statement);
    }

    private List<String> messages(String statement) {
        return SubjectFixture.in(dir)
                .session("s24", "## A {#a}\n\n" + exercise("s24-p1", "Résous le programme de l'atelier."))
                .session("s25", "## B {#b}\n\n" + exercise("s25-p1", statement))
                .inspect()
                .withCode(DiagnosticCode.P016).stream().map(diagnostic -> diagnostic.message()).toList();
    }

    @Test
    void aStatementThatSendsTheLearnerToAnotherQuestion() {
        assertThat(messages("Dans l'entreprise de s24 (tableau final de l'exercice s24-p1), on impose $x_1 + x_2 \\le 7$."))
                .containsExactly("the statement of `s25-p1` sends the learner to `s24-p1`, `s24`, which they do not have in"
                        + " view and do not know by its ID: copy into the statement what the question needs (the program, the"
                        + " table it starts from, the values) and say where it comes from in words, or keep it in view with a"
                        + " :::landmark listed in `landmarks` and say « à droite »");
    }

    @Test
    void aStatementThatGivesItsDataPasses() {
        assertThat(messages("On résout $\\max\\ 3x_1 + 5x_2$ sous $x_1 \\le 4$. Quelle est la valeur optimale ?")).isEmpty();
    }

    @Test
    void anIdInAFormulaOrInCodeIsNotAReference() {
        assertThat(messages("Avec $s24 = 3$ et le fichier `s24.dat`, calcule la somme.")).isEmpty();
    }
}
