package io.github.lucasssoh.boussole.core.learn.assistant;

import java.util.List;

/**
 * A multiple-choice question the Aside asks to practise, with its right choices (indexes in
 * {@code choices}) and why. It earns nothing and is kept nowhere.
 */
public record PracticeQuestion(String statement, List<String> choices, List<Integer> correct, String explanation) {

    public PracticeQuestion {
        choices = List.copyOf(choices);
        correct = List.copyOf(correct);
    }
}
