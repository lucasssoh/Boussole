package io.github.lucasssoh.boussole.format.validate.rule;

import static io.github.lucasssoh.boussole.format.fixture.Snippets.notion;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.fixture.SubjectFixture;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ProjectFolderRuleTest {

    @TempDir
    Path dir;

    @Test
    void aProjectFolderHoldsTheFilesTheLearnerStartsFrom() throws IOException {
        Path atelier = dir.resolve("cursus/projects/atelier/atelier.mod");
        Files.createDirectories(atelier.getParent());
        Files.writeString(atelier, "dvar float+ x;\n");
        Files.createDirectories(dir.resolve("cursus/projects/vide"));

        var report = SubjectFixture.in(dir)
                .session("s1", "::project[L'atelier]{folder=atelier}\n\n::project[Vide]{folder=vide}\n\n"
                        + "::project[Absent]{folder=absent}\n\n" + notion("a", "e1"))
                .inspect();

        assertThat(report.withCode(DiagnosticCode.F052)).extracting(diagnostic -> diagnostic.message()).containsExactly(
                "`cursus/projects/vide/` is missing or empty: put in it the files the learner starts from",
                "`cursus/projects/absent/` is missing or empty: put in it the files the learner starts from");
    }
}
