package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.util.List;
import java.util.Optional;

/**
 * A plane with two axes that Boussole draws itself: points, segments and arrows between them,
 * filled shapes (rectangles and polygons) and straight lines, written as lines of text. Each list
 * keeps the order of the lines.
 */
public record PlaneBlock(String label, Range x, Range y, Optional<String> xLabel, Optional<String> yLabel, List<Point> points,
        List<Segment> segments, List<Shape> shapes, List<Line> lines, SourcePosition position) implements Block {

    public PlaneBlock {
        points = List.copyOf(points);
        segments = List.copyOf(segments);
        shapes = List.copyOf(shapes);
        lines = List.copyOf(lines);
    }

    /** What an axis shows, from {@code from} to {@code to}, {@code from < to}. */
    public record Range(double from, double to) {

        public boolean contains(double value) {
            return value >= from && value <= to;
        }
    }

    /** A place of the plane. */
    public record Coordinate(double x, double y) {
    }

    /** A named point, drawn as a dot with its label, or its ID when it has none. */
    public record Point(String id, Optional<String> label, Coordinate at, boolean emphasized) {
    }

    /** A segment between two points, an arrow when {@code arrow}, with an optional label. */
    public record Segment(String from, String to, boolean arrow, Optional<String> label, boolean emphasized) {
    }

    /**
     * A filled shape: a rectangle given by two opposite corners ({@code rectangle}), or a polygon by
     * its corners in order, three or more.
     */
    public record Shape(boolean rectangle, List<Coordinate> corners, Optional<String> label, boolean emphasized) {

        public Shape {
            corners = List.copyOf(corners);
        }
    }

    /**
     * A straight line, as written ({@code equation}): {@code y = slope·x + intercept}, or {@code x =
     * intercept} when {@code vertical}.
     */
    public record Line(String equation, double slope, double intercept, boolean vertical, Optional<String> label, boolean emphasized) {
    }
}
