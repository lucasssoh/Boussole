package io.github.lucasssoh.boussole.cli;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import picocli.CommandLine;

class ProjectCommandTest {

    @TempDir
    Path dir;

    private Path english;
    private Path french;
    private StringWriter out;
    private StringWriter err;

    @BeforeEach
    void tracks() throws IOException {
        english = track("en", "// English\n");
        french = track("fr", "// Français\n");
    }

    private Path track(String lang, String comment) throws IOException {
        Path track = dir.resolve("oc-" + lang);
        write(track.resolve("subject.yaml"), "format: 1\nid: oc\nname: OC\nlang: " + lang + "\n");
        write(track.resolve("cursus/projects/atelier/atelier.mod"), comment + "dvar float+ x;\n");
        write(track.resolve("cursus/projects/atelier/donnees/atelier.dat"), "n = 2;\n");
        Files.createDirectories(track.resolve("cursus/projects/sac"));
        return track;
    }

    private static void write(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Files.writeString(file, text);
    }

    private int run(Optional<String> language, String... args) {
        out = new StringWriter();
        err = new StringWriter();
        CommandLine command = new CommandLine(new ProjectCommand(List.of(english, french), language, dir.resolve("home")));
        command.setOut(new PrintWriter(out));
        command.setErr(new PrintWriter(err));
        return command.execute(args);
    }

    @Test
    void theFilesAreCopiedIntoAFolderOfTheLearnersAndTheCommandSaysWhere() throws IOException {
        int status = run(Optional.empty(), "oc", "atelier");

        Path copy = dir.resolve("home/oc/atelier");
        assertThat(status).isEqualTo(ExitCode.OK);
        assertThat(Files.readString(copy.resolve("atelier.mod"))).startsWith("// English");
        assertThat(Files.readString(copy.resolve("donnees/atelier.dat"))).isEqualTo("n = 2;\n");
        assertThat(out.toString()).isEqualTo("atelier is ready:\n  " + copy + "\n    atelier.mod\n    donnees/atelier.dat\n");
    }

    @Test
    void theLearnersCopyIsNeverReplaced() throws IOException {
        run(Optional.empty(), "oc", "atelier");
        Path model = dir.resolve("home/oc/atelier/atelier.mod");
        Files.writeString(model, "// my work\n");

        run(Optional.empty(), "oc", "atelier");

        assertThat(Files.readString(model)).isEqualTo("// my work\n");
        assertThat(out.toString()).startsWith("atelier, with your changes:\n")
                .endsWith("To start again from the original files, delete this folder and run this command again.\n");
    }

    @Test
    void theVersionOfTheTrackFollowsTheLanguageAsked() throws IOException {
        run(Optional.of("fr"), "oc", "atelier", "--path");

        assertThat(out.toString()).isEqualTo(dir.resolve("home/oc/atelier") + "\n");
        assertThat(Files.readString(dir.resolve("home/oc/atelier/atelier.mod"))).startsWith("// Français");
    }

    @Test
    void anUnknownTrackOrProjectIsSaidWithWhatExists() {
        assertThat(run(Optional.empty(), "ocx", "atelier")).isEqualTo(ExitCode.UNUSABLE);
        assertThat(err.toString()).isEqualTo("boussole: no track has the ID `ocx`. It is the `id:` of its subject.yaml.\n");

        assertThat(run(Optional.empty(), "oc", "jardin")).isEqualTo(ExitCode.UNUSABLE);
        assertThat(err.toString()).isEqualTo("boussole: the track `oc` has no project `jardin`. Its projects: atelier, sac.\n");
    }
}
