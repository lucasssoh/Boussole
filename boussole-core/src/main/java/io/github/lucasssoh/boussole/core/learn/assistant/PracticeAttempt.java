package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;
import java.util.Set;

/**
 * The learner's answer to a practice question of the Aside: the question as it was asked, the
 * choices picked, and, when they are right, whether the learner asked for a check.
 */
public record PracticeAttempt(String statement, List<String> choices, List<Integer> correct, List<Integer> picked, boolean verification) {

    public PracticeAttempt {
        choices = List.copyOf(choices);
        correct = List.copyOf(correct);
        picked = List.copyOf(picked);
    }

    public boolean right() {
        return Set.copyOf(picked).equals(Set.copyOf(correct));
    }
}
