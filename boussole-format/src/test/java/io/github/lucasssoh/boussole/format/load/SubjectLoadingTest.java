package io.github.lucasssoh.boussole.format.load;

import static io.github.lucasssoh.boussole.format.fixture.Snippets.notion;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.InspectionReport;
import io.github.lucasssoh.boussole.format.SubjectInspector;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.diagnostic.Diagnostic;
import io.github.lucasssoh.boussole.format.fixture.SubjectFixture;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import io.github.lucasssoh.boussole.format.model.LearnerProfile;
import io.github.lucasssoh.boussole.format.model.SyllabusChapter;
import io.github.lucasssoh.boussole.format.model.SyllabusSession;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The problems of the YAML files, found while a subject is read. */
class SubjectLoadingTest {

    @TempDir
    Path dir;

    @Test
    void aSubjectHasItsSubjectFile() {
        InspectionReport report = new SubjectInspector().inspect(dir);

        assertThat(report.course()).isEmpty();
        assertThat(report.diagnostics()).singleElement()
                .hasToString("subject.yaml: F001 the file is missing");
    }

    @Test
    void anUnknownFormatStopsTheReading() {
        InspectionReport report = SubjectFixture.in(dir).subjectYaml("format: 2\nid: test\nname: T\nlang: fr\n").inspect();

        assertThat(report.course()).isEmpty();
        assertThat(report.withCode(DiagnosticCode.F002)).singleElement()
                .satisfies(diagnostic -> assertThat(diagnostic.position()).hasToString("subject.yaml:1"));
    }

    @Test
    void requiredFieldsArePresent() {
        InspectionReport report = SubjectFixture.in(dir).subjectYaml("format: 1\nid: test\n").inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).extracting(Diagnostic::message)
                .containsExactly("`name` is required", "`lang` is required");
        assertThat(report.course()).isPresent();
    }

    @Test
    void aTrackMayShowItsCodeInBlackAndWhite() {
        assertThat(SubjectFixture.in(dir).inspect().course().orElseThrow().subject().codeColors()).isTrue();

        InspectionReport plain = SubjectFixture.in(dir).subjectYaml("format: 1\nid: test\nname: T\nlang: fr\ncode_colors: false\n").inspect();
        assertThat(plain.course().orElseThrow().subject().codeColors()).isFalse();

        InspectionReport wrong = SubjectFixture.in(dir).subjectYaml("format: 1\nid: test\nname: T\nlang: fr\ncode_colors: no colour\n").inspect();
        assertThat(wrong.withCode(DiagnosticCode.F001)).extracting(Diagnostic::message)
                .containsExactly("`code_colors` is true or false, not `no colour`");
    }

    @Test
    void invalidYamlIsReportedWhereItIs() {
        InspectionReport report = SubjectFixture.in(dir).subjectYaml("format: 1\nid: [test\nname: T\n").inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).first()
                .satisfies(diagnostic -> assertThat(diagnostic.message()).startsWith("not valid YAML"));
    }

    @Test
    void theSyllabusIsChecked() {
        InspectionReport report = SubjectFixture.in(dir).syllabusYaml("""
                status: finished
                chapters:
                  - id: ch
                    title: Chapitre
                    dir: 01-ch
                    sessions:
                      - id: s1
                        title: Séance
                        kind: quiz
                        duration: 300
                        file: s1.md
                """).inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).extracting(Diagnostic::message).containsExactly(
                "`status` is `proposed` or `approved`, not `finished`",
                "`goal` is required",
                "`kind` is lesson, review or exam, not `quiz`",
                "`duration` of a lesson is between 15 and 120 minutes, not 300");
    }

    @Test
    void whatEachSessionWeighsForTheExamComesFromItsChapterUnlessItSays() {
        InspectionReport report = SubjectFixture.in(dir).syllabusYaml("""
                status: approved
                chapters:
                  - id: ch
                    title: Chapitre
                    dir: 01-ch
                    exam: key
                    sessions:
                      - id: s1
                        title: Séance
                        duration: 60
                        goal: Savoir.
                        file: s1.md
                      - id: s2
                        title: Séance
                        exam: none
                        duration: 60
                        goal: Savoir.
                        file: s2.md
                  - id: autre
                    title: Autre
                    dir: 02-autre
                    sessions:
                      - id: s3
                        title: Séance
                        duration: 60
                        goal: Savoir.
                        file: s3.md
                """).inspect();

        var chapters = report.course().orElseThrow().syllabus().chapters();
        assertThat(chapters).extracting(SyllabusChapter::exam).containsExactly(ExamImportance.KEY, ExamImportance.USEFUL);
        assertThat(chapters.getFirst().sessions()).extracting(SyllabusSession::exam).containsExactly(ExamImportance.KEY, ExamImportance.NONE);
        assertThat(chapters.getLast().sessions().getFirst().exam()).isEqualTo(ExamImportance.USEFUL);
        assertThat(report.withCode(DiagnosticCode.F001)).isEmpty();
    }

    @Test
    void anImportanceForTheExamIsOneOfThree() {
        InspectionReport report = SubjectFixture.in(dir).syllabusYaml("""
                status: approved
                chapters:
                  - id: ch
                    title: Chapitre
                    dir: 01-ch
                    exam: essential
                    sessions:
                      - id: s1
                        title: Séance
                        exam: yes
                        duration: 60
                        goal: Savoir.
                        file: s1.md
                """).inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).extracting(Diagnostic::message).containsExactly(
                "`exam` is key (the exam needs it), useful or none (not examined), not `essential`",
                "`exam` is key (the exam needs it), useful or none (not examined), not `yes`");
    }

    @Test
    void aSessionHasObjectives() {
        InspectionReport report = SubjectFixture.in(dir).sessionFile("s1", "---\nid: s1\n---\n" + notion("a", "e1")).inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).singleElement()
                .satisfies(diagnostic -> assertThat(diagnostic.message()).contains("`objectives` is required"));
    }

    @Test
    void theLearnerProfileIsReadWithItsDefaults() {
        InspectionReport report = SubjectFixture.in(dir).learner("quick_check: true\norder: try-first\n").inspect();

        var profile = report.course().orElseThrow().learner().orElseThrow();
        assertThat(profile.quickCheck()).isTrue();
        assertThat(profile.order()).isEqualTo(LearnerProfile.Order.TRY_FIRST);
        assertThat(profile.closing()).isEqualTo(LearnerProfile.Closing.QUIZ);
        assertThat(profile.sessionMinutes()).isEqualTo(60);
        assertThat(report.diagnostics()).isEmpty();
    }

    @Test
    void theLearnerProfileIsChecked() {
        InspectionReport report = SubjectFixture.in(dir)
                .learner("closing: exam\nquick_chek: true\nsession_minutes: 200\n").inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).extracting(Diagnostic::message).containsExactly(
                "`closing` is one of quiz, exercise, both, not `exam`",
                "`quick_chek` is not a field of this file",
                "`session_minutes` is between 15 and 120, not 200");
    }

    @Test
    void aSourceNamesAPage() {
        InspectionReport report = SubjectFixture.in(dir).pdf("cours.pdf", 2)
                .session("s1", "sources: [cours.pdf#page=0]\n", notion("a", "e1")).inspect();

        assertThat(report.withCode(DiagnosticCode.F001)).singleElement()
                .satisfies(diagnostic -> assertThat(diagnostic.position()).hasToString("cursus/01-ch/s1.md:4"));
    }
}
