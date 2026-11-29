package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.util.List;

/** One stage of a {@link WalkthroughBlock}: a title that names the move, and what it shows. */
public record WalkthroughStage(String title, List<Block> content, SourcePosition position) {
}
