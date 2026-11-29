package io.github.lucasssoh.boussole.format.parse.directive;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.ProjectBlock;
import io.github.lucasssoh.boussole.format.parse.InvalidAttributeException;
import io.github.lucasssoh.boussole.format.parse.ParseContext;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/** {@code ::project[label]{folder=…}}: files to work on in the learner's own editor. */
final class ProjectDirectiveParser implements DirectiveParser {

    private static final DirectiveSpec SPEC =
            new DirectiveSpec("project", DirectiveKind.LEAF, Set.of("folder"), Set.of(), DirectivePlaces.MEDIA);
    private static final Pattern FOLDER = Pattern.compile("[a-z0-9][a-z0-9_-]*");

    @Override
    public DirectiveSpec spec() {
        return SPEC;
    }

    @Override
    public Optional<Block> parse(CheckedDirective directive, ParseContext context) {
        String folder = directive.attributes().required("folder");
        if (!FOLDER.matcher(folder).matches()) {
            throw new InvalidAttributeException("folder", "must be the name of a folder of " + ProjectBlock.PROJECTS_DIR
                    + "/, in lowercase letters, digits and dashes, such as `atelier`, not `" + folder + "`");
        }
        String label = directive.label() == null ? "" : directive.label().strip();
        if (label.isEmpty()) {
            context.report(DiagnosticCode.F052, directive.line(),
                    "project `" + folder + "` has no title: say what the learner does with it, `::project[L'atelier, de zéro]{folder=" + folder + "}`");
        }
        return Optional.of(new ProjectBlock(label, folder, context.position(directive.line())));
    }
}
