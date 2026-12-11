package io.github.lucasssoh.boussole.adapters.progress;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.core.learn.cap.CapExam;
import io.github.lucasssoh.boussole.core.learn.cap.CapSettings;
import io.github.lucasssoh.boussole.core.learn.cap.CapSnapshot;
import io.github.lucasssoh.boussole.core.learn.cap.CapWeek;
import io.github.lucasssoh.boussole.core.learn.cap.TimeSlot;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.nio.file.Path;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class SqliteCapRepositoryTest {

    private static final LocalDate DAY = LocalDate.of(2026, 12, 14);
    private static final CapExam EXAM = new CapExam(DAY, LocalTime.of(8, 0), LocalTime.of(10, 0));

    @TempDir
    Path folder;

    private SqliteCapRepository repository() {
        return new SqliteCapRepository(SqliteDatabase.open(folder.resolve("data/state.db")));
    }

    @Test
    void starts_with_the_default_week_and_nothing_else() {
        CapSettings settings = repository().settings();

        assertThat(settings.week()).isEqualTo(CapWeek.DEFAULT);
        assertThat(settings.exams()).isEmpty();
        assertThat(settings.confidence("ac")).isEqualTo(CapSettings.CONFIDENCE);
        assertThat(repository().snapshot(CapSnapshot.Kind.LATEST)).isEmpty();
        assertThat(repository().noticeClosed()).isEmpty();
    }

    @Test
    void keeps_the_exam_the_confidence_and_the_pace_of_a_track_and_removes_them() {
        repository().saveTrack("ac", Optional.of(EXAM), 20, Optional.of(1.5));
        assertThat(repository().settings().exam("ac")).contains(EXAM);
        assertThat(repository().settings().confidence("ac")).isEqualTo(20);
        assertThat(repository().settings().pace("ac")).contains(1.5);

        repository().saveTrack("ac", Optional.empty(), 60, Optional.empty());
        assertThat(repository().settings().exam("ac")).isEmpty();
        assertThat(repository().settings().confidence("ac")).isEqualTo(60);
        assertThat(repository().settings().pace("ac")).isEmpty();
    }

    @Test
    void keeps_the_free_time_of_the_week_and_of_particular_days() {
        TimeSlot morning = new TimeSlot(LocalTime.of(9, 0), LocalTime.of(12, 0));
        repository().saveWeek(new CapWeek(Map.of(DayOfWeek.SATURDAY, List.of(morning))));
        repository().saveDay(DAY, Optional.of(List.of()));

        CapSettings settings = repository().settings();
        assertThat(settings.week().slots(DayOfWeek.SATURDAY)).containsExactly(morning);
        assertThat(settings.week().slots(DayOfWeek.MONDAY)).isEmpty();
        assertThat(settings.slots(DAY)).isEmpty();

        repository().saveDay(DAY, Optional.empty());
        assertThat(repository().settings().days()).isEmpty();
    }

    @Test
    void keeps_what_the_learner_says_the_exam_asks_of_a_chapter() {
        repository().saveImportance("ac", "arrondi", Optional.of(ExamImportance.NONE));
        assertThat(repository().settings().importance("ac", "arrondi")).contains(ExamImportance.NONE);

        repository().saveImportance("ac", "arrondi", Optional.empty());
        assertThat(repository().settings().importance("ac", "arrondi")).isEmpty();
    }

    @Test
    void keeps_each_plan_in_its_order_and_the_day_the_notice_was_closed() {
        Map<SessionKey, LocalDate> planned = new LinkedHashMap<>();
        planned.put(new SessionKey("ac", "s22"), DAY);
        planned.put(new SessionKey("ac", "s21"), DAY);
        repository().saveSnapshot(CapSnapshot.Kind.LATEST, new CapSnapshot(DAY, planned));
        repository().saveSnapshot(CapSnapshot.Kind.LATEST, new CapSnapshot(DAY, planned));
        repository().closeNotice(DAY);

        assertThat(repository().snapshot(CapSnapshot.Kind.LATEST)).hasValueSatisfying(snapshot -> {
            assertThat(snapshot.made()).isEqualTo(DAY);
            assertThat(snapshot.planned().keySet()).extracting(SessionKey::session).containsExactly("s22", "s21");
        });
        assertThat(repository().snapshot(CapSnapshot.Kind.PREVIOUS)).isEmpty();
        assertThat(repository().noticeClosed()).contains(DAY);
    }
}
