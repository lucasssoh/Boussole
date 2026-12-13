package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.util.List;
import java.util.OptionalInt;

/**
 * An explanation shown one stage at a time, so that the learner sees how one state leads to the
 * next: the table before a pivot, the operation, the table after. The learner moves from one stage
 * to the next and back. {@code minutes} overrides the time estimated by {@link ReadingTimeEstimator}.
 */
public record WalkthroughBlock(String title, List<WalkthroughStage> stages, OptionalInt minutes, SourcePosition position)
        implements Block {
}
