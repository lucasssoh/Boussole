package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.core.learn.CourseQuestions;
import io.github.lucasssoh.boussole.core.learn.check.Verdict;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.format.model.answer.Answer;
import io.github.lucasssoh.boussole.format.model.answer.FillAnswer;
import io.github.lucasssoh.boussole.format.model.answer.MatchAnswer;
import io.github.lucasssoh.boussole.format.model.answer.OrderAnswer;
import io.github.lucasssoh.boussole.format.model.answer.SingleAnswer;
import io.github.lucasssoh.boussole.format.model.block.AlgorithmBlock;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.CalloutBlock;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseHint;
import io.github.lucasssoh.boussole.format.model.block.ExerciseRefBlock;
import io.github.lucasssoh.boussole.format.model.block.GraphBlock;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock;
import io.github.lucasssoh.boussole.format.model.block.LandmarkBlock;
import io.github.lucasssoh.boussole.format.model.block.LinkBlock;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.McqChoice;
import io.github.lucasssoh.boussole.format.model.block.PdfBlock;
import io.github.lucasssoh.boussole.format.model.block.ProjectBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.block.RecallBlock;
import io.github.lucasssoh.boussole.format.model.block.VideoBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughStage;
import io.github.lucasssoh.boussole.format.model.expectation.ChoiceExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.Expectation;
import io.github.lucasssoh.boussole.format.model.expectation.NumberExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.Rational;
import io.github.lucasssoh.boussole.format.model.expectation.TextExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.AcceptedText;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Writes blocks of a session as text for the model, close to the course format. A question the
 * learner has not answered in this session keeps only its statement, its choices unmarked and the
 * nudges already shown: never its answer, the feedback of its choices nor its solution. What the
 * learner wrote or picked comes under each question, a draft labelled as one.
 */
final class BlockTranscript {

    /** The inline directives of the course, written as plain words for the model, which must not write them. */
    private static final Pattern INLINE = Pattern.compile("(?<![\\w:]):(term|pdf|link)\\[((?:\\$[^$]*\\$|[^\\]$]|\\$(?![^$]*\\$))*)](?:\\{([^}]*)})?");
    private static final Pattern URL = Pattern.compile("url=\"?([^\"\\s}]+)");

    private final Map<String, Block> referenced;
    private final Map<String, FirstAnswer> answered;
    private final Map<String, ExerciseProgress> progress;
    private final Map<String, LearnerAnswer> answers;

    /**
     * {@code answered}: the questions whose solution the model may see, with the learner's first
     * answer; {@code answers}: what the learner wrote or picked, by question, drafts included.
     */
    BlockTranscript(Map<String, Block> referenced, Map<String, FirstAnswer> answered, Map<String, ExerciseProgress> progress,
            Map<String, LearnerAnswer> answers) {
        this.referenced = referenced;
        this.answered = answered;
        this.progress = progress;
        this.answers = answers;
    }

    /**
     * The learner's answer to a question, labelled: checked, or a draft whose verdict the model
     * must not give. Cut beyond {@code characters}.
     */
    static String learnerAnswer(LearnerAnswer answer, boolean checked, int characters) {
        String text = answer.text();
        String said = "« " + (text.length() > characters ? text.substring(0, characters) + "…" : text) + " »";
        return checked ? "The learner's answer: " + said + "."
                : "The learner's answer, not checked yet (a draft: never say whether it is right): " + said + ".";
    }

    String write(List<Block> blocks) {
        return blocks.stream().map(this::write).filter(text -> !text.isBlank()).collect(Collectors.joining("\n\n"));
    }

    private String write(Block block) {
        return switch (block) {
            case ProseBlock prose -> plain(prose.markdown());
            case ExampleBlock example -> container("example[" + example.label() + "]", example.content());
            case RecallBlock recall -> container("recall", recall.content());
            case CalloutBlock callout -> container(callout.kind().name().toLowerCase(Locale.ROOT), callout.content());
            case LandmarkBlock landmark -> container("landmark[" + landmark.title() + "]", landmark.content());
            case WalkthroughBlock walkthrough -> walkthrough(walkthrough);
            case VideoBlock video -> "(a video beside the text: " + video.label() + ")";
            case PdfBlock pdf -> "(a document beside the text: " + pdf.label() + ", " + pdf.source().file()
                    + (pdf.source().page().isPresent() ? " page " + pdf.source().page().getAsInt() : "") + ")";
            case LinkBlock link -> "(a web page beside the text: " + link.label() + ", " + link.url() + ")";
            case ProjectBlock project -> "(files to work on in the learner's editor: " + project.label() + ")";
            case GraphBlock graph -> graph(graph);
            case PlaneBlock plane -> plane(plane);
            case AlgorithmBlock algorithm -> algorithm(algorithm);
            case McqBlock mcq -> mcq(mcq);
            case ExerciseBlock exercise -> exercise(exercise);
            case ExerciseRefBlock ref -> Optional.ofNullable(referenced.get(ref.id())).map(this::write).orElse("");
        };
    }

    private String container(String head, List<Block> content) {
        return ":::" + head + "\n" + write(content) + "\n:::";
    }

    private String walkthrough(WalkthroughBlock walkthrough) {
        StringBuilder text = new StringBuilder("::::walkthrough[" + walkthrough.title() + "]");
        for (WalkthroughStage stage : walkthrough.stages()) {
            text.append("\n:::stage[").append(stage.title()).append("]\n").append(write(stage.content())).append("\n:::");
        }
        return text.append("\n::::").toString();
    }

    private static String graph(GraphBlock graph) {
        String nodes = graph.nodes().stream().map(node -> node.label().map(label -> node.id() + " (" + label + ")").orElse(node.id()))
                .collect(Collectors.joining(", "));
        String edges = graph.edges().stream()
                .map(edge -> edge.from() + (edge.directed() ? " -> " : " -- ") + edge.to() + edge.label().map(label -> " : " + label).orElse(""))
                .collect(Collectors.joining("; "));
        return "(a graph: " + graph.label() + ". Nodes: " + nodes + ". Edges: " + edges + ")";
    }

    /** A plane, in the syntax of the format: the model reads it as it would write one. */
    private static String plane(PlaneBlock plane) {
        StringBuilder text = new StringBuilder(":::plane[").append(plane.label()).append("]{x=").append(number(plane.x().from()))
                .append("..").append(number(plane.x().to())).append(" y=").append(number(plane.y().from())).append("..")
                .append(number(plane.y().to()));
        plane.xLabel().ifPresent(label -> text.append(" xlabel=\"").append(label).append('"'));
        plane.yLabel().ifPresent(label -> text.append(" ylabel=\"").append(label).append('"'));
        text.append("}");
        plane.points().forEach(point -> text.append("\n").append(point.id()).append(quoted(point.label())).append(" @ ")
                .append(place(point.at())).append(stands(point.emphasized())));
        plane.segments().forEach(segment -> text.append("\n").append(segment.from()).append(segment.arrow() ? " -> " : " -- ")
                .append(segment.to()).append(segment.label().map(label -> " : " + label).orElse("")).append(stands(segment.emphasized())));
        plane.shapes().forEach(shape -> text.append("\n").append(shape.rectangle() ? "rect " : "polygon ")
                .append(shape.corners().stream().map(BlockTranscript::place).collect(Collectors.joining(" ")))
                .append(quoted(shape.label())).append(stands(shape.emphasized())));
        plane.lines().forEach(line -> text.append("\nline ").append(line.equation()).append(quoted(line.label())).append(stands(line.emphasized())));
        return text.append("\n:::").toString();
    }

    private static String place(PlaneBlock.Coordinate at) {
        return number(at.x()) + "," + number(at.y());
    }

    private static String number(double value) {
        return value == Math.rint(value) && Math.abs(value) < 1e15 ? String.valueOf((long) value) : String.valueOf(value);
    }

    private static String quoted(Optional<String> label) {
        return label.map(text -> " \"" + text + "\"").orElse("");
    }

    private static String stands(boolean emphasized) {
        return emphasized ? " !" : "";
    }

    private static String algorithm(AlgorithmBlock algorithm) {
        StringBuilder text = new StringBuilder("Algorithm « " + algorithm.label() + " », its lines numbered:");
        for (int index = 0; index < algorithm.lines().size(); index++) {
            var line = algorithm.lines().get(index);
            text.append("\n").append(index + 1).append(". ").append("    ".repeat(line.depth())).append(line.text());
        }
        return text.toString();
    }

    private String mcq(McqBlock mcq) {
        Optional<FirstAnswer> answer = Optional.ofNullable(answered.get(mcq.id()));
        StringBuilder text = new StringBuilder(head(mcq.id(), mcq.multiple() ? "MCQ, several right choices" : "MCQ, one right choice", answer));
        text.append("\n").append(write(mcq.statement()));
        for (McqChoice choice : mcq.choices()) {
            if (answer.isPresent()) {
                text.append("\n- [").append(choice.correct() ? "x" : " ").append("] ").append(choice.text());
                choice.feedback().ifPresent(feedback -> text.append("\n  > ").append(feedback));
            } else {
                text.append("\n- ").append(choice.text());
            }
        }
        return text.append(learnerAnswer(mcq.id(), answer)).append(rest(mcq, answer)).toString();
    }

    private String exercise(ExerciseBlock exercise) {
        Optional<FirstAnswer> answer = Optional.ofNullable(answered.get(exercise.id()));
        StringBuilder text = new StringBuilder(head(exercise.id(), "exercise, " + exercise.type().attributeValue(), answer));
        text.append("\n").append(write(exercise.statement()));
        if (answer.isPresent()) {
            exercise.answer().ifPresent(expected -> text.append("\nAccepted answer: ").append(answer(expected)));
        }
        return text.append(learnerAnswer(exercise.id(), answer)).append(rest(exercise, answer)).toString();
    }

    private String learnerAnswer(String id, Optional<FirstAnswer> answer) {
        return Optional.ofNullable(answers.get(id)).map(found -> "\n" + learnerAnswer(found, answer.isPresent(), LearnerAnswer.CHARACTERS)).orElse("");
    }

    private static String head(String id, String kind, Optional<FirstAnswer> answer) {
        return "Question " + id + " (" + kind + "): " + answer
                .map(first -> "answered, at the first try " + verdict(first.verdict()) + " (" + first.stars() + " of 3 stars).")
                .orElse("NOT ANSWERED YET. Its solution is hidden: give only a nudge, never its answer.");
    }

    private String rest(Block question, Optional<FirstAnswer> answer) {
        StringBuilder text = new StringBuilder();
        String id = CourseQuestions.id(question).orElseThrow();
        List<ExerciseHint> hints = CourseQuestions.hints(question);
        int shown = Math.min(progress.getOrDefault(id, ExerciseProgress.NONE).hintsRevealed(), hints.size());
        for (ExerciseHint hint : answer.isPresent() ? hints : hints.subList(0, shown)) {
            text.append("\nNudge: ").append(write(hint.content()));
        }
        if (answer.isPresent()) {
            CourseQuestions.solution(question).ifPresent(solution -> text.append("\nSolution: ").append(write(solution.content())));
        }
        return text.toString();
    }

    static String verdict(Verdict verdict) {
        return switch (verdict) {
            case CORRECT -> "right";
            case PARTLY -> "partly right";
            case WRONG -> "wrong";
        };
    }

    private static String answer(Answer answer) {
        return switch (answer) {
            case SingleAnswer single -> expectation(single.expected());
            case FillAnswer fill -> fill.gaps().stream().map(gap -> "[[" + gap.number() + "]] " + expectation(gap.expected()))
                    .collect(Collectors.joining("; "));
            case OrderAnswer order -> String.join(", then ", order.items());
            case MatchAnswer match -> match.pairs().stream().map(pair -> pair.left() + " => " + pair.right()).collect(Collectors.joining("; "));
        };
    }

    private static String expectation(Expectation expected) {
        return switch (expected) {
            case TextExpectation text -> text.accepted().stream()
                    .map(accepted -> switch (accepted) {
                        case AcceptedText.Exact exact -> exact.text();
                        case AcceptedText.Matching matching -> "re:" + matching.pattern().pattern();
                    })
                    .collect(Collectors.joining(" | "));
            case NumberExpectation number -> number.values().stream().map(Rational::toString).collect(Collectors.joining(" or "))
                    + number.unit().map(unit -> " " + unit).orElse("");
            case ChoiceExpectation choice -> choice.options().get(choice.correct());
        };
    }

    /** The text with its inline directives as plain words: the model must not copy them, they need the track. */
    static String plain(String markdown) {
        Matcher matcher = INLINE.matcher(markdown);
        StringBuilder text = new StringBuilder();
        while (matcher.find()) {
            String words = matcher.group(2);
            String replacement = switch (matcher.group(1)) {
                case "link" -> {
                    Matcher url = URL.matcher(matcher.group(3) == null ? "" : matcher.group(3));
                    yield url.find() ? words + " (" + url.group(1) + ")" : words;
                }
                case "pdf" -> words + " (in the document of the course)";
                default -> words;
            };
            matcher.appendReplacement(text, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(text);
        return text.toString();
    }
}
