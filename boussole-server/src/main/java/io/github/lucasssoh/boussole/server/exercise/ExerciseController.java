package io.github.lucasssoh.boussole.server.exercise;

import io.github.lucasssoh.boussole.core.learn.AttemptOutcome;
import io.github.lucasssoh.boussole.core.learn.ForgetAnswer;
import io.github.lucasssoh.boussole.core.learn.OpenCourse;
import io.github.lucasssoh.boussole.core.learn.RevealNextHint;
import io.github.lucasssoh.boussole.core.learn.RevealSolution;
import io.github.lucasssoh.boussole.core.learn.SubmitAttempt;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseKey;
import io.github.lucasssoh.boussole.server.block.BlockViewMapper;
import java.util.Optional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/subjects/{subject}/exercises/{exercise}")
class ExerciseController {

    private final SubmitAttempt submitAttempt;
    private final RevealNextHint revealNextHint;
    private final RevealSolution revealSolution;
    private final OpenCourse openCourse;
    private final ForgetAnswer forgetAnswer;

    ExerciseController(SubmitAttempt submitAttempt, RevealNextHint revealNextHint, RevealSolution revealSolution, OpenCourse openCourse,
            ForgetAnswer forgetAnswer) {
        this.submitAttempt = submitAttempt;
        this.revealNextHint = revealNextHint;
        this.revealSolution = revealSolution;
        this.openCourse = openCourse;
        this.forgetAnswer = forgetAnswer;
    }

    @PostMapping("/attempts")
    AttemptView attempt(
            @PathVariable String subject,
            @PathVariable String exercise,
            @RequestParam Optional<String> session,
            @RequestParam Optional<String> lang,
            @RequestParam(defaultValue = "false") boolean replay,
            @RequestBody AttemptRequest request) {
        ExerciseKey key = new ExerciseKey(subject, exercise);
        AttemptOutcome outcome = submitAttempt.submit(key, request.toResponse(), session, lang, replay);
        return AttemptView.of(outcome, SolutionView.of(revealSolution.reveal(key, lang), mapper(subject, lang)));
    }

    /** The learner no longer knows the answer, in the review: it shows, and counts as wrong. */
    @PostMapping("/forgotten")
    AttemptView forgotten(@PathVariable String subject, @PathVariable String exercise, @RequestParam Optional<String> lang) {
        ExerciseKey key = new ExerciseKey(subject, exercise);
        AttemptOutcome outcome = forgetAnswer.forget(key);
        return AttemptView.of(outcome, SolutionView.of(revealSolution.reveal(key, lang), mapper(subject, lang)));
    }

    /** {@code lang}: the version of the track the question is read in. */
    @PostMapping("/hints")
    HintView nextHint(@PathVariable String subject, @PathVariable String exercise, @RequestParam Optional<String> lang) {
        return HintView.of(revealNextHint.reveal(new ExerciseKey(subject, exercise), lang), mapper(subject, lang));
    }

    @GetMapping("/solution")
    SolutionView solution(@PathVariable String subject, @PathVariable String exercise, @RequestParam Optional<String> lang) {
        return SolutionView.of(revealSolution.reveal(new ExerciseKey(subject, exercise), lang), mapper(subject, lang));
    }

    private BlockViewMapper mapper(String subject, Optional<String> lang) {
        return BlockViewMapper.forContent(openCourse.open(subject, lang).course().subject().sourcesDir());
    }
}
