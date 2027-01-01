package io.github.lucasssoh.boussole.core.learn.review;

import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.CourseQuestions;
import io.github.lucasssoh.boussole.core.learn.CourseVersions;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.reward.AttemptRecord;
import io.github.lucasssoh.boussole.core.learn.reward.RewardedSubjects;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.CourseSession;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseType;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.QuestionTimeEstimator;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The questions the learner did not get right, asked again a few at a time: one series of
 * {@link #SIZE} a day, more when they ask for it. Left out: the hooks, guessed before the lesson;
 * the questions of more than {@link #LONGEST} minutes, which would take the whole series; the
 * tracks built into Boussole, and those the learner took out.
 */
public final class ReadReview {

    public static final int SIZE = 8;
    static final double LONGEST = 5;

    private final ContentRepository content;
    private final ProgressRepository progress;
    private final ReviewRepository review;
    private final RewardedSubjects rewarded;
    private final Clock clock;

    public ReadReview(ContentRepository content, ProgressRepository progress, ReviewRepository review, RewardedSubjects rewarded, Clock clock) {
        this.content = content;
        this.progress = progress;
        this.review = review;
        this.rewarded = rewarded;
        this.clock = clock;
    }

    /** {@code another}: the series of the day is done, and the learner asks for one more. */
    public Review read(Optional<String> language, boolean another) {
        LocalDate today = LocalDate.now(clock);
        List<AttemptRecord> history = progress.attemptHistory();
        ReviewQueue queue = ReviewQueue.of(history, today, clock.getZone());
        Map<String, Course> courses = courses(language);
        Map<ExerciseKey, ReviewQuestion> questions = questions(courses);
        Set<String> leftOut = review.leftOut();
        Predicate<ReviewCard> kept = card -> questions.containsKey(card.question()) && !leftOut.contains(card.question().subject());

        List<ReviewCard> due = due(queue, today).filter(kept).toList();
        List<AttemptRecord> answers = queue.today().stream().filter(answer -> questions.containsKey(key(answer))).toList();
        boolean between = answers.size() % SIZE == 0;
        boolean begins = answers.isEmpty() || (between && another && !due.isEmpty());
        List<AttemptRecord> series = begins ? List.of() : answers.subList((answers.size() - 1) / SIZE * SIZE, answers.size());
        int room = begins ? SIZE : between ? 0 : SIZE - series.size();

        // The series is chosen as if none of it was answered yet: it stays the same until it is done.
        List<AttemptRecord> before = history.stream().filter(attempt -> !series.contains(attempt)).toList();
        List<ReviewCard> chosen = ReviewPick.of(due(ReviewQueue.of(before, today, clock.getZone()), today).filter(kept).toList(), SIZE);
        Map<ExerciseKey, ReviewCard> waiting = due.stream().collect(Collectors.toMap(ReviewCard::question, Function.identity()));
        List<ReviewQuestion> left = chosen.stream()
                .map(card -> waiting.get(card.question()))
                .filter(Objects::nonNull)
                .limit(room)
                .map(card -> questions.get(card.question()).withLastTime(card.lastTime()))
                .toList();

        return new Review(
                series.stream().map(answer -> new ReviewedQuestion(questions.get(key(answer)), answer.verdict(), answer.stars())).toList(),
                left,
                due.size() > left.size(),
                today.plusDays(ReviewQueue.DAYS),
                due.isEmpty() ? queue.cards().stream().filter(kept).map(ReviewCard::due).min(LocalDate::compareTo) : Optional.empty(),
                tracks(courses, queue.cards().stream().map(ReviewCard::question).filter(questions::containsKey).map(ExerciseKey::subject).collect(Collectors.toSet()), leftOut));
    }

    private static Stream<ReviewCard> due(ReviewQueue queue, LocalDate today) {
        return queue.cards().stream().filter(card -> !card.due().isAfter(today));
    }

    private static ExerciseKey key(AttemptRecord answer) {
        return new ExerciseKey(answer.subject(), answer.exercise());
    }

    /** Each track once, in the language asked for when it has it. */
    private Map<String, Course> courses(Optional<String> language) {
        Map<String, List<Course>> versions = content.courses().stream()
                .filter(course -> rewarded.rewards(course.subject().id()))
                .collect(Collectors.groupingBy(course -> course.subject().id(), LinkedHashMap::new, Collectors.toList()));
        Map<String, Course> courses = new LinkedHashMap<>();
        versions.forEach((subject, found) -> courses.put(subject, CourseVersions.pick(found, language)));
        return courses;
    }

    /** Every question the review may ask, in the session that holds it. */
    private static Map<ExerciseKey, ReviewQuestion> questions(Map<String, Course> courses) {
        Map<ExerciseKey, ReviewQuestion> questions = new HashMap<>();
        courses.forEach((subject, course) -> {
            for (CourseSession session : course.sessions()) {
                session.session().blocks().forEach(block -> CourseQuestions.id(block).ifPresent(id ->
                        minutes(block).ifPresent(minutes -> questions.putIfAbsent(new ExerciseKey(subject, id),
                                new ReviewQuestion(course, session, id, block, minutes, false)))));
            }
        });
        return questions;
    }

    /** The time of a question, empty for one the review never asks. */
    private static Optional<Double> minutes(Block block) {
        Optional<Double> minutes = switch (block) {
            case McqBlock mcq when !mcq.hook() -> Optional.of(QuestionTimeEstimator.minutes(mcq));
            case ExerciseBlock exercise when !exercise.hook() && (exercise.type() == ExerciseType.FREE || exercise.answer().isPresent()) ->
                    Optional.of(QuestionTimeEstimator.minutes(exercise));
            default -> Optional.empty();
        };
        return minutes.filter(time -> time <= LONGEST);
    }

    private static List<ReviewTrack> tracks(Map<String, Course> courses, Set<String> waiting, Set<String> leftOut) {
        return courses.entrySet().stream()
                .filter(track -> waiting.contains(track.getKey()))
                .map(track -> new ReviewTrack(track.getValue(), leftOut.contains(track.getKey())))
                .toList();
    }
}
