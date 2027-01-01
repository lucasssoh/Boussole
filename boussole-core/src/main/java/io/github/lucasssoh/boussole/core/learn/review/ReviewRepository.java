package io.github.lucasssoh.boussole.core.learn.review;

import java.util.Set;

/** What the learner chose for the review, kept with the progress (port). The queue itself is read from the history. */
public interface ReviewRepository {

    /** The tracks the learner left out of the review. */
    Set<String> leftOut();

    void saveLeftOut(String subject, boolean leftOut);
}
