package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * What the learner set for the Heading, kept with the progress, never in the folders of the
 * tracks: the exam of each track, the confidence and the pace forced for it, the free time of the
 * week and of particular days, and what the exam asks of a chapter when the learner corrects the plan.
 */
public record CapSettings(Map<String, CapExam> exams, Map<String, Integer> confidence, Map<String, Double> paces, CapWeek week,
        Map<LocalDate, List<TimeSlot>> days, Map<String, Map<String, ExamImportance>> importance) {

    /** A confidence the learner has not given: half sure. */
    public static final int CONFIDENCE = 50;

    /** The shortest stretch of free time worth a session. */
    static final int SHORTEST = 15;

    public CapSettings {
        exams = Map.copyOf(exams);
        confidence = Map.copyOf(confidence);
        paces = Map.copyOf(paces);
        days = Map.copyOf(days);
        importance = Map.copyOf(importance);
    }

    public static CapSettings none() {
        return new CapSettings(Map.of(), Map.of(), Map.of(), CapWeek.DEFAULT, Map.of(), Map.of());
    }

    public Optional<CapExam> exam(String subject) {
        return Optional.ofNullable(exams.get(subject));
    }

    public int confidence(String subject) {
        return confidence.getOrDefault(subject, CONFIDENCE);
    }

    public Optional<Double> pace(String subject) {
        return Optional.ofNullable(paces.get(subject));
    }

    public Optional<ExamImportance> importance(String subject, String chapter) {
        return Optional.ofNullable(importance.getOrDefault(subject, Map.of()).get(chapter));
    }

    /** The free time of a day as the learner set it: its exception, else its day of the week. */
    public List<TimeSlot> slots(LocalDate day) {
        return days.getOrDefault(day, week.slots(day.getDayOfWeek()));
    }

    /**
     * The free time still ahead on a day: today only from now, never during an exam, and without
     * stretches too short for a session.
     */
    public List<TimeSlot> free(LocalDate day, LocalDateTime now, Collection<CapExam> exams) {
        List<TimeSlot> free = new ArrayList<>();
        for (TimeSlot slot : slots(day)) {
            List<TimeSlot> pieces = new ArrayList<>(List.of(slot));
            if (day.equals(now.toLocalDate())) {
                pieces = pieces.stream().flatMap(piece -> after(piece, roundedUp(now.toLocalTime())).stream()).collect(Collectors.toCollection(ArrayList::new));
            }
            for (CapExam exam : exams) {
                if (exam.day().equals(day)) {
                    pieces = pieces.stream().flatMap(piece -> without(piece, exam.hours()).stream()).collect(Collectors.toCollection(ArrayList::new));
                }
            }
            pieces.stream().filter(piece -> piece.minutes() >= SHORTEST).forEach(free::add);
        }
        return List.copyOf(free);
    }

    private static LocalTime roundedUp(LocalTime time) {
        int minutes = time.getHour() * 60 + time.getMinute() + (time.getSecond() > 0 ? 1 : 0);
        int rounded = (minutes + 4) / 5 * 5;
        return rounded >= 24 * 60 ? LocalTime.MAX : LocalTime.of(rounded / 60, rounded % 60);
    }

    private static Optional<TimeSlot> after(TimeSlot slot, LocalTime from) {
        if (!slot.end().isAfter(from)) {
            return Optional.empty();
        }
        return Optional.of(from.isAfter(slot.start()) ? new TimeSlot(from, slot.end()) : slot);
    }

    private static List<TimeSlot> without(TimeSlot slot, TimeSlot taken) {
        if (!slot.overlaps(taken)) {
            return List.of(slot);
        }
        List<TimeSlot> left = new ArrayList<>();
        if (slot.start().isBefore(taken.start())) {
            left.add(new TimeSlot(slot.start(), taken.start()));
        }
        if (slot.end().isAfter(taken.end())) {
            left.add(new TimeSlot(taken.end(), slot.end()));
        }
        return left;
    }
}
