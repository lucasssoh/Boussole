package io.github.lucasssoh.boussole.adapters.progress;

import io.github.lucasssoh.boussole.core.learn.review.ReviewRepository;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashSet;
import java.util.Set;

/** The tracks the learner left out of the review, in the same SQLite database as their progress. */
public final class SqliteReviewRepository implements ReviewRepository {

    private final SqliteDatabase database;

    public SqliteReviewRepository(SqliteDatabase database) {
        this.database = database;
    }

    @Override
    public Set<String> leftOut() {
        try (Connection connection = database.connect();
                PreparedStatement statement = connection.prepareStatement("SELECT subject FROM review_left_out");
                ResultSet rows = statement.executeQuery()) {
            Set<String> subjects = new HashSet<>();
            while (rows.next()) {
                subjects.add(rows.getString(1));
            }
            return subjects;
        } catch (SQLException e) {
            throw new IllegalStateException("progress database: " + e.getMessage(), e);
        }
    }

    @Override
    public void saveLeftOut(String subject, boolean leftOut) {
        String sql = leftOut ? "INSERT OR IGNORE INTO review_left_out (subject) VALUES (?)" : "DELETE FROM review_left_out WHERE subject = ?";
        try (Connection connection = database.connect(); PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, subject);
            statement.executeUpdate();
        } catch (SQLException e) {
            throw new IllegalStateException("progress database: " + e.getMessage(), e);
        }
    }
}
