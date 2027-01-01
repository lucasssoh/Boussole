package io.github.lucasssoh.boussole.core.learn;

import io.github.lucasssoh.boussole.core.learn.check.CheckResult;
import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.reward.QuestionScore;
import java.time.Clock;
import java.util.List;
import java.util.Optional;

/**
 * « I no longer know »: in the review, the learner asks for the answer instead of guessing it. It
 * counts as a wrong answer given outside any session, so that the question starts over in the review.
 */
public final class ForgetAnswer {

    private final CourseLookup lookup;
    private final ProgressRepository progress;
    private final Clock clock;

    public ForgetAnswer(ContentRepository content, ProgressRepository progress, Clock clock) {
        this.lookup = new CourseLookup(content);
        this.progress = progress;
        this.clock = clock;
    }

    /** Refused for a question never answered: its solution waits for a first attempt. */
    public AttemptOutcome forget(ExerciseKey key) {
        QuestionScore score = new QuestionScore(0, QuestionScore.possible(lookup.question(key, Optional.empty())));
        ExerciseProgress before = progress.exercise(key);
        if (before.attempts() == 0) {
            throw new LearningRuleException("try " + key.exercise() + " once before its solution");
        }
        ExerciseProgress after = before.withAttempt(Verdict.WRONG);
        progress.saveExercise(key, after, clock.instant());
        progress.recordAttempt(key, Optional.empty(), Verdict.WRONG, 0, 0, clock.instant());
        return new AttemptOutcome(new CheckResult(Verdict.WRONG, List.of()), after, score, 0, 0);
    }
}
