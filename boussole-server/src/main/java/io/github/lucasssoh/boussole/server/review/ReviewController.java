package io.github.lucasssoh.boussole.server.review;

import io.github.lucasssoh.boussole.core.learn.review.ChooseReviewedTracks;
import io.github.lucasssoh.boussole.core.learn.review.ReadReview;
import java.util.Optional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The questions to review: the series of the day, and the tracks that take part in it. */
@RestController
@RequestMapping("/api/review")
class ReviewController {

    private final ReadReview readReview;
    private final ChooseReviewedTracks chooseTracks;

    ReviewController(ReadReview readReview, ChooseReviewedTracks chooseTracks) {
        this.readReview = readReview;
        this.chooseTracks = chooseTracks;
    }

    /** {@code another}: one more series, once that of the day is done. */
    @GetMapping
    ReviewView read(@RequestParam Optional<String> lang, @RequestParam(defaultValue = "false") boolean another) {
        return ReviewView.of(readReview.read(lang, another));
    }

    @PutMapping("/tracks/{subject}")
    ReviewView track(@PathVariable String subject, @RequestBody TrackRequest request, @RequestParam Optional<String> lang) {
        chooseTracks.choose(subject, request.reviewed());
        return read(lang, false);
    }

    /** {@code reviewed}: whether the track takes part in the review. */
    record TrackRequest(boolean reviewed) {
    }
}
