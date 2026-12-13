package io.github.lucasssoh.boussole.format.parse.directive;

import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.parse.ParseContext;
import java.util.Optional;
import java.util.Set;

/** {@code :::example[title]{minutes=N}}: a worked example, and the time it takes when it differs from the estimate. */
final class ExampleDirectiveParser implements DirectiveParser {

    private static final DirectiveSpec SPEC =
            new DirectiveSpec("example", DirectiveKind.CONTAINER, Set.of(), Set.of("minutes"), DirectivePlaces.FLOW);

    @Override
    public DirectiveSpec spec() {
        return SPEC;
    }

    @Override
    public Optional<Block> parse(CheckedDirective directive, ParseContext context) {
        return Optional.of(new ExampleBlock(
                directive.label(), context.blocks(directive.children(), SPEC.name()), directive.attributes().minutes(),
                context.position(directive.line())));
    }
}
