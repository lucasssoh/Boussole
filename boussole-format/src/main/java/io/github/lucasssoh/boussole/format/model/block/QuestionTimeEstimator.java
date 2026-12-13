package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.model.answer.FillAnswer;
import io.github.lucasssoh.boussole.format.model.answer.FillGap;
import io.github.lucasssoh.boussole.format.model.answer.MatchAnswer;
import io.github.lucasssoh.boussole.format.model.answer.OrderAnswer;

/**
 * How long a question takes at a normal pace. A mcq takes a flat time, its reading included:
 * choosing an answer is quicker than building one. An exercise takes the time to read its
 * statement ({@link ReadingTimeEstimator}), the time to give its answer, by what it asks (each gap
 * of a fill, each item to order or pair to match, a free answer, on paper or not), and half the
 * time to read its solution: the solution shows the work the question asks, a hand simulation
 * step by step or a proof line by line, which the learner does before reading it. The
 * {@code minutes} attribute of an exercise or a mcq overrides the estimate.
 */
public final class QuestionTimeEstimator {

    static final double SINGLE_CHOICE = 1;
    static final double MULTIPLE_CHOICE = 1.5;
    static final double ARRANGED_ITEM = 0.5;
    static final double MIN_ARRANGE = 2;
    static final double TYPED = 2;
    static final double CHOSEN_GAP = 0.5;
    static final double TYPED_GAP = 1;
    static final double MIN_FILL = 1;
    static final double FREE = 8;
    static final double PAPER = 10;
    static final double SOLUTION_WORK = 0.5;

    private QuestionTimeEstimator() {
    }

    public static double minutes(ExerciseBlock exercise) {
        if (exercise.minutes().isPresent()) {
            return exercise.minutes().getAsInt();
        }
        return ReadingTimeEstimator.minutes(exercise.statement())
                + answer(exercise)
                + exercise.solution().map(solution -> SOLUTION_WORK * ReadingTimeEstimator.minutes(solution.content())).orElse(0.0);
    }

    public static double minutes(McqBlock mcq) {
        if (mcq.minutes().isPresent()) {
            return mcq.minutes().getAsInt();
        }
        return mcq.multiple() ? MULTIPLE_CHOICE : SINGLE_CHOICE;
    }

    private static double answer(ExerciseBlock exercise) {
        return switch (exercise.answer().orElse(null)) {
            case FillAnswer fill -> Math.max(MIN_FILL, fill.gaps().stream().mapToDouble(QuestionTimeEstimator::gap).sum());
            case OrderAnswer order -> Math.max(MIN_ARRANGE, ARRANGED_ITEM * order.items().size());
            case MatchAnswer match -> Math.max(MIN_ARRANGE, ARRANGED_ITEM * match.pairs().size());
            case null, default -> switch (exercise.type()) {
                case FREE -> exercise.paper() ? PAPER : FREE;
                case FILL -> MIN_FILL;
                case ORDER, MATCH -> MIN_ARRANGE;
                case NUMERIC, TEXT -> TYPED;
            };
        };
    }

    private static double gap(FillGap gap) {
        return gap.expected().isChosen() ? CHOSEN_GAP : TYPED_GAP;
    }
}
