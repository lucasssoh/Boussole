package io.github.lucasssoh.boussole.format.validate.rule;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.model.block.ProjectBlock;
import io.github.lucasssoh.boussole.format.validate.ValidationContext;
import io.github.lucasssoh.boussole.format.validate.ValidationRule;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

/** F052: the folder of each project exists in {@code cursus/projects/} and holds at least one file. */
public final class ProjectFolderRule implements ValidationRule {

    @Override
    public void check(ValidationContext context, DiagnosticCollector diagnostics) {
        Path projects = context.course().root().resolve(ProjectBlock.PROJECTS_DIR);
        context.course().blocks()
                .filter(ProjectBlock.class::isInstance)
                .map(ProjectBlock.class::cast)
                .filter(project -> !hasFiles(projects.resolve(project.folder())))
                .forEach(project -> diagnostics.report(DiagnosticCode.F052, project.position(),
                        "`" + ProjectBlock.PROJECTS_DIR + "/" + project.folder() + "/` is missing or empty: put in it the files the learner starts from"));
    }

    private static boolean hasFiles(Path folder) {
        if (!Files.isDirectory(folder)) {
            return false;
        }
        try (Stream<Path> files = Files.walk(folder)) {
            return files.anyMatch(Files::isRegularFile);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
