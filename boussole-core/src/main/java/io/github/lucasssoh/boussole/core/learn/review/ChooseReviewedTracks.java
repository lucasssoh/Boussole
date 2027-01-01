package io.github.lucasssoh.boussole.core.learn.review;

/** Takes a track out of the review, or puts it back: its questions wait where they were. */
public final class ChooseReviewedTracks {

    private final ReviewRepository review;

    public ChooseReviewedTracks(ReviewRepository review) {
        this.review = review;
    }

    public void choose(String subject, boolean reviewed) {
        review.saveLeftOut(subject, !reviewed);
    }
}
