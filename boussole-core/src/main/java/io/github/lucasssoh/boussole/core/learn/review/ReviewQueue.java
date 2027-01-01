package io.github.lucasssoh.boussole.core.learn.review;

import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.reward.AttemptRecord;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The questions to ask again, read from the history of answers. A question not got right comes
 * back {@link #DAYS} days later. Found again {@link #TIMES} times, each at least that long after
 * the one before, it leaves; missed again, it starts over. A right answer before its day, in a
 * warmup or a replay, changes nothing: what was just seen proves little. {@code today}: the answers
 * of the day, outside any session, to questions that were due.
 */
record ReviewQueue(List<ReviewCard> cards, List<AttemptRecord> today) {

    static final int DAYS = 7;
    static final int TIMES = 3;

    /** {@code history}: every attempt, oldest first; {@code day}: today, in {@code zone}. */
    static ReviewQueue of(List<AttemptRecord> history, LocalDate day, ZoneId zone) {
        Map<ExerciseKey, ReviewCard> waiting = new LinkedHashMap<>();
        List<AttemptRecord> today = new ArrayList<>();
        for (AttemptRecord attempt : history) {
            ExerciseKey question = new ExerciseKey(attempt.subject(), attempt.exercise());
            LocalDate on = attempt.at().atZone(zone).toLocalDate();
            ReviewCard before = waiting.get(question);
            boolean due = before != null && !on.isBefore(before.due());
            if (due && on.equals(day) && attempt.session().isEmpty()) {
                today.add(attempt);
            }
            if (attempt.verdict() != Verdict.CORRECT) {
                waiting.put(question, new ReviewCard(question, 0, due || (before != null && before.seen()), on.plusDays(DAYS), attempt.at()));
            } else if (due && before.lastTime()) {
                waiting.remove(question);
            } else if (due) {
                waiting.put(question, new ReviewCard(question, before.found() + 1, true, on.plusDays(DAYS), before.missed()));
            }
        }
        return new ReviewQueue(List.copyOf(waiting.values()), List.copyOf(today));
    }
}
