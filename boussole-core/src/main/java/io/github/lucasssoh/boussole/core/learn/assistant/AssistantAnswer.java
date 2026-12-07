package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.format.model.block.Block;
import java.util.List;
import java.util.Optional;

/**
 * What the Aside answers: blocks of the course format, the text the model wrote (which the next
 * question carries in its history, practice question included), a practice question, the tokens
 * spent, and whether the daily limit was reached, in which case the model was not asked.
 * {@code sourcesDir} is that of the track, against which the blocks resolve their files.
 */
public record AssistantAnswer(
        List<Block> blocks,
        String rawText,
        Optional<PracticeQuestion> practice,
        AssistantUsage usage,
        boolean limitReached,
        String sourcesDir) {

    public AssistantAnswer {
        blocks = List.copyOf(blocks);
    }
}
