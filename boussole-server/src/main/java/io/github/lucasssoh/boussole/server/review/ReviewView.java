package io.github.lucasssoh.boussole.server.review;

import io.github.lucasssoh.boussole.core.learn.review.Review;
import io.github.lucasssoh.boussole.core.learn.review.ReviewQuestion;
import io.github.lucasssoh.boussole.core.learn.review.ReviewTrack;
import io.github.lucasssoh.boussole.core.learn.review.ReviewedQuestion;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

/**
 * The review of the day. A question is named by its track and its session, which the interface
 * opens to ask it with its landmarks, its lexicon and its images. Days are {@code 2027-01-08}.
 */
record ReviewView(List<AnsweredView> answered, List<QuestionView> left, boolean another, String returns, String nextDay, List<TrackView> tracks) {

    static ReviewView of(Review review) {
        return new ReviewView(
                review.answered().stream().map(AnsweredView::of).toList(),
                review.left().stream().map(QuestionView::of).toList(),
                review.another(),
                review.returns().toString(),
                review.nextDay().map(LocalDate::toString).orElse(null),
                review.tracks().stream().map(TrackView::of).toList());
    }

    record QuestionView(String subject, String subjectName, String lang, String session, String sessionTitle, String id, double minutes, boolean lastTime) {

        static QuestionView of(ReviewQuestion question) {
            return new QuestionView(question.course().subject().id(), question.course().subject().name(), question.course().subject().lang(),
                    question.session().entry().id(), question.session().entry().title(), question.id(), question.minutes(), question.lastTime());
        }
    }

    record AnsweredView(QuestionView question, String verdict, int stars) {

        static AnsweredView of(ReviewedQuestion answered) {
            return new AnsweredView(QuestionView.of(answered.question()), answered.verdict().name().toLowerCase(Locale.ROOT), answered.stars());
        }
    }

    record TrackView(String id, String name, String lang, boolean reviewed) {

        static TrackView of(ReviewTrack track) {
            return new TrackView(track.course().subject().id(), track.course().subject().name(), track.course().subject().lang(), !track.leftOut());
        }
    }
}
