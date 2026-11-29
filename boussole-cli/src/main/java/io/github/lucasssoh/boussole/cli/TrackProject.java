package io.github.lucasssoh.boussole.cli;

import io.github.lucasssoh.boussole.format.model.block.ProjectBlock;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * The files of a project of a track ({@code cursus/projects/<folder>/}, written by the agent),
 * copied once into a folder of the learner's, where they open them in their own editor. The
 * copy is never replaced: what the learner changed stays.
 */
final class TrackProject {

    private static final Pattern ID = Pattern.compile("(?m)^id:\\s*[\"']?([^\\s\"']+)");
    private static final Pattern LANG = Pattern.compile("(?m)^lang:\\s*[\"']?([^\\s\"']+)");

    /** The learner's copy, and whether this call made it. */
    record Copy(Path folder, boolean made, List<String> files) {
    }

    private TrackProject() {
    }

    /**
     * The folder of the track with this ID among {@code tracks}: in {@code language} when one of its
     * versions is, else the first found.
     */
    static Optional<Path> track(List<Path> tracks, String subject, Optional<String> language) {
        List<Path> versions = tracks.stream().filter(track -> read(track, ID).filter(subject::equals).isPresent()).toList();
        return versions.stream()
                .filter(track -> language.isPresent() && read(track, LANG).equals(language))
                .findFirst()
                .or(() -> versions.stream().findFirst());
    }

    /** The projects of a track: the folders of its {@code cursus/projects/}. */
    static List<String> projects(Path track) {
        Path projects = track.resolve(ProjectBlock.PROJECTS_DIR);
        if (!Files.isDirectory(projects)) {
            return List.of();
        }
        try (Stream<Path> listed = Files.list(projects)) {
            return listed.filter(Files::isDirectory).map(folder -> folder.getFileName().toString()).sorted().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Copies the project into {@code home/<subject>/<project>}, unless the learner has a copy already. */
    static Copy copy(Path track, String subject, String project, Path home) {
        Path original = track.resolve(ProjectBlock.PROJECTS_DIR).resolve(project);
        Path copy = home.resolve(subject).resolve(project);
        try {
            boolean made = !Files.exists(copy);
            if (made) {
                List<Path> files = files(original);
                for (Path file : files) {
                    Path target = copy.resolve(original.relativize(file).toString());
                    Files.createDirectories(target.getParent());
                    Files.copy(file, target);
                }
            }
            return new Copy(copy, made, files(copy).stream().map(file -> copy.relativize(file).toString()).toList());
        } catch (IOException e) {
            throw new UncheckedIOException("cannot copy " + original + " to " + copy, e);
        }
    }

    private static List<Path> files(Path folder) throws IOException {
        try (Stream<Path> walked = Files.walk(folder)) {
            return walked.filter(Files::isRegularFile).sorted(Comparator.comparing(Path::toString)).toList();
        }
    }

    private static Optional<String> read(Path track, Pattern key) {
        Path subject = track.resolve("subject.yaml");
        if (!Files.isRegularFile(subject)) {
            return Optional.empty();
        }
        try {
            Matcher matcher = key.matcher(Files.readString(subject));
            return matcher.find() ? Optional.of(matcher.group(1)) : Optional.empty();
        } catch (IOException e) {
            return Optional.empty();
        }
    }
}
