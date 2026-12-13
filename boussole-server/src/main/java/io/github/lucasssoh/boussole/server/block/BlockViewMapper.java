package io.github.lucasssoh.boussole.server.block;

import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.core.learn.progress.ExerciseProgress;
import io.github.lucasssoh.boussole.format.model.answer.Answer;
import io.github.lucasssoh.boussole.format.model.answer.FillAnswer;
import io.github.lucasssoh.boussole.format.model.answer.FillGap;
import io.github.lucasssoh.boussole.format.model.answer.MatchAnswer;
import io.github.lucasssoh.boussole.format.model.answer.MatchPair;
import io.github.lucasssoh.boussole.format.model.answer.OrderAnswer;
import io.github.lucasssoh.boussole.format.model.answer.SingleAnswer;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.CalloutBlock;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseHint;
import io.github.lucasssoh.boussole.format.model.block.ExerciseRefBlock;
import io.github.lucasssoh.boussole.format.model.block.AlgorithmBlock;
import io.github.lucasssoh.boussole.format.model.block.GraphBlock;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock;
import io.github.lucasssoh.boussole.format.model.block.LandmarkBlock;
import io.github.lucasssoh.boussole.format.model.block.LinkBlock;
import io.github.lucasssoh.boussole.format.model.block.ProjectBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseType;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.McqChoice;
import io.github.lucasssoh.boussole.format.model.block.PdfBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.block.QuestionTimeEstimator;
import io.github.lucasssoh.boussole.format.model.block.ReadingTimeEstimator;
import io.github.lucasssoh.boussole.format.model.block.RecallBlock;
import io.github.lucasssoh.boussole.format.model.block.FileVideoSource;
import io.github.lucasssoh.boussole.format.model.block.VideoBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import io.github.lucasssoh.boussole.format.model.block.YoutubeVideoSource;
import io.github.lucasssoh.boussole.format.model.expectation.ChoiceExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.Expectation;
import io.github.lucasssoh.boussole.format.model.expectation.NumberExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.TextExpectation;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;

/**
 * Turns the blocks of a session into what the interface receives. Questions get the learner's
 * progress and the hints already revealed, and never their answer.
 */
public final class BlockViewMapper {

    private final String sourcesDir;
    private final Map<String, Block> referenced;
    private final Map<String, ExerciseProgress> progress;
    private final Map<String, FirstAnswer> answered;

    /** {@code answered}: the questions already answered in the session, whose answer is final. */
    public BlockViewMapper(
            String sourcesDir, Map<String, Block> referenced, Map<String, ExerciseProgress> progress, Map<String, FirstAnswer> answered) {
        this.sourcesDir = sourcesDir;
        this.referenced = referenced;
        this.progress = progress;
        this.answered = answered;
    }

    /** A mapper for content outside a session, such as a hint or a solution: it holds no question. */
    public static BlockViewMapper forContent(String sourcesDir) {
        return new BlockViewMapper(sourcesDir, Map.of(), Map.of(), Map.of());
    }

    public List<BlockView> blocks(List<Block> blocks) {
        return blocks.stream().map(this::block).toList();
    }

    public BlockView block(Block block) {
        return switch (block) {
            case ProseBlock prose -> new BlockView.Prose(prose.markdown(), ReadingTimeEstimator.minutes(prose));
            case ExampleBlock example -> new BlockView.Example(example.label(), blocks(example.content()), ReadingTimeEstimator.minutes(example));
            case RecallBlock recall -> new BlockView.Recall(blocks(recall.content()), ReadingTimeEstimator.minutes(recall));
            case LandmarkBlock landmark -> new BlockView.Landmark(landmark.id(), landmark.title(), blocks(landmark.content()),
                    ReadingTimeEstimator.minutes(landmark));
            case WalkthroughBlock walkthrough -> walkthrough(walkthrough);
            case CalloutBlock callout -> new BlockView.Callout(callout.kind().name().toLowerCase(Locale.ROOT), blocks(callout.content()),
                    ReadingTimeEstimator.minutes(callout));
            case VideoBlock video -> new BlockView.Video(video.label(),
                    video.source() instanceof YoutubeVideoSource youtube ? youtube.youtubeId() : null,
                    video.source() instanceof FileVideoSource local ? SourcePaths.of(sourcesDir, local.file().file()) : null,
                    video.start().map(Duration::toSeconds).orElse(null), video.end().map(Duration::toSeconds).orElse(null));
            case PdfBlock pdf -> new BlockView.Pdf(pdf.label(), SourcePaths.of(sourcesDir, pdf.source().file()),
                    pdf.source().page().isPresent() ? pdf.source().page().getAsInt() : null);
            case LinkBlock link -> new BlockView.Link(link.label(), link.url());
            case ProjectBlock project -> new BlockView.Project(project.label(), project.folder());
            case GraphBlock graph -> graph(graph);
            case PlaneBlock plane -> plane(plane);
            case AlgorithmBlock algorithm -> new BlockView.Algorithm(algorithm.label(),
                    algorithm.lines().stream().map(line -> new BlockView.AlgorithmLineView(line.depth(), line.text())).toList(),
                    ReadingTimeEstimator.minutes(algorithm));
            case McqBlock mcq -> mcq(mcq, false);
            case ExerciseBlock exercise -> exercise(exercise, false);
            case ExerciseRefBlock ref -> reused(ref);
        };
    }

    /**
     * The graphs of a walkthrough keep the places of its first one: a node is where it was at the
     * stage before, so the learner sees what changed and not a figure turned around. A graph that
     * gives its own places, or holds a node the first one has not, is placed on its own.
     */
    private BlockView walkthrough(WalkthroughBlock walkthrough) {
        Optional<Map<String, GraphPlacement.Point>> first = walkthrough.stages().stream()
                .flatMap(stage -> stage.content().stream())
                .filter(GraphBlock.class::isInstance)
                .map(GraphBlock.class::cast)
                .findFirst()
                .map(GraphPlacement::place);
        return new BlockView.Walkthrough(walkthrough.title(), walkthrough.stages().stream()
                .map(stage -> new BlockView.StageView(stage.title(), stage.content().stream()
                        .map(block -> block instanceof GraphBlock graph && !graph.placedByAuthor() && first.isPresent()
                                && graph.nodes().stream().allMatch(node -> first.get().containsKey(node.id()))
                                ? graph(graph, first.get())
                                : block(block))
                        .toList()))
                .toList(), ReadingTimeEstimator.minutes(walkthrough));
    }

    private static BlockView.Plane plane(PlaneBlock plane) {
        Map<String, PlaneBlock.Coordinate> places = new HashMap<>();
        plane.points().forEach(point -> places.put(point.id(), point.at()));
        List<BlockView.PlanePointView> points = plane.points().stream()
                .map(point -> new BlockView.PlanePointView(point.label().orElse(point.id()), point.at().x(), point.at().y(), point.emphasized()))
                .toList();
        List<BlockView.PlaneSegmentView> segments = plane.segments().stream().map(segment -> {
            PlaneBlock.Coordinate from = places.get(segment.from());
            PlaneBlock.Coordinate to = places.get(segment.to());
            return new BlockView.PlaneSegmentView(from.x(), from.y(), to.x(), to.y(), segment.arrow(), segment.label().orElse(null),
                    segment.emphasized());
        }).toList();
        List<BlockView.PlaneShapeView> shapes = plane.shapes().stream().map(shape -> {
            List<PlaneBlock.Coordinate> corners = shape.corners();
            if (shape.rectangle()) {
                PlaneBlock.Coordinate a = corners.get(0);
                PlaneBlock.Coordinate c = corners.get(1);
                corners = List.of(a, new PlaneBlock.Coordinate(c.x(), a.y()), c, new PlaneBlock.Coordinate(a.x(), c.y()));
            }
            return new BlockView.PlaneShapeView(corners.stream().map(at -> new BlockView.PlaneCornerView(at.x(), at.y())).toList(),
                    shape.label().orElse(null), shape.emphasized());
        }).toList();
        List<BlockView.PlaneLineView> lines = plane.lines().stream()
                .map(line -> new BlockView.PlaneLineView(line.slope(), line.intercept(), line.vertical(), line.label().orElse(line.equation()),
                        line.emphasized()))
                .toList();
        return new BlockView.Plane(plane.label(), new BlockView.PlaneRangeView(plane.x().from(), plane.x().to()),
                new BlockView.PlaneRangeView(plane.y().from(), plane.y().to()), plane.xLabel().orElse(null), plane.yLabel().orElse(null),
                points, segments, shapes, lines, ReadingTimeEstimator.minutes(plane));
    }

    private static BlockView.Graph graph(GraphBlock graph) {
        return graph(graph, GraphPlacement.place(graph));
    }

    /** {@code places}: those of the graph, or of a graph it follows, which may hold more nodes. */
    private static BlockView.Graph graph(GraphBlock graph, Map<String, GraphPlacement.Point> places) {
        List<BlockView.GraphNodeView> nodes = graph.nodes().stream().map(node -> {
            GraphPlacement.Point at = places.get(node.id());
            return new BlockView.GraphNodeView(node.id(), node.label().orElse(node.id()), at.x(), at.y(), node.emphasized());
        }).toList();
        List<BlockView.GraphEdgeView> edges = graph.edges().stream()
                .map(edge -> new BlockView.GraphEdgeView(edge.from(), edge.to(), edge.directed(), edge.label().orElse(null), edge.emphasized()))
                .toList();
        double width = places.values().stream().mapToDouble(GraphPlacement.Point::x).max().orElse(0);
        double height = places.values().stream().mapToDouble(GraphPlacement.Point::y).max().orElse(0);
        return new BlockView.Graph(graph.label(), nodes, edges, width, height, ReadingTimeEstimator.minutes(graph));
    }

    private BlockView reused(ExerciseRefBlock ref) {
        return switch (referenced.get(ref.id())) {
            case McqBlock mcq -> mcq(mcq, true);
            case ExerciseBlock exercise -> exercise(exercise, true);
            case null, default -> new BlockView.MissingRef(ref.id());
        };
    }

    private BlockView.Mcq mcq(McqBlock mcq, boolean reused) {
        return new BlockView.Mcq(mcq.id(), mcq.multiple(), blocks(mcq.statement()),
                mcq.choices().stream().map(McqChoice::text).toList(),
                SeededShuffle.of(IntStream.range(0, mcq.choices().size()).boxed().toList(), mcq.id()),
                QuestionTimeEstimator.minutes(mcq), hints(mcq.id(), mcq.hints()), progressOf(mcq.id()), reused, mcq.hook());
    }

    private BlockView.Exercise exercise(ExerciseBlock exercise, boolean reused) {
        return new BlockView.Exercise(exercise.id(), exercise.type().attributeValue(), blocks(exercise.statement()),
                input(exercise), QuestionTimeEstimator.minutes(exercise), hints(exercise.id(), exercise.hints()),
                progressOf(exercise.id()), reused, exercise.hook());
    }

    private HintsView hints(String id, List<ExerciseHint> hints) {
        int revealed = Math.min(progress.getOrDefault(id, ExerciseProgress.NONE).hintsRevealed(), hints.size());
        return new HintsView(hints.size(), hints.subList(0, revealed).stream().map(hint -> blocks(hint.content())).toList());
    }

    private ProgressView progressOf(String id) {
        return ProgressView.of(progress.getOrDefault(id, ExerciseProgress.NONE), Optional.ofNullable(answered.get(id)));
    }

    private static InputView input(ExerciseBlock exercise) {
        if (exercise.type() == ExerciseType.FREE) {
            return new InputView.Free(exercise.paper(), exercise.rubric().isPresent());
        }
        if (exercise.answer().isEmpty()) {
            return new InputView.Unreadable();
        }
        Answer answer = exercise.answer().get();
        return switch (answer) {
            case SingleAnswer single -> switch (single.expected()) {
                case NumberExpectation number -> new InputView.Number(number.unit().orElse(null));
                case TextExpectation _, ChoiceExpectation _ -> new InputView.Text();
            };
            case FillAnswer fill -> new InputView.Fill(fill.gaps().stream().map(gap -> gap(exercise.id(), gap)).toList());
            case OrderAnswer order -> new InputView.Order(SeededShuffle.of(order.items(), exercise.id()));
            case MatchAnswer match -> new InputView.Match(
                    match.pairs().stream().map(MatchPair::left).toList(),
                    SeededShuffle.of(match.pairs().stream().map(MatchPair::right).toList(), exercise.id()));
        };
    }

    private static InputView.Gap gap(String exerciseId, FillGap gap) {
        Expectation expected = gap.expected();
        return switch (expected) {
            case TextExpectation _ -> new InputView.Gap(gap.number(), "text", null, null);
            case NumberExpectation number -> new InputView.Gap(gap.number(), "number", null, number.unit().orElse(null));
            case ChoiceExpectation choice -> new InputView.Gap(gap.number(), "choice",
                    SeededShuffle.of(choice.options(), exerciseId + "#" + gap.number()), null);
        };
    }
}
