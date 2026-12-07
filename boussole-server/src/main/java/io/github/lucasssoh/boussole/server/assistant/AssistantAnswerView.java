package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantAnswer;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantUsage;
import io.github.lucasssoh.boussole.core.learn.assistant.PracticeQuestion;
import io.github.lucasssoh.boussole.server.block.BlockView;
import io.github.lucasssoh.boussole.server.block.BlockViewMapper;
import java.util.List;

/**
 * An answer of the Aside: its blocks, as those of a session; the text the model wrote, which the
 * next question carries in its history; a practice question, with its right choices, since it is
 * checked by the interface and earns nothing; the tokens spent.
 */
record AssistantAnswerView(List<BlockView> blocks, String rawText, PracticeView practice, UsageView usage, boolean limitReached) {

    static AssistantAnswerView of(AssistantAnswer answer) {
        return new AssistantAnswerView(BlockViewMapper.forContent(answer.sourcesDir()).blocks(answer.blocks()), answer.rawText(),
                answer.practice().map(PracticeView::of).orElse(null), UsageView.of(answer.usage()), answer.limitReached());
    }

    record PracticeView(String statement, List<String> choices, List<Integer> correct, String explanation) {

        static PracticeView of(PracticeQuestion practice) {
            return new PracticeView(practice.statement(), practice.choices(), practice.correct(), practice.explanation());
        }
    }

    record UsageView(long input, long output, long usedToday, long dailyLimit) {

        static UsageView of(AssistantUsage usage) {
            return new UsageView(usage.input(), usage.output(), usage.usedToday(), usage.dailyLimit());
        }
    }
}
