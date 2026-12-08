package io.github.lucasssoh.boussole.format.load;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import io.github.lucasssoh.boussole.format.model.SyllabusChapter;
import io.github.lucasssoh.boussole.format.model.SyllabusSession;
import io.github.lucasssoh.boussole.format.model.SessionKind;
import io.github.lucasssoh.boussole.format.model.CourseSyllabus;
import io.github.lucasssoh.boussole.format.model.SyllabusStatus;
import io.github.lucasssoh.boussole.format.yaml.YamlMap;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import java.util.Optional;

/** Reads {@code cursus/syllabus.yaml}. */
final class CourseSyllabusReader {

    private CourseSyllabusReader() {
    }

    static CourseSyllabus read(SubjectFolderFiles files, DiagnosticCollector diagnostics) {
        return files.read(SubjectFolderFiles.SYLLABUS)
                .flatMap(text -> YamlMap.parse(text, YamlMap.YamlSource.of(SubjectFolderFiles.SYLLABUS, diagnostics)))
                .map(map -> new CourseSyllabus(
                        status(map, diagnostics),
                        locked(map, diagnostics),
                        map.maps("chapters").stream().map(chapter -> chapter(chapter, diagnostics)).toList()))
                .orElse(CourseSyllabus.empty());
    }

    private static SyllabusStatus status(YamlMap map, DiagnosticCollector diagnostics) {
        String status = map.requiredText("status");
        return switch (status.toLowerCase(Locale.ROOT)) {
            case "approved" -> SyllabusStatus.APPROVED;
            case "proposed" -> SyllabusStatus.PROPOSED;
            default -> {
                if (!status.isEmpty()) {
                    diagnostics.report(DiagnosticCode.F001, map.positionOf("status"), "`status` is `proposed` or `approved`, not `" + status + "`");
                }
                yield SyllabusStatus.PROPOSED;
            }
        };
    }

    private static Optional<LocalDate> locked(YamlMap map, DiagnosticCollector diagnostics) {
        Optional<String> locked = map.text("locked").map(String::strip).filter(text -> !text.isEmpty());
        try {
            return locked.map(LocalDate::parse);
        } catch (DateTimeParseException e) {
            diagnostics.report(DiagnosticCode.F001, map.positionOf("locked"),
                    "`locked` is the day the track was locked, written 2026-12-10, not `" + locked.orElse("") + "`");
            return Optional.empty();
        }
    }

    private static SyllabusChapter chapter(YamlMap map, DiagnosticCollector diagnostics) {
        ExamImportance exam = exam(map, diagnostics).orElse(ExamImportance.USEFUL);
        return new SyllabusChapter(
                map.requiredText("id"),
                map.requiredText("title"),
                map.requiredText("dir"),
                SourceReferenceReader.read(map, "sources", diagnostics),
                exam,
                map.maps("sessions").stream().map(session -> session(session, exam, diagnostics)).toList(),
                map.positionOf("id"));
    }

    /** What a chapter or a session weighs for the exam, when it says it. */
    private static Optional<ExamImportance> exam(YamlMap map, DiagnosticCollector diagnostics) {
        Optional<String> word = map.text("exam").map(String::strip).filter(text -> !text.isEmpty());
        Optional<ExamImportance> exam = word.flatMap(ExamImportance::of);
        if (word.isPresent() && exam.isEmpty()) {
            diagnostics.report(DiagnosticCode.F001, map.positionOf("exam"),
                    "`exam` is key (the exam needs it), useful or none (not examined), not `" + word.get() + "`");
        }
        return exam;
    }

    private static SessionKind kind(YamlMap map, DiagnosticCollector diagnostics) {
        String kind = map.text("kind").orElse("lesson").strip();
        return switch (kind) {
            case "lesson" -> SessionKind.LESSON;
            case "review" -> SessionKind.REVIEW;
            case "exam" -> SessionKind.EXAM;
            default -> {
                diagnostics.report(DiagnosticCode.F001, map.positionOf("kind"), "`kind` is lesson, review or exam, not `" + kind + "`");
                yield SessionKind.LESSON;
            }
        };
    }

    private static SyllabusSession session(YamlMap map, ExamImportance chapterExam, DiagnosticCollector diagnostics) {
        if (!map.has("duration")) {
            diagnostics.report(DiagnosticCode.F001, map.position(), "`duration` is required, in minutes");
        }
        SessionKind kind = kind(map, diagnostics);
        int duration = map.integer("duration").orElse(0);
        if (map.has("duration") && (duration < kind.minDuration() || duration > kind.maxDuration())) {
            diagnostics.report(DiagnosticCode.F001, map.positionOf("duration"), "`duration` of a "
                    + kind.name().toLowerCase(Locale.ROOT) + " is between " + kind.minDuration() + " and "
                    + kind.maxDuration() + " minutes, not " + duration);
        }
        return new SyllabusSession(
                map.requiredText("id"),
                map.requiredText("title"),
                kind,
                duration,
                map.requiredText("goal"),
                map.requiredText("file"),
                map.texts("prerequisites"),
                exam(map, diagnostics).orElse(chapterExam),
                map.positionOf("id"));
    }
}
