package io.github.lucasssoh.boussole.cli;

import io.github.lucasssoh.boussole.adapters.config.BoussoleConfig;
import io.github.lucasssoh.boussole.adapters.config.BoussoleConfigFile;
import io.github.lucasssoh.boussole.adapters.config.BoussolePaths;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.stream.Stream;
import picocli.CommandLine.Command;
import picocli.CommandLine.Model.CommandSpec;
import picocli.CommandLine.Option;
import picocli.CommandLine.Parameters;
import picocli.CommandLine.Spec;

/**
 * {@code boussole project SUBJECT PROJECT}: copies the files of a project of a track into a folder
 * of the learner's and says where, for them to open it in their own editor. Boussole launches
 * nothing. See {@link TrackProject}.
 */
@Command(
        name = "project",
        mixinStandardHelpOptions = true,
        description = {
            "Copy the files of a project of a track into a folder of yours, and say where,",
            "to open them in your own editor. Your copy is never replaced."
        })
final class ProjectCommand implements Callable<Integer> {

    @Parameters(index = "0", paramLabel = "SUBJECT", description = "The ID of the track, as its step shows it.")
    private String subject;

    @Parameters(index = "1", paramLabel = "PROJECT", description = "The project, as its step shows it.")
    private String project;

    @Option(names = "--lang", description = "The version of the track to take the files from, when it has several.")
    private String lang;

    @Option(names = "--path", description = "Print only the folder, for a script: cd \"$(boussole project oc atelier --path)\".")
    private boolean pathOnly;

    @Spec
    private CommandSpec spec;

    /** Where to look and copy; read from config.yaml only when the command runs, as picocli builds every command. */
    private Places places;

    private record Places(List<Path> tracks, Optional<String> language, Path home) {
    }

    ProjectCommand() {
    }

    ProjectCommand(List<Path> tracks, Optional<String> language, Path home) {
        this.places = new Places(tracks, language, home);
    }

    @Override
    public Integer call() {
        if (places == null) {
            BoussoleConfig config = BoussoleConfigFile.forCurrentUser().read();
            BoussolePaths paths = BoussolePaths.forCurrentUser();
            places = new Places(withBuiltIn(config.subjects(), paths.data().resolve("guide")), config.language(), paths.data().resolve("projects"));
        }
        List<Path> tracks = places.tracks();
        Optional<String> language = places.language();
        Path home = places.home();
        PrintWriter out = spec.commandLine().getOut();
        PrintWriter err = spec.commandLine().getErr();
        Optional<Path> track = TrackProject.track(tracks, subject, Optional.ofNullable(lang).or(() -> language));
        if (track.isEmpty()) {
            err.println("boussole: no track has the ID `" + subject + "`. It is the `id:` of its subject.yaml.");
            return ExitCode.UNUSABLE;
        }
        List<String> projects = TrackProject.projects(track.get());
        if (!projects.contains(project)) {
            err.println("boussole: the track `" + subject + "` has no project `" + project + "`."
                    + (projects.isEmpty() ? "" : " Its projects: " + String.join(", ", projects) + "."));
            return ExitCode.UNUSABLE;
        }
        TrackProject.Copy copy = TrackProject.copy(track.get(), subject, project, home);
        if (pathOnly) {
            out.println(copy.folder());
            return ExitCode.OK;
        }
        out.println(copy.made() ? project + " is ready:" : project + ", with your changes:");
        out.println("  " + copy.folder());
        copy.files().forEach(file -> out.println("    " + file));
        if (!copy.made()) {
            out.println("To start again from the original files, delete this folder and run this command again.");
        }
        return ExitCode.OK;
    }

    /** The tracks of config.yaml, then the built-in ones, as the server installed them ({@code guide/<track>/<language>}). */
    private static List<Path> withBuiltIn(List<Path> subjects, Path guide) {
        List<Path> all = new ArrayList<>(subjects);
        if (Files.isDirectory(guide)) {
            try (Stream<Path> versions = Files.walk(guide, 2)) {
                versions.filter(folder -> Files.isRegularFile(folder.resolve("subject.yaml"))).sorted().forEach(all::add);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
        return all;
    }
}
