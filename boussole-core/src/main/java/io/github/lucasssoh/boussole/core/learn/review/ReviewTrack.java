package io.github.lucasssoh.boussole.core.learn.review;

import io.github.lucasssoh.boussole.format.model.Course;

/** A track with questions waiting, {@code leftOut} when the learner took it out of the review. */
public record ReviewTrack(Course course, boolean leftOut) {
}
