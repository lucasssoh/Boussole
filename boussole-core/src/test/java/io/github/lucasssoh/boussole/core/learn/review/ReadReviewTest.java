package io.github.lucasssoh.boussole.core.learn.review;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.CourseQuestions;
import io.github.lucasssoh.boussole.core.learn.ExampleContentRepository;
import io.github.lucasssoh.boussole.core.learn.ForgetAnswer;
import io.github.lucasssoh.boussole.core.learn.InMemoryProgressRepository;
import io.github.lucasssoh.boussole.core.learn.LearningRuleException;
import io.github.lucasssoh.boussole.core.learn.OpenCourse;
import io.github.lucasssoh.boussole.core.learn.SubmitAttempt;
import io.github.lucasssoh.boussole.core.learn.check.ChoicesResponse;
import io.github.lucasssoh.boussole.core.learn.check.LearnerResponse;
import io.github.lucasssoh.boussole.core.learn.check.ValueResponse;
import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.reward.RewardedSubjects;
import io.github.lucasssoh.boussole.format.model.CourseSession;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** The review of the day, on the example subject. */
class ReadReviewTest {

    private static final ExerciseKey MAC_BITS = new ExerciseKey("reseaux", "s11-a1");
    private static final ExerciseKey CIRCUIT = new ExerciseKey("reseaux", "s11-a2");

    private final ContentRepository content = new ExampleContentRepository();
    private final InMemoryProgressRepository progress = new InMemoryProgressRepository();
    private final Set<String> leftOut = new HashSet<>();
    private final ReviewRepository review = new ReviewRepository() {
        @Override
        public Set<String> leftOut() {
            return Set.copyOf(leftOut);
        }

        @Override
        public void saveLeftOut(String subject, boolean left) {
            if (left) {
                leftOut.add(subject);
            } else {
                leftOut.remove(subject);
            }
        }
    };

    private static Clock on(String day) {
        return Clock.fixed(Instant.parse(day + "T10:00:00Z"), ZoneOffset.UTC);
    }

    private Review read(String day) {
        return new ReadReview(content, progress, review, RewardedSubjects.all(), on(day)).read(Optional.empty(), false);
    }

    private void missed(ExerciseKey key) {
        Instant at = Instant.parse("2027-01-01T10:00:00Z");
        progress.saveExercise(key, progress.exercise(key).withAttempt(Verdict.WRONG), at);
        progress.recordAttempt(key, Optional.of("s11"), Verdict.WRONG, 0, 0, at);
    }

    private static List<String> ids(List<ReviewQuestion> questions) {
        return questions.stream().map(ReviewQuestion::id).toList();
    }

    private double answer(String day, ExerciseKey key, LearnerResponse response, Optional<String> session) {
        return new SubmitAttempt(content, progress, RewardedSubjects.all(), on(day)).submit(key, response, session, Optional.empty()).pointsGained();
    }

    @Test
    void nothing_is_due_before_a_week_then_the_missed_question_is() {
        answer("2027-01-01", MAC_BITS, new ValueResponse("6"), Optional.of("s11"));

        assertThat(read("2027-01-07").left()).isEmpty();
        assertThat(read("2027-01-07").nextDay()).contains(LocalDate.of(2027, 1, 8));
        assertThat(read("2027-01-08").left()).extracting(ReviewQuestion::id).containsExactly("s11-a1");
        assertThat(read("2027-01-08").left().getFirst().session().entry().id()).isEqualTo("s11");
        assertThat(read("2027-01-08").returns()).isEqualTo("2027-01-15");
    }

    @Test
    void an_answer_of_the_review_earns_nothing_and_leaves_the_session_to_resume_in_place() {
        answer("2027-01-01", MAC_BITS, new ValueResponse("6"), Optional.of("s11"));

        assertThat(answer("2027-01-08", MAC_BITS, new ValueResponse("48"), Optional.empty())).isZero();

        Review after = read("2027-01-08");
        assertThat(after.left()).isEmpty();
        assertThat(after.answered()).extracting(ReviewedQuestion::verdict).containsExactly(Verdict.CORRECT);
        assertThat(after.answered()).extracting(ReviewedQuestion::stars).containsExactly(3);
        assertThat(progress.lastActivity("reseaux").orElseThrow().session()).contains("s11");
        assertThat(progress.lastActivity("reseaux").orElseThrow().at()).isEqualTo("2027-01-01T10:00:00Z");
        assertThat(new OpenCourse(content, progress).open("reseaux", Optional.empty()).resume()).contains("s11");
    }

    @Test
    void the_series_stays_the_same_while_it_is_answered() {
        CourseSession session = content.courses().getFirst().sessions().getFirst();
        session.session().blocks().forEach(block -> CourseQuestions.id(block).ifPresent(id -> missed(new ExerciseKey("reseaux", id))));
        List<String> series = ids(read("2027-01-08").left());
        assertThat(series).hasSizeGreaterThan(2);

        new ForgetAnswer(content, progress, on("2027-01-08")).forget(new ExerciseKey("reseaux", series.getFirst()));

        assertThat(read("2027-01-08").answered()).extracting(answer -> answer.question().id()).containsExactly(series.getFirst());
        assertThat(ids(read("2027-01-08").left())).isEqualTo(series.subList(1, series.size()));
    }

    @Test
    void no_longer_knowing_shows_the_answer_and_starts_the_question_over() {
        ForgetAnswer forget = new ForgetAnswer(content, progress, on("2027-01-08"));
        assertThatThrownBy(() -> forget.forget(MAC_BITS)).isInstanceOf(LearningRuleException.class);
        answer("2027-01-01", MAC_BITS, new ValueResponse("6"), Optional.of("s11"));

        assertThat(forget.forget(MAC_BITS).result().verdict()).isEqualTo(Verdict.WRONG);

        assertThat(read("2027-01-08").answered()).extracting(ReviewedQuestion::verdict).containsExactly(Verdict.WRONG);
        assertThat(read("2027-01-15").left()).extracting(ReviewQuestion::id).containsExactly("s11-a1");
    }

    @Test
    void a_track_left_out_asks_nothing_and_finds_its_questions_when_it_comes_back() {
        answer("2027-01-01", MAC_BITS, new ValueResponse("6"), Optional.of("s11"));
        answer("2027-01-01", CIRCUIT, new ChoicesResponse(Set.of(0)), Optional.of("s11"));
        ChooseReviewedTracks choose = new ChooseReviewedTracks(review);

        choose.choose("reseaux", false);
        assertThat(read("2027-01-08").left()).isEmpty();
        assertThat(read("2027-01-08").tracks()).extracting(ReviewTrack::leftOut).containsExactly(true);

        choose.choose("reseaux", true);
        assertThat(read("2027-01-08").left()).hasSize(2);
    }

    @Test
    void the_tracks_built_into_boussole_are_never_asked_again() {
        answer("2027-01-01", MAC_BITS, new ValueResponse("6"), Optional.of("s11"));

        Review built = new ReadReview(content, progress, review, RewardedSubjects.allBut("reseaux"), on("2027-01-08")).read(Optional.empty(), false);

        assertThat(built.left()).isEmpty();
        assertThat(built.tracks()).isEmpty();
    }
}
