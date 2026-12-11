package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public final class InMemoryCapRepository implements CapRepository {

    private final Map<String, CapExam> exams = new HashMap<>();
    private final Map<String, Integer> confidence = new HashMap<>();
    private final Map<String, Double> paces = new HashMap<>();
    private CapWeek week = CapWeek.DEFAULT;
    private final Map<LocalDate, List<TimeSlot>> days = new HashMap<>();
    private final Map<String, Map<String, ExamImportance>> importance = new HashMap<>();
    private final Map<CapSnapshot.Kind, CapSnapshot> snapshots = new EnumMap<>(CapSnapshot.Kind.class);
    private LocalDate closed;

    @Override
    public CapSettings settings() {
        return new CapSettings(exams, confidence, paces, week, days, importance);
    }

    @Override
    public void saveTrack(String subject, Optional<CapExam> exam, int confidence, Optional<Double> pace) {
        exam.ifPresentOrElse(found -> exams.put(subject, found), () -> exams.remove(subject));
        this.confidence.put(subject, confidence);
        pace.ifPresentOrElse(found -> paces.put(subject, found), () -> paces.remove(subject));
    }

    @Override
    public void saveWeek(CapWeek week) {
        this.week = week;
    }

    @Override
    public void saveDay(LocalDate day, Optional<List<TimeSlot>> slots) {
        slots.ifPresentOrElse(found -> days.put(day, found), () -> days.remove(day));
    }

    @Override
    public void saveImportance(String subject, String chapter, Optional<ExamImportance> importance) {
        Map<String, ExamImportance> chapters = this.importance.computeIfAbsent(subject, unused -> new HashMap<>());
        importance.ifPresentOrElse(found -> chapters.put(chapter, found), () -> chapters.remove(chapter));
    }

    @Override
    public Optional<CapSnapshot> snapshot(CapSnapshot.Kind kind) {
        return Optional.ofNullable(snapshots.get(kind));
    }

    @Override
    public void saveSnapshot(CapSnapshot.Kind kind, CapSnapshot snapshot) {
        snapshots.put(kind, snapshot);
    }

    @Override
    public Optional<LocalDate> noticeClosed() {
        return Optional.ofNullable(closed);
    }

    @Override
    public void closeNotice(LocalDate day) {
        closed = day;
    }
}
