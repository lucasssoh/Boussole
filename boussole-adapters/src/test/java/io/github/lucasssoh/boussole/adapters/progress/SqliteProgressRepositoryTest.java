package io.github.lucasssoh.boussole.adapters.progress;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.core.learn.progress.LastActivity;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.core.learn.reward.AttemptRecord;
import io.github.lucasssoh.boussole.core.learn.reward.SessionFinishedRecord;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class SqliteProgressRepositoryTest {

    private static final ExerciseKey KEY = new ExerciseKey("oc", "s34-a1");
    private static final Instant NOW = Instant.parse("2026-10-20T10:00:00Z");

    @TempDir
    Path folder;

    private SqliteProgressRepository repository() {
        return new SqliteProgressRepository(SqliteDatabase.open(folder.resolve("data/state.db")));
    }

    @Test
    void an_untouched_exercise_has_no_progress() {
        assertThat(repository().exercise(KEY)).isEqualTo(ExerciseProgress.NONE);
    }

    @Test
    void keeps_the_progress_of_an_exercise_across_openings() {
        ExerciseProgress progress = ExerciseProgress.NONE.withAttempt(Verdict.WRONG).withAttempt(Verdict.CORRECT).withHintsRevealed(1);
        repository().saveExercise(KEY, progress, NOW);

        assertThat(repository().exercise(KEY)).isEqualTo(progress);
        assertThat(repository().exercises("oc")).containsOnlyKeys("s34-a1");
        assertThat(repository().exercises("reseaux")).isEmpty();
    }

    @Test
    void knows_the_last_thing_done_in_a_subject() {
        assertThat(repository().lastActivity("oc")).isEmpty();

        repository().recordAttempt(KEY, Optional.of("s39"), Verdict.WRONG, 0, 0, NOW);
        assertThat(repository().lastActivity("oc")).contains(new LastActivity(NOW, Optional.of("s39"), false));

        repository().saveSessionFinished(new SessionKey("oc", "s39"), NOW.plusSeconds(60), Duration.ofMinutes(40), 0);
        assertThat(repository().lastActivity("oc")).contains(new LastActivity(NOW.plusSeconds(60), Optional.of("s39"), true));
    }

    @Test
    void an_answer_outside_any_session_leaves_the_last_session_to_resume() {
        repository().recordAttempt(KEY, Optional.empty(), Verdict.WRONG, 0, 0, NOW);
        assertThat(repository().lastActivity("oc")).contains(new LastActivity(NOW, Optional.empty(), false));

        repository().recordAttempt(KEY, Optional.of("s39"), Verdict.WRONG, 0, 0, NOW.plusSeconds(10));
        repository().recordAttempt(KEY, Optional.empty(), Verdict.CORRECT, 0, 3, NOW.plusSeconds(60));

        assertThat(repository().lastActivity("oc")).contains(new LastActivity(NOW.plusSeconds(10), Optional.of("s39"), false));
    }

    @Test
    void keeps_the_tracks_left_out_of_the_review() {
        SqliteReviewRepository review = new SqliteReviewRepository(SqliteDatabase.open(folder.resolve("data/state.db")));
        assertThat(review.leftOut()).isEmpty();

        review.saveLeftOut("oc", true);
        review.saveLeftOut("oc", true);
        review.saveLeftOut("ac", true);
        review.saveLeftOut("ac", false);

        assertThat(review.leftOut()).containsExactly("oc");
    }

    @Test
    void keeps_the_history_of_attempts_and_finished_sessions() {
        repository().recordAttempt(KEY, Optional.empty(), Verdict.WRONG, 0, 0, NOW);
        repository().recordAttempt(KEY, Optional.of("s34"), Verdict.CORRECT, 1.5, 3, NOW.plusSeconds(10));
        repository().saveSessionFinished(new SessionKey("oc", "s34"), NOW.plusSeconds(60), Duration.ofMinutes(40), 1);

        assertThat(repository().attemptHistory()).extracting(AttemptRecord::verdict).containsExactly(Verdict.WRONG, Verdict.CORRECT);
        assertThat(repository().attemptHistory()).extracting(AttemptRecord::points).containsExactly(0.0, 1.5);
        assertThat(repository().attemptHistory()).extracting(AttemptRecord::stars).containsExactly(0, 3);
        assertThat(repository().attemptHistory()).extracting(AttemptRecord::session).containsExactly(Optional.empty(), Optional.of("s34"));
        assertThat(repository().sessionsFinished()).containsExactly(new SessionFinishedRecord("oc", "s34", NOW.plusSeconds(60), Duration.ofMinutes(40), 1));
    }

    @Test
    void keeps_the_first_answer_in_each_session_with_its_stars() {
        repository().recordAttempt(KEY, Optional.of("s34"), Verdict.PARTLY, 0.5, 2, NOW);
        repository().recordAttempt(KEY, Optional.of("s34"), Verdict.CORRECT, 0, 3, NOW.plusSeconds(10));
        repository().recordAttempt(KEY, Optional.of("r40"), Verdict.CORRECT, 0.5, 3, NOW.plusSeconds(20));
        repository().recordAttempt(KEY, Optional.empty(), Verdict.WRONG, 0, 0, NOW.plusSeconds(30));

        assertThat(repository().firstAnswers(new SessionKey("oc", "s34"))).containsExactly(Map.entry("s34-a1", new FirstAnswer(Verdict.PARTLY, 2)));
        assertThat(repository().firstAnswers("oc")).containsOnlyKeys("s34", "r40");
        assertThat(repository().firstAnswers("reseaux")).isEmpty();
    }

    @Test
    void lists_the_sessions_finished() {
        repository().saveSessionFinished(new SessionKey("oc", "s34"), NOW, Duration.ofMinutes(48), 0);
        repository().saveSessionFinished(new SessionKey("oc", "s34"), NOW.plusSeconds(86_400), Duration.ofMinutes(30), 0);

        assertThat(repository().finishedSessions("oc")).containsExactly("s34");
    }

    @Test
    void adds_up_the_tokens_of_the_aside_day_by_day() {
        LocalDate today = LocalDate.of(2026, 12, 7);
        assertThat(repository().assistantTokens(today)).isZero();

        repository().addAssistantTokens(today, 5321);
        repository().addAssistantTokens(today, 410);
        repository().addAssistantTokens(today.plusDays(1), 12);

        assertThat(repository().assistantTokens(today)).isEqualTo(5731);
        assertThat(repository().assistantTokens(today.plusDays(1))).isEqualTo(12);
        assertThat(repository().attemptHistory()).isEmpty();
    }

    @Test
    void keeps_the_colour_of_each_track_the_last_one_saved() {
        assertThat(repository().trackColors()).isEmpty();

        repository().saveTrackColor("oc", 2);
        repository().saveTrackColor("ac", 0);
        repository().saveTrackColor("oc", 5);

        assertThat(repository().trackColors()).containsOnly(Map.entry("oc", 5), Map.entry("ac", 0));
    }
}
