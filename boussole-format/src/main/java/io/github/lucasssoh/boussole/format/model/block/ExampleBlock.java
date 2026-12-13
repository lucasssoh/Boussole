package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.util.List;
import java.util.OptionalInt;

/**
 * A worked example, solution included and visible. {@code minutes} overrides the time estimated by
 * {@link ReadingTimeEstimator}.
 */
public record ExampleBlock(String label, List<Block> content, OptionalInt minutes, SourcePosition position) implements Block {
}
