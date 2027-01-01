package io.github.lucasssoh.boussole.core.learn.review;

import io.github.lucasssoh.boussole.core.learn.check.Verdict;

/** A question answered in the series of the day, with how it went: its verdict and its stars, out of 3. */
public record ReviewedQuestion(ReviewQuestion question, Verdict verdict, int stars) {
}
