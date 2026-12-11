package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.SubjectInspector;
import io.github.lucasssoh.boussole.format.model.Course;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** A small track written in a folder, read as Boussole reads one: chapters of sessions, each written. */
final class TrackFolder {

    private final Path root;
    private final String id;
    private final StringBuilder syllabus = new StringBuilder("status: approved\nchapters:\n");
    private final List<String[]> files = new ArrayList<>();
    private String chapterDir;

    private TrackFolder(Path root, String id) {
        this.root = root.resolve(id);
        this.id = id;
    }

    static TrackFolder in(Path dir, String id) {
        return new TrackFolder(dir, id);
    }

    /** A chapter; {@code exam} is its {@code exam:} or empty. */
    TrackFolder chapter(String chapter, String exam) {
        chapterDir = chapter;
        syllabus.append("  - id: ").append(chapter).append("\n    title: Chapitre ").append(chapter)
                .append("\n    dir: ").append(chapter).append('\n');
        if (!exam.isEmpty()) {
            syllabus.append("    exam: ").append(exam).append('\n');
        }
        syllabus.append("    sessions:\n");
        return this;
    }

    /** A session of the last chapter: its kind, minutes, {@code exam:} (or empty) and the session IDs of this chapter it needs. */
    TrackFolder session(String session, String kind, int minutes, String exam, String... needs) {
        syllabus.append("      - id: ").append(session).append("\n        title: Séance ").append(session)
                .append("\n        kind: ").append(kind).append("\n        duration: ").append(minutes)
                .append("\n        goal: Savoir.\n        file: ").append(session).append(".md\n");
        if (!exam.isEmpty()) {
            syllabus.append("        exam: ").append(exam).append('\n');
        }
        if (needs.length > 0) {
            syllabus.append("        prerequisites: [")
                    .append(String.join(", ", java.util.Arrays.stream(needs).map(need -> id + "." + chapterDir + "." + need).toList()))
                    .append("]\n");
        }
        files.add(new String[] {chapterDir, session});
        return this;
    }

    Course read() {
        try {
            Files.createDirectories(root.resolve("cursus"));
            Files.writeString(root.resolve("subject.yaml"), "format: 1\nid: " + id + "\nname: Parcours " + id + "\nlang: fr\n");
            Files.writeString(root.resolve("cursus/syllabus.yaml"), syllabus);
            for (String[] file : files) {
                Files.createDirectories(root.resolve("cursus").resolve(file[0]));
                Files.writeString(root.resolve("cursus").resolve(file[0]).resolve(file[1] + ".md"),
                        "---\nid: " + file[1] + "\nobjectives: [Savoir.]\n---\n\nTexte.\n");
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return new SubjectInspector().inspect(root).course().orElseThrow();
    }
}
