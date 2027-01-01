package io.github.lucasssoh.boussole.core.learn.review;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.reward.AttemptRecord;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** When a missed question comes back, and when it leaves. */
class ReviewQueueTest {

    private static final ZoneId PARIS = ZoneId.of("Europe/Paris");

    private final List<AttemptRecord> history = new ArrayList<>();

    private void lesson(String day, Verdict verdict) {
        answer(day, verdict, Optional.of("s1"));
    }

    private void review(String day, Verdict verdict) {
        answer(day, verdict, Optional.empty());
    }

    private void answer(String day, Verdict verdict, Optional<String> session) {
        history.add(new AttemptRecord("ac", "s1-a1", session, Instant.parse(day + "T10:00:00Z"), verdict, 0, 0));
    }

    private ReviewQueue on(String day) {
        return ReviewQueue.of(history, LocalDate.parse(day), PARIS);
    }

    private ReviewCard card() {
        return on("2027-06-01").cards().getFirst();
    }

    @Test
    void a_question_right_at_once_never_enters() {
        lesson("2027-01-01", Verdict.CORRECT);

        assertThat(on("2027-06-01").cards()).isEmpty();
    }

    @Test
    void a_question_missed_or_partly_right_comes_back_seven_days_later() {
        lesson("2027-01-01", Verdict.PARTLY);

        assertThat(card().due()).isEqualTo("2027-01-08");
        assertThat(card().seen()).isFalse();
    }

    @Test
    void found_three_times_a_week_apart_it_leaves() {
        lesson("2027-01-01", Verdict.WRONG);
        review("2027-01-08", Verdict.CORRECT);
        review("2027-01-20", Verdict.CORRECT);
        assertThat(card().due()).isEqualTo("2027-01-27");
        assertThat(card().lastTime()).isTrue();

        review("2027-01-27", Verdict.CORRECT);

        assertThat(on("2027-06-01").cards()).isEmpty();
    }

    @Test
    void missed_again_it_starts_over() {
        lesson("2027-01-01", Verdict.WRONG);
        review("2027-01-08", Verdict.CORRECT);
        review("2027-01-15", Verdict.CORRECT);
        review("2027-01-22", Verdict.WRONG);

        assertThat(card().found()).isZero();
        assertThat(card().seen()).isTrue();
        assertThat(card().due()).isEqualTo("2027-01-29");
    }

    @Test
    void a_right_answer_before_its_day_changes_nothing() {
        lesson("2027-01-01", Verdict.WRONG);
        answer("2027-01-03", Verdict.CORRECT, Optional.of("s2"));

        assertThat(card().found()).isZero();
        assertThat(card().due()).isEqualTo("2027-01-08");
    }

    @Test
    void a_warmup_that_asks_it_on_its_day_counts() {
        lesson("2027-01-01", Verdict.WRONG);
        answer("2027-01-10", Verdict.CORRECT, Optional.of("s2"));

        assertThat(card().found()).isEqualTo(1);
        assertThat(on("2027-01-10").today()).as("the series of the day is not a warmup").isEmpty();
    }

    @Test
    void the_day_is_that_of_the_learner() {
        history.add(new AttemptRecord("ac", "s1-a1", Optional.of("s1"), Instant.parse("2027-01-01T23:30:00Z"), Verdict.WRONG, 0, 0));

        assertThat(card().due()).isEqualTo("2027-01-09");
    }

    @Test
    void the_answers_of_the_day_to_questions_due_are_those_of_the_series() {
        lesson("2027-01-01", Verdict.WRONG);
        review("2027-01-08", Verdict.CORRECT);

        assertThat(on("2027-01-08").today()).extracting(answer -> answer.exercise()).containsExactly("s1-a1");
        assertThat(on("2027-01-09").today()).isEmpty();
    }

    @Test
    void a_series_mixes_questions_seen_again_and_first_ones_and_the_tracks_take_turns() {
        List<ReviewCard> due = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            due.add(due("ac", "again" + i, true, i));
            due.add(due("oc", "first" + i, false, i));
        }
        due.add(due("ac", "first9", false, 9));

        assertThat(ReviewPick.of(due, 8)).extracting(card -> card.question().exercise())
                .containsExactly("again0", "first9", "again1", "first5", "again2", "first4", "again3", "first3");
        assertThat(ReviewPick.of(due.stream().filter(ReviewCard::seen).toList(), 8)).hasSize(6);
    }

    private static ReviewCard due(String subject, String id, boolean seen, int day) {
        return new ReviewCard(new ExerciseKey(subject, id), 0, seen, LocalDate.of(2027, 1, 8).plusDays(day), Instant.parse("2027-01-01T10:00:00Z").plusSeconds(86_400L * day));
    }
}
