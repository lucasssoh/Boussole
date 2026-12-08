package io.github.lucasssoh.boussole.format.model;

import java.util.Locale;
import java.util.Optional;

/**
 * What a chapter or a session weighs for the exam of the track, as {@code exam:} of the syllabus
 * says it: {@code key} cannot be left out, {@code useful} helps (the default), {@code none} is not
 * examined. Planning before an exam keeps the key sessions first and leaves out those not examined.
 */
public enum ExamImportance {
    KEY,
    USEFUL,
    NONE;

    /** The word of the syllabus. */
    public String word() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** The importance a word of the syllabus names, if it names one. */
    public static Optional<ExamImportance> of(String word) {
        for (ExamImportance importance : values()) {
            if (importance.word().equals(word)) {
                return Optional.of(importance);
            }
        }
        return Optional.empty();
    }
}
