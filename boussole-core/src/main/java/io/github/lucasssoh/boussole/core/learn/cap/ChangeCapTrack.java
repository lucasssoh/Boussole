package io.github.lucasssoh.boussole.core.learn.cap;

import java.util.Optional;

/** Sets the exam of a track (none removes it), the learner's confidence in it, and a pace forced for it (none: measured). */
public final class ChangeCapTrack {

    /** The pace a learner may force: from twice as fast to three times slower than planned. */
    public static final double FASTEST = 0.5;
    public static final double SLOWEST = 3.0;

    private final CapRepository cap;

    public ChangeCapTrack(CapRepository cap) {
        this.cap = cap;
    }

    public void change(String subject, Optional<CapExam> exam, int confidence, Optional<Double> pace) {
        if (confidence < 0 || confidence > 100) {
            throw new InvalidCapSettingsException("the confidence goes from 0 to 100, not " + confidence);
        }
        if (pace.filter(factor -> factor < FASTEST || factor > SLOWEST).isPresent()) {
            throw new InvalidCapSettingsException("a pace goes from " + FASTEST + " to " + SLOWEST + ", not " + pace.get());
        }
        cap.saveTrack(subject, exam, confidence, pace);
    }
}
