package io.github.lucasssoh.boussole.format.parse.directive;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughStage;
import io.github.lucasssoh.boussole.format.parse.ParseContext;
import io.github.lucasssoh.boussole.format.parse.RawNode;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * {@code ::::walkthrough[title]} holding {@code :::stage[title]} parts: an explanation shown one
 * stage at a time, each stage a state of the table, the system or the figure, and the move that
 * leads to it. It may also sit in an {@code :::example} or in the {@code :::solution} of a question, so
 * that the correction unrolls the resolution one move at a time. {@code minutes=N} gives the time it
 * takes when it differs from the estimate.
 */
final class WalkthroughDirectiveParser implements DirectiveParser {

    static final String STAGE = "stage";

    private static final DirectiveSpec SPEC = new DirectiveSpec(
            "walkthrough", DirectiveKind.CONTAINER, Set.of(), Set.of("minutes"), DirectivePlaces.union(DirectivePlaces.FLOW, Set.of("example", "solution")));

    @Override
    public DirectiveSpec spec() {
        return SPEC;
    }

    @Override
    public Optional<Block> parse(CheckedDirective directive, ParseContext context) {
        String title = directive.label() == null ? "" : directive.label().strip();
        List<WalkthroughStage> stages = new ArrayList<>();
        for (RawNode child : directive.children()) {
            switch (child) {
                case RawNode.Container part when part.directive().name().equals(STAGE) -> stage(part, context).ifPresent(stages::add);
                case RawNode.Text text when text.isBlank() -> { }
                default -> context.report(DiagnosticCode.F051, child.line(), "a `walkthrough` holds only `stage` parts: put this"
                        + " in a :::stage[…], or before the walkthrough");
            }
        }
        if (title.isEmpty()) {
            context.report(DiagnosticCode.F051, directive.line(), "the walkthrough has no title: say what it walks through,"
                    + " `::::walkthrough[Passer de la phase 1 à la phase 2]`");
        }
        if (stages.size() < 2) {
            context.report(DiagnosticCode.F051, directive.line(), "a walkthrough needs at least two stages, it has " + stages.size()
                    + ": one :::stage[…] per state, from the first to the last");
        }
        return Optional.of(new WalkthroughBlock(title, List.copyOf(stages), directive.attributes().minutes(), context.position(directive.line())));
    }

    private static Optional<WalkthroughStage> stage(RawNode.Container part, ParseContext context) {
        context.attributes(STAGE, part.directive().attributes(), Set.of(), Set.of(), part.line());
        String title = part.directive().label() == null ? "" : part.directive().label().strip();
        List<Block> content = context.blocks(part.children(), STAGE);
        if (title.isEmpty()) {
            context.report(DiagnosticCode.F051, part.line(), "a stage has no title: name the move it shows, such as"
                    + " `:::stage[On divise la ligne du pivot]`");
        }
        if (content.isEmpty()) {
            context.report(DiagnosticCode.F051, part.line(), "the stage `" + title + "` is empty: put in it the state it shows"
                    + " (a table, a system, a figure) and a sentence on the move");
        }
        return Optional.of(new WalkthroughStage(title, content, context.position(part.line())));
    }
}
