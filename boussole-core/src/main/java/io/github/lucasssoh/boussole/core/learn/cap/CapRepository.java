package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Where the settings of the Heading are kept, with the progress (port). */
public interface CapRepository {

    CapSettings settings();

    /** The exam of a track (none removes it), the learner's confidence, and a pace forced for it (none: measured). */
    void saveTrack(String subject, Optional<CapExam> exam, int confidence, Optional<Double> pace);

    void saveWeek(CapWeek week);

    /** The free time of one day in place of its day of the week; none goes back to the week. */
    void saveDay(LocalDate day, Optional<List<TimeSlot>> slots);

    /** What the exam asks of a chapter, as the learner corrects the plan; none goes back to the plan. */
    void saveImportance(String subject, String chapter, Optional<ExamImportance> importance);

    Optional<CapSnapshot> snapshot(CapSnapshot.Kind kind);

    void saveSnapshot(CapSnapshot.Kind kind, CapSnapshot snapshot);

    /** The last day the learner closed the notice of a day passed without a session. */
    Optional<LocalDate> noticeClosed();

    void closeNotice(LocalDate day);
}
