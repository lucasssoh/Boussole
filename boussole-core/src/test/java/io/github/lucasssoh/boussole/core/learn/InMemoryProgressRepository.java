package io.github.lucasssoh.boussole.core.learn;

import io.github.lucasssoh.boussole.core.learn.reward.SessionFinishedRecord;
import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.progress.LastActivity;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import io.github.lucasssoh.boussole.core.learn.reward.AttemptRecord;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

public final class InMemoryProgressRepository implements ProgressRepository {

    private final Map<ExerciseKey, ExerciseProgress> exercises = new HashMap<>();
    private final Set<SessionKey> finished = new HashSet<>();
    private final Map<String, LastActivity> last = new HashMap<>();
    private final List<AttemptRecord> history = new ArrayList<>();
    private final List<SessionFinishedRecord> finishedAt = new ArrayList<>();
    private final Map<SessionKey, Map<String, FirstAnswer>> firstInSession = new HashMap<>();
    private final Map<LocalDate, Long> assistantTokens = new HashMap<>();
    private final Map<String, Integer> trackColors = new HashMap<>();

    @Override
    public ExerciseProgress exercise(ExerciseKey key) {
        return exercises.getOrDefault(key, ExerciseProgress.NONE);
    }

    @Override
    public Map<String, ExerciseProgress> exercises(String subject) {
        return exercises.entrySet().stream()
                .filter(entry -> entry.getKey().subject().equals(subject))
                .collect(Collectors.toMap(entry -> entry.getKey().exercise(), Map.Entry::getValue));
    }

    @Override
    public void saveExercise(ExerciseKey key, ExerciseProgress progress, Instant at) {
        exercises.put(key, progress);
    }

    @Override
    public void saveSessionFinished(SessionKey key, Instant at, Duration spent, double bonus) {
        finished.add(key);
        last.put(key.subject(), new LastActivity(at, Optional.of(key.session()), true));
        finishedAt.add(new SessionFinishedRecord(key.subject(), key.session(), at, spent, bonus));
    }

    @Override
    public void recordAttempt(ExerciseKey key, Optional<String> session, Verdict verdict, double points, int stars, Instant at) {
        if (session.isPresent() || last.get(key.subject()) == null || last.get(key.subject()).session().isEmpty()) {
            last.put(key.subject(), new LastActivity(at, session, false));
        }
        history.add(new AttemptRecord(key.subject(), key.exercise(), session, at, verdict, points, stars));
        session.ifPresent(id -> firstInSession.computeIfAbsent(new SessionKey(key.subject(), id), unused -> new HashMap<>())
                .putIfAbsent(key.exercise(), new FirstAnswer(verdict, stars)));
    }

    @Override
    public Map<String, Map<String, FirstAnswer>> firstAnswers(String subject) {
        return firstInSession.entrySet().stream()
                .filter(entry -> entry.getKey().subject().equals(subject))
                .collect(Collectors.toMap(entry -> entry.getKey().session(), entry -> Map.copyOf(entry.getValue())));
    }

    @Override
    public List<AttemptRecord> attemptHistory() {
        return List.copyOf(history);
    }

    @Override
    public List<SessionFinishedRecord> sessionsFinished() {
        return List.copyOf(finishedAt);
    }

    @Override
    public Optional<LastActivity> lastActivity(String subject) {
        return Optional.ofNullable(last.get(subject));
    }

    @Override
    public Set<String> finishedSessions(String subject) {
        return finished.stream().filter(key -> key.subject().equals(subject)).map(SessionKey::session).collect(Collectors.toSet());
    }

    @Override
    public long assistantTokens(LocalDate day) {
        return assistantTokens.getOrDefault(day, 0L);
    }

    @Override
    public void addAssistantTokens(LocalDate day, long tokens) {
        assistantTokens.merge(day, tokens, Long::sum);
    }

    @Override
    public Map<String, Integer> trackColors() {
        return Map.copyOf(trackColors);
    }

    @Override
    public void saveTrackColor(String subject, int color) {
        trackColors.put(subject, color);
    }
}
