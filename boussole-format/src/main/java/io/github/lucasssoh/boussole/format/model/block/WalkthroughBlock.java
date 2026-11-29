package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.util.List;

/**
 * An explanation shown one stage at a time, so that the learner sees how one state leads to the
 * next: the table before a pivot, the operation, the table after. The learner moves from one stage
 * to the next and back.
 */
public record WalkthroughBlock(String title, List<WalkthroughStage> stages, SourcePosition position) implements Block {
}
