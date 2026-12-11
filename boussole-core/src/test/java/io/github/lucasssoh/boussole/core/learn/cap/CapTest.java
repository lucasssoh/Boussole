package io.github.lucasssoh.boussole.core.learn.cap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.InMemoryProgressRepository;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.core.learn.reward.RewardedSubjects;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.nio.file.Path;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The Heading: a plan of the sessions of each track, day by day, until its exam. */
class CapTest {

    /** A Tuesday. */
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 8);
    private static final TimeSlot EVENING = new TimeSlot(LocalTime.of(19, 0), LocalTime.of(22, 0));

    @TempDir
    Path dir;

    private final List<Course> courses = new ArrayList<>();
    private final ContentRepository content = () -> courses;
    private final InMemoryProgressRepository progress = new InMemoryProgressRepository();
    private final InMemoryCapRepository cap = new InMemoryCapRepository();

    private Cap read(LocalDateTime now) {
        return new ReadCap(content, progress, cap, RewardedSubjects.all(), Clock.fixed(now.toInstant(ZoneOffset.UTC), ZoneOffset.UTC))
                .read(Optional.empty());
    }

    private Cap readThisMorning() {
        return read(TODAY.atTime(8, 0));
    }

    private void everyEvening(TimeSlot slot) {
        Map<DayOfWeek, List<TimeSlot>> days = new java.util.EnumMap<>(DayOfWeek.class);
        for (DayOfWeek day : DayOfWeek.values()) {
            days.put(day, List.of(slot));
        }
        new ChangeCapWeek(cap).change(new CapWeek(days));
    }

    private void exam(String subject, LocalDate day, int confidence) {
        new ChangeCapTrack(cap).change(subject, Optional.of(new CapExam(day, LocalTime.of(8, 0), LocalTime.of(10, 0))), confidence, Optional.empty());
    }

    private static List<String> sessionsOf(CapDay day) {
        return day.items().stream().map(item -> item.session().subject() + "." + item.session().id()).toList();
    }

    @Test
    void without_an_exam_date_it_only_gives_its_settings() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "").session("s1", "lesson", 60, "").read());

        Cap read = readThisMorning();

        assertThat(read.active()).isFalse();
        assertThat(read.days()).isEmpty();
        assertThat(read.settings()).singleElement().satisfies(track -> {
            assertThat(track.subject()).isEqualTo("ac");
            assertThat(track.exam()).isEmpty();
            assertThat(track.confidence()).isEqualTo(CapSettings.CONFIDENCE);
        });
    }

    @Test
    void the_trunk_comes_first_with_what_it_needs_and_never_before_it() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "")
                .session("s1", "lesson", 50, "")
                .session("s2", "lesson", 50, "")
                .session("s3", "lesson", 50, "key", "s2")
                .read());
        everyEvening(EVENING);
        exam("ac", TODAY.plusDays(3), 50);

        Cap read = readThisMorning();

        assertThat(read.active()).isTrue();
        assertThat(read.days()).extracting(CapDay::day).containsExactly(TODAY, TODAY.plusDays(1), TODAY.plusDays(2), TODAY.plusDays(3));
        // Under three lessons measured, a lesson counts a fifth more: 50 minutes take 60.
        assertThat(read.days().getFirst().items()).extracting(item -> item.session().minutes()).containsOnly(60);
        assertThat(sessionsOf(read.days().getFirst())).containsExactly("ac.s2", "ac.s3", "ac.s1");
        assertThat(read.days().getFirst().items()).extracting(CapItem::start)
                .containsExactly(LocalTime.of(19, 0), LocalTime.of(20, 0), LocalTime.of(21, 0));
        assertThat(read.days().getFirst().items().getFirst().session().opens()).contains("Séance s3");
        assertThat(read.tracks()).singleElement().satisfies(track -> {
            assertThat(track.trunkPlaced()).isEqualTo(2);
            assertThat(track.trunkLeft()).isEqualTo(2);
            assertThat(track.shortfall()).isZero();
        });
        assertThat(read.days().getLast().exams()).containsExactly("ac");
    }

    @Test
    void the_track_whose_exam_is_closest_and_the_learner_least_sure_of_goes_first() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "key").session("s1", "lesson", 50, "").read());
        courses.add(TrackFolder.in(dir, "oc").chapter("c1", "key").session("s1", "lesson", 50, "").read());
        everyEvening(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(20, 0)));
        exam("ac", TODAY.plusDays(2), 20);
        exam("oc", TODAY.plusDays(2), 90);

        Cap read = readThisMorning();

        assertThat(sessionsOf(read.days().get(0))).containsExactly("ac.s1");
        assertThat(sessionsOf(read.days().get(1))).containsExactly("oc.s1");
    }

    @Test
    void a_track_on_its_last_day_before_its_exam_goes_first_however_sure_the_learner_is() {
        courses.add(TrackFolder.in(dir, "oc").chapter("c1", "key").session("s1", "lesson", 50, "").read());
        courses.add(TrackFolder.in(dir, "acl").chapter("c1", "key").session("s1", "lesson", 50, "").read());
        everyEvening(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(20, 0)));
        exam("oc", TODAY.plusDays(1), 90);
        exam("acl", TODAY.plusDays(2), 50);

        Cap read = readThisMorning();

        assertThat(sessionsOf(read.days().get(0))).containsExactly("oc.s1");
        assertThat(sessionsOf(read.days().get(1))).containsExactly("acl.s1");
    }

    @Test
    void the_essential_sessions_of_a_track_pass_before_the_useful_ones_of_another_waiting_for_its_mock_exam() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "useful").session("s1", "lesson", 50, "")
                .chapter("c2", "key").session("e1", "exam", 60, "").read());
        courses.add(TrackFolder.in(dir, "oc").chapter("c1", "key").session("s1", "lesson", 50, "").read());
        everyEvening(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(20, 0)));
        exam("ac", TODAY.plusDays(3), 10);
        exam("oc", TODAY.plusDays(4), 90);

        Cap read = readThisMorning();

        assertThat(sessionsOf(read.days().get(0))).containsExactly("oc.s1");
        assertThat(sessionsOf(read.days().get(1))).containsExactly("ac.s1");
        assertThat(sessionsOf(read.days().get(2))).containsExactly("ac.e1");
    }

    @Test
    void what_does_not_fit_is_left_for_later_with_its_shortfall_and_time_to_add() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "key")
                .session("s1", "lesson", 50, "")
                .session("s2", "lesson", 50, "")
                .session("s3", "lesson", 50, "")
                .read());
        everyEvening(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(20, 0)));
        exam("ac", TODAY.plusDays(2), 50);

        Cap read = readThisMorning();

        assertThat(read.tracks().getFirst().trunkPlaced()).isEqualTo(2);
        assertThat(read.tracks().getFirst().shortfall()).isEqualTo(60);
        assertThat(read.later().getFirst().sessions()).extracting(CapSession::id).containsExactly("s3");
        assertThat(read.offer()).hasValueSatisfying(offer -> {
            assertThat(offer.session().id()).isEqualTo("s3");
            assertThat(offer.day()).isEqualTo(TODAY.plusDays(1));
            assertThat(offer.slot()).isEqualTo(new TimeSlot(LocalTime.of(20, 0), LocalTime.of(21, 0)));
        });

        new ChangeCapDay(cap).change(TODAY.plusDays(1), Optional.of(List.of(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(21, 0)))));
        assertThat(readThisMorning().tracks().getFirst().shortfall()).isZero();
    }

    @Test
    void the_final_mock_exam_waits_for_the_day_before_the_exam() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "key")
                .session("s1", "lesson", 50, "")
                .session("e1", "exam", 60, "")
                .read());
        everyEvening(EVENING);
        exam("ac", TODAY.plusDays(3), 50);

        Cap read = readThisMorning();

        assertThat(sessionsOf(read.days().get(0))).containsExactly("ac.s1");
        assertThat(sessionsOf(read.days().get(2))).containsExactly("ac.e1");
        assertThat(read.days().get(2).items().getFirst().session().minutes()).isEqualTo(60);
    }

    @Test
    void lessons_take_the_measured_pace_of_the_track() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "")
                .session("s1", "lesson", 30, "").session("s2", "lesson", 30, "").session("s3", "lesson", 30, "")
                .session("s4", "lesson", 30, "").session("r1", "review", 20, "")
                .read());
        for (String done : List.of("s1", "s2", "s3")) {
            progress.saveSessionFinished(new SessionKey("ac", done), TODAY.minusDays(5).atTime(20, 0).toInstant(ZoneOffset.UTC), Duration.ofMinutes(60), 0);
        }
        everyEvening(EVENING);
        exam("ac", TODAY.plusDays(2), 50);

        Cap read = readThisMorning();

        assertThat(read.tracks().getFirst().pace()).isEqualTo(new TrackPace(2.0, 3, false));
        assertThat(read.days().getFirst().items()).extracting(item -> item.session().id() + ":" + item.session().minutes())
                .containsExactly("s4:60", "r1:20");
    }

    @Test
    void today_counts_from_now_and_no_session_goes_during_an_exam() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "key").session("s1", "lesson", 50, "").read());
        everyEvening(EVENING);
        exam("ac", TODAY.plusDays(1), 50);

        Cap read = read(TODAY.atTime(20, 2));

        assertThat(read.days().getFirst().free()).containsExactly(new TimeSlot(LocalTime.of(20, 5), LocalTime.of(22, 0)));
        assertThat(read.days().getFirst().items().getFirst().start()).isEqualTo(LocalTime.of(20, 5));
        CapSettings settings = cap.settings();
        CapExam exam = new CapExam(TODAY, LocalTime.of(20, 0), LocalTime.of(21, 0));
        assertThat(settings.free(TODAY, TODAY.atTime(8, 0), List.of(exam)))
                .containsExactly(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(20, 0)), new TimeSlot(LocalTime.of(21, 0), LocalTime.of(22, 0)));
    }

    @Test
    void chapters_the_exam_does_not_ask_wait_until_after_it_unless_the_learner_says_otherwise() {
        courses.add(TrackFolder.in(dir, "ac")
                .chapter("c1", "key").session("s1", "lesson", 50, "")
                .chapter("c2", "none").session("s2", "lesson", 50, "")
                .read());
        everyEvening(EVENING);
        exam("ac", TODAY.plusDays(2), 50);

        Cap read = readThisMorning();
        assertThat(sessionsOf(read.days().getFirst())).containsExactly("ac.s1");
        assertThat(read.later().getFirst().outOfExam()).containsExactly(new CapLater.OutOfExam("Chapitre c2", 1));
        assertThat(read.settings().getFirst().chapters()).extracting(CapTrackSettings.Chapter::planned)
                .containsExactly(ExamImportance.KEY, ExamImportance.NONE);

        new ChangeExamImportance(cap).change("ac", "c2", Optional.of(ExamImportance.USEFUL));
        Cap corrected = readThisMorning();
        assertThat(sessionsOf(corrected.days().getFirst())).containsExactly("ac.s1", "ac.s2");
        assertThat(corrected.settings().getFirst().chapters().getLast().learner()).contains(ExamImportance.USEFUL);
    }

    @Test
    void after_a_day_without_a_session_it_says_what_moved_until_a_session_is_finished() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "")
                .session("s1", "lesson", 50, "").session("s2", "lesson", 50, "").session("s3", "lesson", 50, "")
                .session("s4", "lesson", 50, "")
                .read());
        everyEvening(new TimeSlot(LocalTime.of(19, 0), LocalTime.of(21, 0)));
        exam("ac", TODAY.plusDays(2), 50);
        assertThat(readThisMorning().notice()).isEmpty();

        Cap next = read(TODAY.plusDays(1).atTime(8, 0));

        assertThat(next.notice()).hasValueSatisfying(notice -> {
            assertThat(notice.missed()).containsExactly(TODAY);
            assertThat(notice.changes()).extracting(change -> change.session().id() + ":" + change.to().map(LocalDate::toString).orElse("later"))
                    .containsExactly("s1:2026-12-09", "s2:2026-12-09", "s3:later", "s4:later");
        });
        assertThat(read(TODAY.plusDays(1).atTime(9, 0)).notice()).as("the same all day").isPresent();

        new CloseCapNotice(cap, Clock.fixed(TODAY.plusDays(1).atTime(9, 0).toInstant(ZoneOffset.UTC), ZoneOffset.UTC)).close();
        assertThat(read(TODAY.plusDays(1).atTime(9, 5)).notice()).isEmpty();
    }

    @Test
    void a_session_finished_today_closes_the_notice() {
        courses.add(TrackFolder.in(dir, "ac").chapter("c1", "").session("s1", "lesson", 50, "").session("s2", "lesson", 50, "").read());
        everyEvening(EVENING);
        exam("ac", TODAY.plusDays(3), 50);
        readThisMorning();
        progress.saveSessionFinished(new SessionKey("ac", "s1"), TODAY.plusDays(1).atTime(7, 0).toInstant(ZoneOffset.UTC), Duration.ofMinutes(50), 0);

        assertThat(read(TODAY.plusDays(1).atTime(8, 0)).notice()).isEmpty();
    }

    @Test
    void settings_that_cannot_be_are_refused() {
        ChangeCapTrack change = new ChangeCapTrack(cap);
        assertThatThrownBy(() -> change.change("ac", Optional.empty(), 120, Optional.empty())).isInstanceOf(InvalidCapSettingsException.class);
        assertThatThrownBy(() -> change.change("ac", Optional.empty(), 50, Optional.of(5.0))).isInstanceOf(InvalidCapSettingsException.class);
        assertThatThrownBy(() -> TimeSlot.parse("22:00-19:00")).isInstanceOf(InvalidCapSettingsException.class);
        assertThatThrownBy(() -> new ChangeCapDay(cap).change(TODAY,
                Optional.of(List.of(new TimeSlot(LocalTime.of(9, 0), LocalTime.of(12, 0)), new TimeSlot(LocalTime.of(11, 0), LocalTime.of(13, 0))))))
                .isInstanceOf(InvalidCapSettingsException.class);
    }
}
