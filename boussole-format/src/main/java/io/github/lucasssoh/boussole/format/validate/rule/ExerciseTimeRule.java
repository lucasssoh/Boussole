package io.github.lucasssoh.boussole.format.validate.rule;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.QuestionTimeEstimator;
import io.github.lucasssoh.boussole.format.validate.ValidationContext;
import io.github.lucasssoh.boussole.format.validate.ValidationRule;

/**
 * P018: an exercise estimated at {@value #LONG} minutes or more says its time with {@code minutes=N}.
 * The estimate of a long exercise (a free answer, a hand simulation, a proof) is the least sure:
 * only its author knows whether it takes ten minutes or thirty.
 */
public final class ExerciseTimeRule implements ValidationRule {

    static final int LONG = 10;

    @Override
    public void check(ValidationContext context, DiagnosticCollector diagnostics) {
        context.course().sessions().stream()
                .flatMap(loaded -> loaded.session().blocks())
                .filter(ExerciseBlock.class::isInstance)
                .map(ExerciseBlock.class::cast)
                .filter(exercise -> exercise.minutes().isEmpty())
                .forEach(exercise -> {
                    long estimate = Math.round(QuestionTimeEstimator.minutes(exercise));
                    if (estimate >= LONG) {
                        diagnostics.report(DiagnosticCode.P018, exercise.position(), "`" + exercise.id() + "` looks long, about "
                                + estimate + " min by its statement, its answer and its solution: write the time a learner needs"
                                + " at a normal pace, such as `minutes=" + estimate + "`, after doing it yourself");
                    }
                });
    }
}
