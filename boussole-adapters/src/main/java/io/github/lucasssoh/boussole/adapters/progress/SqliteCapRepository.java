package io.github.lucasssoh.boussole.adapters.progress;

import io.github.lucasssoh.boussole.core.learn.cap.CapExam;
import io.github.lucasssoh.boussole.core.learn.cap.CapRepository;
import io.github.lucasssoh.boussole.core.learn.cap.CapSettings;
import io.github.lucasssoh.boussole.core.learn.cap.CapSnapshot;
import io.github.lucasssoh.boussole.core.learn.cap.CapWeek;
import io.github.lucasssoh.boussole.core.learn.cap.TimeSlot;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** The settings of the Heading in SQLite, beside the progress. */
public final class SqliteCapRepository implements CapRepository {

    private final SqliteDatabase database;

    public SqliteCapRepository(SqliteDatabase database) {
        this.database = database;
    }

    @Override
    public CapSettings settings() {
        Map<String, CapExam> exams = new HashMap<>();
        Map<String, Integer> confidence = new HashMap<>();
        Map<String, Double> paces = new HashMap<>();
        each("SELECT subject, exam_day, exam_start, exam_end, confidence, pace FROM cap_track", rows -> {
            String subject = rows.getString("subject");
            if (rows.getString("exam_day") != null) {
                exams.put(subject, new CapExam(LocalDate.parse(rows.getString("exam_day")), LocalTime.parse(rows.getString("exam_start")),
                        LocalTime.parse(rows.getString("exam_end"))));
            }
            confidence.put(subject, rows.getInt("confidence"));
            double pace = rows.getDouble("pace");
            if (!rows.wasNull()) {
                paces.put(subject, pace);
            }
        });
        Map<DayOfWeek, List<TimeSlot>> week = new EnumMap<>(DayOfWeek.class);
        each("SELECT weekday, slots FROM cap_week", rows -> week.put(DayOfWeek.of(rows.getInt("weekday")), TimeSlot.parseAll(rows.getString("slots"))));
        Map<LocalDate, List<TimeSlot>> days = new HashMap<>();
        each("SELECT day, slots FROM cap_day", rows -> days.put(LocalDate.parse(rows.getString("day")), TimeSlot.parseAll(rows.getString("slots"))));
        Map<String, Map<String, ExamImportance>> importance = new HashMap<>();
        each("SELECT subject, chapter, importance FROM cap_importance", rows -> importance
                .computeIfAbsent(rows.getString("subject"), unused -> new HashMap<>())
                .put(rows.getString("chapter"), ExamImportance.valueOf(rows.getString("importance"))));
        return new CapSettings(exams, confidence, paces, week.isEmpty() ? CapWeek.DEFAULT : new CapWeek(week), days, importance);
    }

    @Override
    public void saveTrack(String subject, Optional<CapExam> exam, int confidence, Optional<Double> pace) {
        update("""
                INSERT INTO cap_track (subject, exam_day, exam_start, exam_end, confidence, pace) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (subject) DO UPDATE SET exam_day = excluded.exam_day, exam_start = excluded.exam_start,
                    exam_end = excluded.exam_end, confidence = excluded.confidence, pace = excluded.pace
                """, statement -> {
            statement.setString(1, subject);
            statement.setString(2, exam.map(found -> found.day().toString()).orElse(null));
            statement.setString(3, exam.map(found -> found.start().toString()).orElse(null));
            statement.setString(4, exam.map(found -> found.end().toString()).orElse(null));
            statement.setInt(5, confidence);
            if (pace.isPresent()) {
                statement.setDouble(6, pace.get());
            } else {
                statement.setNull(6, Types.REAL);
            }
        });
    }

    @Override
    public void saveWeek(CapWeek week) {
        for (DayOfWeek day : DayOfWeek.values()) {
            update("INSERT OR REPLACE INTO cap_week (weekday, slots) VALUES (?, ?)", statement -> {
                statement.setInt(1, day.getValue());
                statement.setString(2, TimeSlot.format(week.slots(day)));
            });
        }
    }

    @Override
    public void saveDay(LocalDate day, Optional<List<TimeSlot>> slots) {
        if (slots.isPresent()) {
            update("INSERT OR REPLACE INTO cap_day (day, slots) VALUES (?, ?)", statement -> {
                statement.setString(1, day.toString());
                statement.setString(2, TimeSlot.format(slots.get()));
            });
        } else {
            update("DELETE FROM cap_day WHERE day = ?", statement -> statement.setString(1, day.toString()));
        }
    }

    @Override
    public void saveImportance(String subject, String chapter, Optional<ExamImportance> importance) {
        if (importance.isPresent()) {
            update("INSERT OR REPLACE INTO cap_importance (subject, chapter, importance) VALUES (?, ?, ?)", statement -> {
                statement.setString(1, subject);
                statement.setString(2, chapter);
                statement.setString(3, importance.get().name());
            });
        } else {
            update("DELETE FROM cap_importance WHERE subject = ? AND chapter = ?", statement -> {
                statement.setString(1, subject);
                statement.setString(2, chapter);
            });
        }
    }

    @Override
    public Optional<CapSnapshot> snapshot(CapSnapshot.Kind kind) {
        Optional<LocalDate> made = one("SELECT made FROM cap_snapshot WHERE kind = ?", kind.name(), rows -> LocalDate.parse(rows.getString("made")));
        if (made.isEmpty()) {
            return Optional.empty();
        }
        Map<SessionKey, LocalDate> planned = new LinkedHashMap<>();
        try (Connection connection = database.connect();
                PreparedStatement statement = connection.prepareStatement(
                        "SELECT subject, session, day FROM cap_snapshot_session WHERE kind = ? ORDER BY position")) {
            statement.setString(1, kind.name());
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    planned.put(new SessionKey(rows.getString("subject"), rows.getString("session")), LocalDate.parse(rows.getString("day")));
                }
            }
        } catch (SQLException e) {
            throw failure(e);
        }
        return Optional.of(new CapSnapshot(made.get(), planned));
    }

    @Override
    public void saveSnapshot(CapSnapshot.Kind kind, CapSnapshot snapshot) {
        try (Connection connection = database.connect()) {
            connection.setAutoCommit(false);
            try (PreparedStatement made = connection.prepareStatement("INSERT OR REPLACE INTO cap_snapshot (kind, made) VALUES (?, ?)");
                    PreparedStatement clear = connection.prepareStatement("DELETE FROM cap_snapshot_session WHERE kind = ?");
                    PreparedStatement add = connection.prepareStatement(
                            "INSERT INTO cap_snapshot_session (kind, position, subject, session, day) VALUES (?, ?, ?, ?, ?)")) {
                made.setString(1, kind.name());
                made.setString(2, snapshot.made().toString());
                made.executeUpdate();
                clear.setString(1, kind.name());
                clear.executeUpdate();
                int position = 0;
                for (var entry : snapshot.planned().entrySet()) {
                    add.setString(1, kind.name());
                    add.setInt(2, position++);
                    add.setString(3, entry.getKey().subject());
                    add.setString(4, entry.getKey().session());
                    add.setString(5, entry.getValue().toString());
                    add.addBatch();
                }
                add.executeBatch();
                connection.commit();
            }
        } catch (SQLException e) {
            throw failure(e);
        }
    }

    @Override
    public Optional<LocalDate> noticeClosed() {
        return one("SELECT closed FROM cap_notice WHERE id = 1", null, rows -> LocalDate.parse(rows.getString("closed")));
    }

    @Override
    public void closeNotice(LocalDate day) {
        update("INSERT OR REPLACE INTO cap_notice (id, closed) VALUES (1, ?)", statement -> statement.setString(1, day.toString()));
    }

    private <T> Optional<T> one(String sql, String value, RowReader<T> reader) {
        try (Connection connection = database.connect(); PreparedStatement statement = connection.prepareStatement(sql)) {
            if (value != null) {
                statement.setString(1, value);
            }
            try (ResultSet rows = statement.executeQuery()) {
                return rows.next() ? Optional.of(reader.read(rows)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw failure(e);
        }
    }

    private void each(String sql, RowWork work) {
        try (Connection connection = database.connect(); PreparedStatement statement = connection.prepareStatement(sql);
                ResultSet rows = statement.executeQuery()) {
            while (rows.next()) {
                work.run(rows);
            }
        } catch (SQLException e) {
            throw failure(e);
        }
    }

    private void update(String sql, Binding binding) {
        try (Connection connection = database.connect(); PreparedStatement statement = connection.prepareStatement(sql)) {
            binding.bind(statement);
            statement.executeUpdate();
        } catch (SQLException e) {
            throw failure(e);
        }
    }

    private static IllegalStateException failure(SQLException e) {
        return new IllegalStateException("database of the Heading: " + e.getMessage(), e);
    }

    @FunctionalInterface
    private interface RowReader<T> {
        T read(ResultSet rows) throws SQLException;
    }

    @FunctionalInterface
    private interface RowWork {
        void run(ResultSet rows) throws SQLException;
    }

    @FunctionalInterface
    private interface Binding {
        void bind(PreparedStatement statement) throws SQLException;
    }
}
