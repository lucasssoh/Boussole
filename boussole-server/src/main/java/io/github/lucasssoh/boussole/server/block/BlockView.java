package io.github.lucasssoh.boussole.server.block;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.util.List;

/**
 * A block as the interface receives it. A question never carries its answer, its hints not yet
 * revealed, or its solution: they are asked for separately, when the learner may see them.
 * {@code minutes} is the time a block takes at a normal pace, unrounded, so that the interface adds
 * up the blocks of a step: {@code ReadingTimeEstimator} for what is read, {@code QuestionTimeEstimator}
 * for a question. A video, a document, a web page or a project opened beside the text has none.
 */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @JsonSubTypes.Type(value = BlockView.Prose.class, name = "prose"),
    @JsonSubTypes.Type(value = BlockView.Example.class, name = "example"),
    @JsonSubTypes.Type(value = BlockView.Recall.class, name = "recall"),
    @JsonSubTypes.Type(value = BlockView.Landmark.class, name = "landmark"),
    @JsonSubTypes.Type(value = BlockView.Walkthrough.class, name = "walkthrough"),
    @JsonSubTypes.Type(value = BlockView.Callout.class, name = "callout"),
    @JsonSubTypes.Type(value = BlockView.Video.class, name = "video"),
    @JsonSubTypes.Type(value = BlockView.Pdf.class, name = "pdf"),
    @JsonSubTypes.Type(value = BlockView.Link.class, name = "link"),
    @JsonSubTypes.Type(value = BlockView.Project.class, name = "project"),
    @JsonSubTypes.Type(value = BlockView.Graph.class, name = "graph"),
    @JsonSubTypes.Type(value = BlockView.Plane.class, name = "plane"),
    @JsonSubTypes.Type(value = BlockView.Algorithm.class, name = "algorithm"),
    @JsonSubTypes.Type(value = BlockView.Mcq.class, name = "mcq"),
    @JsonSubTypes.Type(value = BlockView.Exercise.class, name = "exercise"),
    @JsonSubTypes.Type(value = BlockView.MissingRef.class, name = "missingRef")
})
public sealed interface BlockView {

    /** Markdown, rendered by the interface. */
    record Prose(String markdown, double minutes) implements BlockView {
    }

    record Example(String label, List<BlockView> blocks, double minutes) implements BlockView {
    }

    /** What the track keeps coming back to: shown in place, and kept in view beside the steps. */
    record Landmark(String id, String title, List<BlockView> blocks, double minutes) implements BlockView {
    }

    /** An explanation shown one stage at a time. */
    record Walkthrough(String title, List<StageView> stages, double minutes) implements BlockView {
    }

    record StageView(String title, List<BlockView> blocks) {
    }

    record Recall(List<BlockView> blocks, double minutes) implements BlockView {
    }

    /** {@code kind} is {@code note}, {@code tip} or {@code warning}. */
    record Callout(String kind, List<BlockView> blocks, double minutes) implements BlockView {
    }

    /**
     * Either {@code youtubeId}, or {@code path} (relative to the subject folder) for a video file of
     * the sources; the other is null. {@code start} and {@code end} in seconds, or null for the whole video.
     */
    record Video(String label, String youtubeId, String path, Long start, Long end) implements BlockView {
    }

    /** {@code path} is relative to the subject folder; {@code page} is null for the first page. */
    record Pdf(String label, String path, Integer page) implements BlockView {
    }

    /** A web page cited by the course: {@code url} is a whole web address. */
    record Link(String label, String url) implements BlockView {
    }

    /** Files to work on in the learner's own editor: {@code boussole project <subject> <folder>} copies them out. */
    record Project(String label, String folder) implements BlockView {
    }

    /**
     * A graph to draw: each node at its place in grid units, {@code width} and {@code height} the
     * extent of those places; {@code text} is what a node shows, its label or else its ID.
     */
    record Graph(String label, List<GraphNodeView> nodes, List<GraphEdgeView> edges, double width, double height, double minutes)
            implements BlockView {
    }

    record GraphNodeView(String id, String text, double x, double y, boolean emphasized) {
    }

    /** {@code label} is null when the edge has none. */
    record GraphEdgeView(String from, String to, boolean directed, String label, boolean emphasized) {
    }

    /**
     * A plane to draw, in the units of its axes: {@code x} and {@code y} what each axis shows; a
     * segment carries the places of its ends; a rectangle comes as its four corners. Labels are
     * null when there are none; a line without a label shows its equation.
     */
    record Plane(String label, PlaneRangeView x, PlaneRangeView y, String xLabel, String yLabel, List<PlanePointView> points,
            List<PlaneSegmentView> segments, List<PlaneShapeView> shapes, List<PlaneLineView> lines, double minutes) implements BlockView {
    }

    record PlaneRangeView(double from, double to) {
    }

    /** {@code text}: the label of the point, or else its ID. */
    record PlanePointView(String text, double x, double y, boolean emphasized) {
    }

    record PlaneSegmentView(double x1, double y1, double x2, double y2, boolean arrow, String label, boolean emphasized) {
    }

    record PlaneCornerView(double x, double y) {
    }

    record PlaneShapeView(List<PlaneCornerView> corners, String label, boolean emphasized) {
    }

    /** {@code y = slope·x + intercept}, or {@code x = intercept} when {@code vertical}. */
    record PlaneLineView(double slope, double intercept, boolean vertical, String label, boolean emphasized) {
    }

    /** Pseudo-code, one line per step, numbered by the interface; {@code label} is empty without a title. */
    record Algorithm(String label, List<AlgorithmLineView> lines, double minutes) implements BlockView {
    }

    /** {@code text} may hold {@code $…$} math and end with a comment after {@code //} or {@code ▷}. */
    record AlgorithmLineView(int depth, String text) {
    }

    /**
     * {@code reused} when the session asks again a question of another session with {@code ::ref};
     * {@code order}, the indexes of {@code choices} in the order they are shown, shuffled, so that
     * the place of the right choice never gives it away. Answers keep the indexes of the file.
     * {@code hook}: a guess of the warmup, which earns nothing and is not counted in first try.
     */
    record Mcq(
            String id,
            boolean multiple,
            List<BlockView> statement,
            List<String> choices,
            List<Integer> order,
            double minutes,
            HintsView hints,
            ProgressView progress,
            boolean reused,
            boolean hook)
            implements BlockView {
    }

    record Exercise(
            String id,
            String exerciseType,
            List<BlockView> statement,
            InputView input,
            double minutes,
            HintsView hints,
            ProgressView progress,
            boolean reused,
            boolean hook)
            implements BlockView {
    }

    /** A {@code ::ref} to an exercise the subject does not have (the validator reports it). */
    record MissingRef(String id) implements BlockView {
    }
}
