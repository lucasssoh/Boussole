package io.github.lucasssoh.boussole.core.learn.review;

import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.CourseSession;
import io.github.lucasssoh.boussole.format.model.block.Block;

/**
 * A question of the series, with the session that holds it. {@code lastTime}: a right answer
 * takes it out of the review.
 */
public record ReviewQuestion(Course course, CourseSession session, String id, Block question, double minutes, boolean lastTime) {

    ReviewQuestion withLastTime(boolean last) {
        return new ReviewQuestion(course, session, id, question, minutes, last);
    }
}
