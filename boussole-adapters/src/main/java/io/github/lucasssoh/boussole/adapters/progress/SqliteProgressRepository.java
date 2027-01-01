package io.github.lucasssoh.boussole.adapters.progress;

import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.core.learn.progress.LastActivity;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.core.learn.reward.AttemptRecord;
import io.github.lucasssoh.boussole.core.learn.reward.SessionFinishedRecord;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * The learner's progress in SQLite, and the history of attempts, each with the session it was given in;
 * also the tokens the Aside spent each day.
 */
public final class SqliteProgressRepository implements ProgressRepository {

    private static final String COLUMNS = "exercise, attempts, last_verdict, solved, hints_revealed";

    private final SqliteDatabase database;

    public SqliteProgressRepository(SqliteDatabase database) {
        this.database = database;
    }

    @Override
    public ExerciseProgress exercise(ExerciseKey key) {
        return query("SELECT " + COLUMNS + " FROM exercise_progress WHERE subject = ? AND exercise = ?",
                statement -> {
                    statement.setString(1, key.subject());
                    statement.setString(2, key.exercise());
                    try (ResultSet rows = statement.executeQuery()) {
                        return rows.next() ? progress(rows) : ExerciseProgress.NONE;
                    }
                });
    }

    @Override
    public Map<String, ExerciseProgress> exercises(String subject) {
        return query("SELECT " + COLUMNS + " FROM exercise_progress WHERE subject = ?", statement -> {
            statement.setString(1, subject);
            Map<String, ExerciseProgress> found = new HashMap<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    found.put(rows.getString("exercise"), progress(rows));
                }
            }
            return found;
        });
    }

    @Override
    public void saveExercise(ExerciseKey key, ExerciseProgress progress, Instant at) {
        query("""
                INSERT INTO exercise_progress (subject, exercise, attempts, last_verdict, solved, hints_revealed, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (subject, exercise) DO UPDATE SET
                    attempts = excluded.attempts, last_verdict = excluded.last_verdict, solved = excluded.solved,
                    hints_revealed = excluded.hints_revealed, updated_at = excluded.updated_at
                """, statement -> {
            statement.setString(1, key.subject());
            statement.setString(2, key.exercise());
            statement.setInt(3, progress.attempts());
            statement.setString(4, progress.lastVerdict().map(Verdict::name).orElse(null));
            statement.setInt(5, progress.solved() ? 1 : 0);
            statement.setInt(6, progress.hintsRevealed());
            statement.setString(7, at.toString());
            return statement.executeUpdate();
        });
    }

    @Override
    public void recordAttempt(ExerciseKey key, Optional<String> session, Verdict verdict, double points, int stars, Instant at) {
        query("INSERT INTO attempt (subject, exercise, session, at, verdict, points, stars) VALUES (?, ?, ?, ?, ?, ?, ?)", statement -> {
            statement.setString(1, key.subject());
            statement.setString(2, key.exercise());
            statement.setString(3, session.orElse(null));
            statement.setString(4, at.toString());
            statement.setString(5, verdict.name());
            statement.setDouble(6, points);
            statement.setInt(7, stars);
            return statement.executeUpdate();
        });
    }

    @Override
    public void saveSessionFinished(SessionKey key, Instant at, Duration spent, double bonus) {
        query("INSERT INTO session_finished (subject, session, at, spent_seconds, bonus) VALUES (?, ?, ?, ?, ?)", statement -> {
            statement.setString(1, key.subject());
            statement.setString(2, key.session());
            statement.setString(3, at.toString());
            statement.setLong(4, spent.toSeconds());
            statement.setDouble(5, bonus);
            return statement.executeUpdate();
        });
    }

    @Override
    public Set<String> finishedSessions(String subject) {
        return query("SELECT DISTINCT session FROM session_finished WHERE subject = ?", statement -> {
            statement.setString(1, subject);
            Set<String> found = new HashSet<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    found.add(rows.getString(1));
                }
            }
            return found;
        });
    }

    @Override
    public Map<String, FirstAnswer> firstAnswers(SessionKey session) {
        return query("SELECT exercise, verdict, stars FROM attempt WHERE subject = ? AND session = ? ORDER BY at, id", statement -> {
            statement.setString(1, session.subject());
            statement.setString(2, session.session());
            Map<String, FirstAnswer> found = new HashMap<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    found.putIfAbsent(rows.getString("exercise"), firstAnswer(rows));
                }
            }
            return found;
        });
    }

    @Override
    public Map<String, Map<String, FirstAnswer>> firstAnswers(String subject) {
        return query("SELECT session, exercise, verdict, stars FROM attempt WHERE subject = ? AND session IS NOT NULL ORDER BY at, id",
                statement -> {
                    statement.setString(1, subject);
                    Map<String, Map<String, FirstAnswer>> found = new HashMap<>();
                    try (ResultSet rows = statement.executeQuery()) {
                        while (rows.next()) {
                            found.computeIfAbsent(rows.getString("session"), unused -> new HashMap<>())
                                    .putIfAbsent(rows.getString("exercise"), firstAnswer(rows));
                        }
                    }
                    return found;
                });
    }

    private static FirstAnswer firstAnswer(ResultSet rows) throws SQLException {
        return new FirstAnswer(Verdict.valueOf(rows.getString("verdict")), rows.getInt("stars"));
    }

    @Override
    public List<AttemptRecord> attemptHistory() {
        return query("SELECT subject, exercise, session, at, verdict, points, stars FROM attempt ORDER BY at, id", statement -> {
            List<AttemptRecord> found = new ArrayList<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    found.add(new AttemptRecord(rows.getString("subject"), rows.getString("exercise"),
                            Optional.ofNullable(rows.getString("session")), Instant.parse(rows.getString("at")),
                            Verdict.valueOf(rows.getString("verdict")), rows.getDouble("points"), rows.getInt("stars")));
                }
            }
            return found;
        });
    }

    @Override
    public List<SessionFinishedRecord> sessionsFinished() {
        return query("SELECT subject, session, at, spent_seconds, bonus FROM session_finished ORDER BY at, id", statement -> {
            List<SessionFinishedRecord> found = new ArrayList<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    found.add(new SessionFinishedRecord(rows.getString("subject"), rows.getString("session"),
                            Instant.parse(rows.getString("at")), Duration.ofSeconds(rows.getLong("spent_seconds")), rows.getDouble("bonus")));
                }
            }
            return found;
        });
    }

    @Override
    public Optional<LastActivity> lastActivity(String subject) {
        return query("""
                SELECT at, session, finished FROM (
                    SELECT at, session, 0 AS finished FROM attempt WHERE subject = ?
                    UNION ALL
                    SELECT at, session, 1 FROM session_finished WHERE subject = ?)
                ORDER BY session IS NULL, at DESC LIMIT 1
                """, statement -> {
            statement.setString(1, subject);
            statement.setString(2, subject);
            try (ResultSet rows = statement.executeQuery()) {
                return rows.next()
                        ? Optional.of(new LastActivity(Instant.parse(rows.getString("at")),
                                Optional.ofNullable(rows.getString("session")), rows.getInt("finished") == 1))
                        : Optional.<LastActivity>empty();
            }
        });
    }

    @Override
    public long assistantTokens(LocalDate day) {
        return query("SELECT tokens FROM assistant_usage WHERE day = ?", statement -> {
            statement.setString(1, day.toString());
            try (ResultSet rows = statement.executeQuery()) {
                return rows.next() ? rows.getLong(1) : 0L;
            }
        });
    }

    @Override
    public void addAssistantTokens(LocalDate day, long tokens) {
        query("INSERT INTO assistant_usage (day, tokens) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET tokens = tokens + excluded.tokens",
                statement -> {
                    statement.setString(1, day.toString());
                    statement.setLong(2, tokens);
                    return statement.executeUpdate();
                });
    }

    @Override
    public Map<String, Integer> trackColors() {
        return query("SELECT subject, color FROM track_color", statement -> {
            Map<String, Integer> colors = new HashMap<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    colors.put(rows.getString(1), rows.getInt(2));
                }
            }
            return colors;
        });
    }

    @Override
    public void saveTrackColor(String subject, int color) {
        query("INSERT INTO track_color (subject, color) VALUES (?, ?) ON CONFLICT (subject) DO UPDATE SET color = excluded.color",
                statement -> {
                    statement.setString(1, subject);
                    statement.setInt(2, color);
                    return statement.executeUpdate();
                });
    }

    private static ExerciseProgress progress(ResultSet row) throws SQLException {
        return new ExerciseProgress(
                row.getInt("attempts"),
                Optional.ofNullable(row.getString("last_verdict")).map(Verdict::valueOf),
                row.getInt("solved") == 1,
                row.getInt("hints_revealed"));
    }

    private <T> T query(String sql, StatementWork<T> work) {
        try (Connection connection = database.connect(); PreparedStatement statement = connection.prepareStatement(sql)) {
            return work.run(statement);
        } catch (SQLException e) {
            throw new IllegalStateException("progress database: " + e.getMessage(), e);
        }
    }

    @FunctionalInterface
    private interface StatementWork<T> {
        T run(PreparedStatement statement) throws SQLException;
    }
}
