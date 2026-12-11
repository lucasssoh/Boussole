package io.github.lucasssoh.boussole.server.block;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock.Coordinate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class PlaneViewTest {

    private static final SourcePosition AT = SourcePosition.fileOnly("s1.md");

    @Test
    void a_plane_comes_with_the_places_of_its_segments_the_four_corners_of_a_rectangle_and_the_equation_of_a_line() {
        PlaneBlock plane = new PlaneBlock("Les états", new PlaneBlock.Range(0, 7), new PlaneBlock.Range(0, 10), Optional.of("c"),
                Optional.empty(),
                List.of(new PlaneBlock.Point("A", Optional.of("(3, 4)"), new Coordinate(3, 4), false),
                        new PlaneBlock.Point("B", Optional.empty(), new Coordinate(4, 5), true)),
                List.of(new PlaneBlock.Segment("A", "B", true, Optional.of("prendre"), true)),
                List.of(new PlaneBlock.Shape(true, List.of(new Coordinate(0, 0), new Coordinate(7, 9)), Optional.of("sac"), false)),
                List.of(new PlaneBlock.Line("y = 1.4x", 1.4, 0, false, Optional.empty(), false)), AT);

        BlockView.Plane view = (BlockView.Plane) BlockViewMapper.forContent("").block(plane);

        assertThat(view.x()).isEqualTo(new BlockView.PlaneRangeView(0, 7));
        assertThat(view.xLabel()).isEqualTo("c");
        assertThat(view.yLabel()).isNull();
        assertThat(view.points()).containsExactly(new BlockView.PlanePointView("(3, 4)", 3, 4, false), new BlockView.PlanePointView("B", 4, 5, true));
        assertThat(view.segments()).containsExactly(new BlockView.PlaneSegmentView(3, 4, 4, 5, true, "prendre", true));
        assertThat(view.shapes()).containsExactly(new BlockView.PlaneShapeView(List.of(new BlockView.PlaneCornerView(0, 0),
                new BlockView.PlaneCornerView(7, 0), new BlockView.PlaneCornerView(7, 9), new BlockView.PlaneCornerView(0, 9)), "sac", false));
        assertThat(view.lines()).containsExactly(new BlockView.PlaneLineView(1.4, 0, false, "y = 1.4x", false));
    }
}
