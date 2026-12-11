package io.github.lucasssoh.boussole.format.parse.directive;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Coordinate;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Line;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Point;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Range;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Segment;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Shape;
import io.github.lucasssoh.boussole.format.parse.InvalidAttributeException;
import io.github.lucasssoh.boussole.format.parse.ParseContext;
import io.github.lucasssoh.boussole.format.parse.RawNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * {@code :::plane[caption]{x=0..7 y=0..10 xlabel="…" ylabel="…"}}: a plane with two axes, one item per line.
 *
 * <pre>
 * A "(3, 4)" @ 3,4
 * B @ 4,5 !
 * A -> B : prendre
 * rect 0,0 7,9 "capacité"
 * polygon 0,0 A B "faisable"
 * line y = 1.4x + 1 "budget"
 * </pre>
 *
 * A point has an ID and a place, and optionally a label; a segment ({@code --}) or an arrow
 * ({@code ->}) joins two points, with an optional label after {@code :}; a rectangle gives two
 * opposite corners, a polygon three corners or more (places or points); a line is
 * {@code y = a·x + b} or {@code x = c}. Any line may end with {@code !} to make it stand out.
 */
final class PlaneDirectiveParser implements DirectiveParser {

    private static final DirectiveSpec SPEC = new DirectiveSpec("plane", DirectiveKind.CONTAINER, Set.of(),
            Set.of("x", "y", "xlabel", "ylabel"), DirectivePlaces.MEDIA);
    static final Range DEFAULT_RANGE = new Range(0, 10);
    private static final String NUMBER = "-?\\d+(?:\\.\\d+)?";
    private static final String ID = "[\\p{L}\\p{N}_']+";
    private static final String LABEL = "(?:\\s+\"([^\"]*)\")?";
    private static final Pattern RANGE = Pattern.compile("(" + NUMBER + ")\\.\\.(" + NUMBER + ")");
    private static final Pattern POINT = Pattern.compile("(" + ID + ")" + LABEL + "\\s*@\\s*(" + NUMBER + ")\\s*,\\s*(" + NUMBER + ")");
    private static final Pattern SEGMENT = Pattern.compile("(" + ID + ")\\s*(->|--)\\s*(" + ID + ")(?:\\s*:\\s*(.*?))?");
    private static final Pattern SHAPE = Pattern.compile("(rect|polygon)\\s+([^\"]+?)" + LABEL);
    private static final Pattern CORNER = Pattern.compile("(" + NUMBER + ")\\s*,\\s*(" + NUMBER + ")|(" + ID + ")");
    private static final Pattern LINE = Pattern.compile("line\\s+([^\"]+?)" + LABEL);
    private static final String COEFFICIENT = "([+-]?\\d*(?:\\.\\d+)?)";
    private static final Pattern SLOPED = Pattern.compile("y=" + COEFFICIENT + "[*·]?x([+-]\\d+(?:\\.\\d+)?)?");
    private static final Pattern SLOPED_AFTER = Pattern.compile("y=([+-]?\\d+(?:\\.\\d+)?)([+-]\\d*(?:\\.\\d+)?)[*·]?x");
    private static final Pattern FLAT = Pattern.compile("([xy])=([+-]?\\d+(?:\\.\\d+)?)");
    private static final String SHAPES = "a point (`A \"Label\" @ 3,4`), a segment (`A -> B : label` or `A -- B`), a rectangle "
            + "(`rect 0,0 7,9 \"Label\"`), a polygon (`polygon 0,0 3,0 A`) nor a line (`line y = 1.4x + 2` or `line x = 3`), "
            + "with `!` at the end to make it stand out";

    @Override
    public DirectiveSpec spec() {
        return SPEC;
    }

    @Override
    public Optional<Block> parse(CheckedDirective directive, ParseContext context) {
        Range x = range(directive, "x");
        Range y = range(directive, "y");
        Reader reader = new Reader(context);
        for (RawNode child : directive.children()) {
            if (child instanceof RawNode.Text text) {
                for (int index = 0; index < text.lines().size(); index++) {
                    reader.read(text.lines().get(index).strip(), text.line() + index);
                }
            } else {
                reader.fail(child.line(), "`plane` holds only lines of points, segments, shapes and lines");
            }
        }
        return reader.plane(directive, x, y);
    }

    private static Range range(CheckedDirective directive, String axis) {
        return directive.attributes().text(axis).map(value -> {
            Matcher found = RANGE.matcher(value.strip());
            if (!found.matches() || Double.parseDouble(found.group(1)) >= Double.parseDouble(found.group(2))) {
                throw new InvalidAttributeException(axis, "must be a range from the smaller to the larger number, such as `"
                        + axis + "=0..10` or `" + axis + "=-2..2`, not `" + value + "`");
            }
            return new Range(Double.parseDouble(found.group(1)), Double.parseDouble(found.group(2)));
        }).orElse(DEFAULT_RANGE);
    }

    /** Reads the lines of one plane, reporting what it cannot use. */
    private static final class Reader {

        private final ParseContext context;
        private final Map<String, Point> points = new LinkedHashMap<>();
        private final List<Segment> segments = new ArrayList<>();
        private final List<Integer> segmentLines = new ArrayList<>();
        /** The corners of each shape as written, places or point IDs, resolved once every point is known. */
        private final List<List<String>> corners = new ArrayList<>();
        private final List<Shape> shapes = new ArrayList<>();
        private final List<Integer> shapeLines = new ArrayList<>();
        private final List<Line> lines = new ArrayList<>();
        private boolean failed;

        Reader(ParseContext context) {
            this.context = context;
        }

        void read(String line, int number) {
            if (line.isEmpty()) {
                return;
            }
            boolean emphasized = line.equals("!") || line.endsWith(" !");
            String content = emphasized ? line.substring(0, line.length() - 1).strip() : line;
            Matcher shape = SHAPE.matcher(content);
            Matcher straight = LINE.matcher(content);
            Matcher point = POINT.matcher(content);
            Matcher segment = SEGMENT.matcher(content);
            if (shape.matches()) {
                shape(shape, emphasized, number);
            } else if (straight.matches()) {
                line(straight, emphasized, number);
            } else if (point.matches()) {
                point(point, emphasized, number);
            } else if (segment.matches()) {
                segment(segment, emphasized, number);
            } else {
                fail(number, "`" + line + "` is neither " + SHAPES);
            }
        }

        private void point(Matcher point, boolean emphasized, int number) {
            String id = point.group(1);
            if (points.containsKey(id)) {
                fail(number, "point `" + id + "` is given twice: write it on one line");
                return;
            }
            Coordinate at = new Coordinate(Double.parseDouble(point.group(3)), Double.parseDouble(point.group(4)));
            points.put(id, new Point(id, Optional.ofNullable(point.group(2)).filter(text -> !text.isBlank()), at, emphasized));
        }

        private void segment(Matcher segment, boolean emphasized, int number) {
            String from = segment.group(1);
            String to = segment.group(3);
            if (from.equals(to)) {
                fail(number, "`" + from + "` is joined to itself: join two different points");
                return;
            }
            Optional<String> label = Optional.ofNullable(segment.group(4)).map(String::strip).filter(text -> !text.isEmpty());
            segments.add(new Segment(from, to, segment.group(2).equals("->"), label, emphasized));
            segmentLines.add(number);
        }

        private void shape(Matcher shape, boolean emphasized, int number) {
            boolean rectangle = shape.group(1).equals("rect");
            List<String> written = new ArrayList<>();
            Matcher corner = CORNER.matcher(shape.group(2));
            int end = 0;
            while (corner.find()) {
                if (!shape.group(2).substring(end, corner.start()).isBlank()) {
                    break;
                }
                written.add(corner.group());
                end = corner.end();
            }
            if (!shape.group(2).substring(end).isBlank() || (rectangle ? written.size() != 2 : written.size() < 3)) {
                fail(number, "`" + shape.group(1) + " " + shape.group(2).strip() + "`: " + (rectangle
                        ? "a rectangle takes two opposite corners, such as `rect 0,0 7,9`"
                        : "a polygon takes three corners or more, places or points, such as `polygon 0,0 3,0 A`"));
                return;
            }
            corners.add(written);
            shapes.add(new Shape(rectangle, List.of(), Optional.ofNullable(shape.group(3)).filter(text -> !text.isBlank()), emphasized));
            shapeLines.add(number);
        }

        private void line(Matcher straight, boolean emphasized, int number) {
            String equation = straight.group(1).strip();
            String compact = equation.replace(" ", "").replace(',', '.').replace('−', '-').toLowerCase(Locale.ROOT);
            Optional<String> label = Optional.ofNullable(straight.group(2)).filter(text -> !text.isBlank());
            Matcher sloped = SLOPED.matcher(compact);
            Matcher after = SLOPED_AFTER.matcher(compact);
            Matcher flat = FLAT.matcher(compact);
            if (sloped.matches()) {
                double intercept = sloped.group(2) == null ? 0 : Double.parseDouble(sloped.group(2));
                lines.add(new Line(equation, coefficient(sloped.group(1)), intercept, false, label, emphasized));
            } else if (after.matches()) {
                lines.add(new Line(equation, coefficient(after.group(2)), Double.parseDouble(after.group(1)), false, label, emphasized));
            } else if (flat.matches()) {
                double value = Double.parseDouble(flat.group(2));
                lines.add(new Line(equation, 0, value, flat.group(1).equals("x"), label, emphasized));
            } else {
                fail(number, "`line " + equation + "` is not a line Boussole can draw: write `line y = 1.4x + 2`, `line y = 3` or `line x = 3`");
            }
        }

        private static double coefficient(String written) {
            return switch (written) {
                case "", "+" -> 1;
                case "-" -> -1;
                default -> Double.parseDouble(written);
            };
        }

        void fail(int line, String message) {
            failed = true;
            context.report(DiagnosticCode.F055, line, message);
        }

        Optional<Block> plane(CheckedDirective directive, Range x, Range y) {
            int line = directive.line();
            if (points.isEmpty() && shapes.isEmpty() && lines.isEmpty() && !failed) {
                fail(line, "`plane` is empty: write one item per line, such as `A \"(3, 4)\" @ 3,4` or `line y = 2x`");
            }
            for (int index = 0; index < segments.size(); index++) {
                Segment segment = segments.get(index);
                for (String end : List.of(segment.from(), segment.to())) {
                    if (!points.containsKey(end)) {
                        fail(segmentLines.get(index), "point `" + end + "` is not placed: give it a line of its own, such as `" + end + " @ 1,2`");
                    }
                }
            }
            List<Shape> resolved = new ArrayList<>();
            for (int index = 0; index < shapes.size(); index++) {
                Shape shape = shapes.get(index);
                List<Coordinate> places = new ArrayList<>();
                for (String corner : corners.get(index)) {
                    Optional<Coordinate> place = place(corner);
                    if (place.isEmpty()) {
                        fail(shapeLines.get(index), "point `" + corner + "` is not placed: give it a line of its own, such as `" + corner
                                + " @ 1,2`, or write its place, such as `1,2`");
                    }
                    place.ifPresent(places::add);
                }
                resolved.add(new Shape(shape.rectangle(), places, shape.label(), shape.emphasized()));
            }
            if (failed) {
                return Optional.empty();
            }
            outside(line, x, y, resolved);
            return Optional.of(new PlaneBlock(directive.label(), x, y, directive.attributes().text("xlabel"),
                    directive.attributes().text("ylabel"), List.copyOf(points.values()), segments, resolved, lines, context.position(line)));
        }

        private Optional<Coordinate> place(String corner) {
            int comma = corner.indexOf(',');
            if (comma > 0 && corner.substring(0, comma).strip().matches(NUMBER)) {
                return Optional.of(new Coordinate(Double.parseDouble(corner.substring(0, comma).strip()),
                        Double.parseDouble(corner.substring(comma + 1).strip())));
            }
            return Optional.ofNullable(points.get(corner)).map(Point::at);
        }

        /** A point or a corner beyond the axes is cut from the drawing: the author widens the axes or moves it. */
        private void outside(int line, Range x, Range y, List<Shape> shapes) {
            List<String> found = new ArrayList<>();
            points.values().stream().filter(point -> !x.contains(point.at().x()) || !y.contains(point.at().y()))
                    .forEach(point -> found.add("point `" + point.id() + "` at " + text(point.at())));
            shapes.stream().flatMap(shape -> shape.corners().stream()).filter(at -> !x.contains(at.x()) || !y.contains(at.y()))
                    .forEach(at -> found.add("a corner at " + text(at)));
            if (!found.isEmpty()) {
                context.report(DiagnosticCode.P017, line, String.join(", ", found) + " lies beyond the axes `x=" + number(x.from()) + ".."
                        + number(x.to()) + " y=" + number(y.from()) + ".." + number(y.to()) + "`: widen them, or it is cut from the drawing");
            }
        }

        private static String text(Coordinate at) {
            return number(at.x()) + "," + number(at.y());
        }
    }

    /** A number as an author writes it: 3, not 3.0. */
    static String number(double value) {
        return value == Math.rint(value) && Math.abs(value) < 1e15 ? String.valueOf((long) value) : String.valueOf(value);
    }
}
