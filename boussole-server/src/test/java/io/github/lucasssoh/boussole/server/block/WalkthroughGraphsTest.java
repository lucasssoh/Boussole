package io.github.lucasssoh.boussole.server.block;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.GraphBlock;
import io.github.lucasssoh.boussole.format.model.block.GraphEdge;
import io.github.lucasssoh.boussole.format.model.block.GraphLayout;
import io.github.lucasssoh.boussole.format.model.block.GraphNode;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughStage;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class WalkthroughGraphsTest {

    private static final SourcePosition AT = SourcePosition.fileOnly("s1.md");

    private static GraphBlock star(String... order) {
        List<GraphNode> nodes = List.of(order).stream().map(id -> new GraphNode(id, Optional.empty(), Optional.empty(), false)).toList();
        List<GraphEdge> edges = List.of(order).stream().filter(id -> !id.equals("S"))
                .map(id -> new GraphEdge(id, "S", true, Optional.empty(), false)).toList();
        return new GraphBlock("", GraphLayout.CIRCLE, nodes, edges, AT);
    }

    private static Map<String, String> places(BlockView.StageView stage) {
        BlockView.Graph graph = (BlockView.Graph) stage.blocks().get(0);
        return graph.nodes().stream().collect(Collectors.toMap(BlockView.GraphNodeView::id, node -> node.x() + "," + node.y()));
    }

    @Test
    void the_graphs_of_a_walkthrough_keep_the_places_of_the_first_one() {
        WalkthroughBlock walkthrough = new WalkthroughBlock("La table MAC", List.of(
                new WalkthroughStage("A émet", List.<Block>of(star("A", "S", "C", "B")), AT),
                new WalkthroughStage("B répond", List.<Block>of(star("B", "S", "C", "A")), AT),
                new WalkthroughStage("Sans C", List.<Block>of(star("B", "S", "A")), AT)), OptionalInt.empty(), AT);

        BlockView.Walkthrough view = (BlockView.Walkthrough) BlockViewMapper.forContent("").block(walkthrough);

        assertThat(places(view.stages().get(1))).isEqualTo(places(view.stages().get(0)));
        assertThat(places(view.stages().get(0))).containsAllEntriesOf(places(view.stages().get(2)));
    }

    @Test
    void a_graph_with_a_node_the_first_one_has_not_is_placed_on_its_own() {
        WalkthroughBlock walkthrough = new WalkthroughBlock("Un nœud de plus", List.of(
                new WalkthroughStage("Trois", List.<Block>of(star("A", "S", "B")), AT),
                new WalkthroughStage("Quatre", List.<Block>of(star("D", "S", "A", "B")), AT)), OptionalInt.empty(), AT);

        BlockView.Walkthrough view = (BlockView.Walkthrough) BlockViewMapper.forContent("").block(walkthrough);

        assertThat(places(view.stages().get(1))).containsEntry("D", places(view.stages().get(0)).get("A"));
    }
}
