package io.github.lucasssoh.boussole.format.parse;

import static io.github.lucasssoh.boussole.format.fixture.Snippets.exercise;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.diagnostic.Diagnostic;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.load.SessionFileReader;
import io.github.lucasssoh.boussole.format.model.SessionContent;
import io.github.lucasssoh.boussole.format.model.answer.FillAnswer;
import io.github.lucasssoh.boussole.format.model.answer.MatchAnswer;
import io.github.lucasssoh.boussole.format.model.answer.MatchPair;
import io.github.lucasssoh.boussole.format.model.answer.SingleAnswer;
import io.github.lucasssoh.boussole.format.model.expectation.ChoiceExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.NumberExpectation;
import io.github.lucasssoh.boussole.format.model.expectation.TextExpectation;
import io.github.lucasssoh.boussole.format.model.answer.OrderAnswer;
import io.github.lucasssoh.boussole.format.model.expectation.Rational;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.block.FileVideoSource;
import io.github.lucasssoh.boussole.format.model.block.LandmarkBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import io.github.lucasssoh.boussole.format.model.block.LinkBlock;
import io.github.lucasssoh.boussole.format.model.block.ProjectBlock;
import io.github.lucasssoh.boussole.format.model.block.McqChoice;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.LinkInlineDirective;
import io.github.lucasssoh.boussole.format.model.block.VideoBlock;
import io.github.lucasssoh.boussole.format.model.block.AlgorithmBlock;
import io.github.lucasssoh.boussole.format.model.block.AlgorithmLine;
import io.github.lucasssoh.boussole.format.model.block.GraphBlock;
import io.github.lucasssoh.boussole.format.model.block.GraphEdge;
import io.github.lucasssoh.boussole.format.model.block.GraphLayout;
import io.github.lucasssoh.boussole.format.model.block.GraphNode;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock;
import io.github.lucasssoh.boussole.format.model.block.GraphPoint;
import java.util.Optional;
import io.github.lucasssoh.boussole.format.model.part.NotionPart;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** The problems a session file shows on its own, found while it is read. */
class SessionParsingTest {

    private final DiagnosticCollector diagnostics = new DiagnosticCollector();

    private SessionContent parse(String body) {
        return SessionFileReader.read("---\nid: s1\nobjectives: [Faire.]\n---\n" + body, "s1.md", diagnostics);
    }

    private List<String> messages(DiagnosticCode code) {
        return diagnostics.list().stream().filter(d -> d.code() == code).map(Diagnostic::message).toList();
    }

    private ExerciseBlock onlyExercise(SessionContent session) {
        return session.blocks().filter(ExerciseBlock.class::isInstance).map(ExerciseBlock.class::cast).findFirst().orElseThrow();
    }

    private static String exerciseOfType(String attributes, String answer) {
        return "::::exercise{#e1 " + attributes + "}\nQuestion ?\n\n:::answer\n" + answer
                + "\n:::\n\n:::solution\nSolution.\n:::\n::::\n";
    }

    @Nested
    class Structure {

        @Test
        void containersNestByTheirColons() {
            SessionContent session = parse(":::::warmup\n" + exercise("w1") + ":::::\n\n## A {#a}\n\nTexte.\n");

            assertThat(diagnostics.list()).isEmpty();
            assertThat(session.parts()).hasSize(2);
            assertThat(onlyExercise(session).hints()).hasSize(1);
        }

        @Test
        void linesAreCountedFromTheTopOfTheFile() {
            parse("Texte.\n\n:::exemple\n:::\n");

            assertThat(diagnostics.list()).singleElement()
                    .satisfies(diagnostic -> assertThat(diagnostic.position()).hasToString("s1.md:7"));
        }

        @Test
        void nothingInFencedCodeIsADirective() {
            SessionContent session = parse("## A {#a}\n\n```\n:::example\n# pas un titre\n```\n");

            assertThat(diagnostics.list()).isEmpty();
            assertThat(session.parts().getFirst().blocks()).singleElement().isInstanceOf(ProseBlock.class);
        }

        @Test
        void aContainerIsClosed() {
            parse("## A {#a}\n\n:::example\nTexte.\n");

            assertThat(messages(DiagnosticCode.F026)).containsExactly("`example` is never closed");
        }

        @Test
        void aClosingLineClosesAnOpenContainer() {
            parse("## A {#a}\n\n::::\n");

            assertThat(messages(DiagnosticCode.F026)).singleElement().asString().contains("no container is open");
        }

        @Test
        void aSessionHasNoLevelOneHeading() {
            parse("# Titre\n");

            assertThat(messages(DiagnosticCode.F012)).hasSize(1);
        }

        @Test
        void aNotionHasAnId() {
            SessionContent session = parse("## Sans ID\n\nTexte.\n");

            assertThat(messages(DiagnosticCode.F013)).singleElement().asString().contains("{#an-id}");
            assertThat(session.parts().getFirst()).isInstanceOf(NotionPart.class);
        }

        @Test
        void textBeforeTheFirstNotionIsAnIntroduction() {
            SessionContent session = parse("Introduction.\n\n## A {#a}\n\nTexte.\n");

            assertThat(session.parts()).extracting(part -> part.getClass().getSimpleName())
                    .containsExactly("TextPart", "NotionPart");
        }

        @Test
        void aSessionStartsWithItsFrontMatter() {
            SessionFileReader.read("## A {#a}\n", "s1.md", diagnostics);

            assertThat(messages(DiagnosticCode.F001)).singleElement().asString().contains("front matter");
        }
    }

    @Nested
    class Directives {

        @Test
        void anUnknownDirectiveIsReported() {
            parse(":::exemple\nTexte.\n:::\n");

            assertThat(messages(DiagnosticCode.F020)).containsExactly("unknown directive `exemple`");
        }

        @Test
        void aDirectiveHasItsKind() {
            parse(":::video{youtube=aircAruvnKk}\n:::\n::example\n");

            assertThat(messages(DiagnosticCode.F020)).containsExactly(
                    "`video` is a one-line directive: ::video",
                    "`example` is a container: :::example … :::");
        }

        @Test
        void aDirectiveIsInItsPlace() {
            parse(":::example\n::ref{id=e1}\n:::\n\n:::hint\nIndice.\n:::\n\n:::example\n:::::warmup\n:::::\n:::\n");

            assertThat(messages(DiagnosticCode.F020)).containsExactly(
                    "`ref` is not allowed in `example`",
                    "`hint` is only allowed inside `exercise` or `mcq`, as :::hint",
                    "`warmup` is only allowed at the top level of a session");
        }

        @Test
        void attributesAreKnownAndRequiredOnesGiven() {
            parse("::video[Vue]{youtube=aircAruvnKk speed=2}\n::pdf[Cours]\n:::example{x}\n:::\n");

            assertThat(messages(DiagnosticCode.F027)).containsExactly(
                    "`speed` is not an attribute of `video`",
                    "`pdf` needs the attribute `src`",
                    "`x` is not an attribute of `example`");
        }

        @Test
        void attributeValuesAreChecked() {
            parse("::video{youtube=court}\n::video{youtube=aircAruvnKk start=1:00 end=0:30}\n::pdf{src=a.pdf page=zero}\n");

            assertThat(messages(DiagnosticCode.F027)).containsExactly(
                    "`video`: `youtube` must be the 11-character ID of a video, not `court`",
                    "`video`: `end` must come after `start`",
                    "`pdf`: `page` must be a whole number, not `zero`");
        }

        @Test
        void aWebPageIsCitedAsABlockOrInASentence() {
            SessionContent session = parse("::link[La documentation de Python]{url=https://docs.python.org/3/}\n\n"
                    + "Voir :link[la page de la PEP 8]{url=https://peps.python.org/pep-0008/}.\n\n"
                    + "::link[Mauvais]{url=docs.python.org}\n\nEt :link[ici]{url=ftp://exemple.org}.\n");

            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(LinkBlock.class,
                    link -> assertThat(link.url()).isEqualTo("https://docs.python.org/3/"));
            assertThat(session.blocks().filter(ProseBlock.class::isInstance).map(ProseBlock.class::cast)
                    .flatMap(prose -> prose.inlines().stream()).filter(LinkInlineDirective.class::isInstance).toList()).hasSize(1);
            assertThat(messages(DiagnosticCode.F027)).containsExactly(
                    "`link`: `url` must be a whole web address, such as `https://docs.python.org/3/`, not `docs.python.org`",
                    "`link`: `url` must be a whole web address, such as `https://docs.python.org/3/`, not `ftp://exemple.org`");
        }

        @Test
        void aProjectNamesAFolderOfFilesForTheLearnersEditor() {
            SessionContent session = parse("::project[L'atelier, de zéro]{folder=atelier}\n\n"
                    + "::project{folder=sans-titre}\n\n::project[Chemin]{folder=../ailleurs}\n\n::project[Rien]\n");

            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(ProjectBlock.class, project -> {
                assertThat(project.label()).isEqualTo("L'atelier, de zéro");
                assertThat(project.folder()).isEqualTo("atelier");
            });
            assertThat(messages(DiagnosticCode.F052)).containsExactly(
                    "project `sans-titre` has no title: say what the learner does with it, `::project[L'atelier, de zéro]{folder=sans-titre}`");
            assertThat(messages(DiagnosticCode.F027)).hasSize(2).first().asString().isEqualTo(
                    "`project`: `folder` must be the name of a folder of cursus/projects/, in lowercase letters, digits and dashes, such as `atelier`, not `../ailleurs`");
        }

        @Test
        void aVideoComesFromYoutubeOrFromAFileNeverBoth() {
            SessionContent session = parse("::video[Cours 3]{src=enregistrements/cours3.mp4 start=12:30}\n"
                    + "::video[Les deux]{youtube=aircAruvnKk src=a.mp4}\n::video[Aucune]\n::video[Vieux format]{src=cours1.avi}\n");

            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(VideoBlock.class, video -> {
                assertThat(video.source()).isInstanceOfSatisfying(FileVideoSource.class,
                        local -> assertThat(local.file().file()).isEqualTo("enregistrements/cours3.mp4"));
                assertThat(video.start()).contains(Duration.ofSeconds(750));
            });
            assertThat(messages(DiagnosticCode.F027)).containsExactly(
                    "`video`: `youtube` or `src` is needed, one of them: `youtube=<video ID>` for YouTube, `src=<file>` for a video of the sources folder",
                    "`video`: `youtube` or `src` is needed, one of them: `youtube=<video ID>` for YouTube, `src=<file>` for a video of the sources folder");
            assertThat(messages(DiagnosticCode.F038)).singleElement().asString().startsWith("`cours1.avi` may not play in a browser");
        }

        @Test
        void aVideoSegmentIsRead() {
            SessionContent session = parse("::video[Vue]{youtube=aircAruvnKk start=2:10 end=1:02:03}\n");

            Block video = session.blocks().findFirst().orElseThrow();
            assertThat(video).isInstanceOfSatisfying(VideoBlock.class, found -> {
                assertThat(found.start()).contains(Duration.ofSeconds(130));
                assertThat(found.end()).contains(Duration.ofSeconds(3723));
            });
        }
    }

    @Test
    void anObjectiveHoldingAColonSaysToQuoteIt() {
        SessionFileReader.read("---\nid: s1\nobjectives:\n  - Lire un diagnostic : du fichier au message.\n---\n## A {#a}\n",
                "s1.md", diagnostics);

        assertThat(messages(DiagnosticCode.F001)).anySatisfy(message -> assertThat(message)
                .contains("each item of `objectives` must be a single value", "put it in quotes"));
    }

    @Nested
    class Graphs {

        @Test
        void nodesAndEdgesAreReadInTheOrderTheyAppear() {
            SessionContent session = parse("""
                    :::graph[Plus court chemin]{layout=layers}
                    s "Source" !
                    s -> a : 4
                    s -> b : 2 !
                    a -- b
                    :::
                    """);

            assertThat(diagnostics.list()).isEmpty();
            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(GraphBlock.class, graph -> {
                assertThat(graph.label()).isEqualTo("Plus court chemin");
                assertThat(graph.layout()).isEqualTo(GraphLayout.LAYERS);
                assertThat(graph.nodes()).containsExactly(
                        new GraphNode("s", Optional.of("Source"), Optional.empty(), true),
                        new GraphNode("a", Optional.empty(), Optional.empty(), false),
                        new GraphNode("b", Optional.empty(), Optional.empty(), false));
                assertThat(graph.edges()).containsExactly(
                        new GraphEdge("s", "a", true, Optional.of("4"), false),
                        new GraphEdge("s", "b", true, Optional.of("2"), true),
                        new GraphEdge("a", "b", false, Optional.empty(), false));
            });
        }

        @Test
        void placesGivenByTheAuthorAreKept() {
            SessionContent session = parse(":::graph\nu @ 0,0\nv @ 2,1\nu -- v\n:::\n");

            GraphBlock graph = (GraphBlock) session.blocks().findFirst().orElseThrow();
            assertThat(graph.placedByAuthor()).isTrue();
            assertThat(graph.nodes().get(1).at()).contains(new GraphPoint(2, 1));
        }

        @Test
        void eachMistakeSaysWhatToWrite() {
            parse("""
                    :::graph
                    a => b
                    a -> a
                    a @ 0,0
                    a
                    :::
                    :::graph
                    u @ 0,0
                    u -- v
                    w @ 0,0
                    :::
                    """);

            assertThat(messages(DiagnosticCode.F037)).containsExactly(
                    "`a => b` is neither a node (`a \"Label\" @ 0,1`) nor an edge (`a -> b : 3` or `a -- b`), with `!` at the end to make it stand out",
                    "`a` is linked to itself: a loop is not drawn, say it in the text",
                    "node `a` is given twice: write it on one line",
                    "either every node gives its place with `@ x,y`, or none does; missing: v",
                    "`u` and `w` are both at 0,0");
        }

        @Test
        void aLargeGraphIsAWarning() {
            StringBuilder body = new StringBuilder(":::graph{layout=row}\n");
            for (int index = 0; index < 13; index++) {
                body.append("n").append(index).append(" -> n").append(index + 1).append('\n');
            }
            parse(body.append(":::\n").toString());

            assertThat(messages(DiagnosticCode.P011)).singleElement().asString().startsWith("this graph has 14 nodes");
        }
    }

    @Nested
    class Planes {

        @Test
        void pointsSegmentsShapesAndLinesAreReadWithTheirAxes() {
            SessionContent session = parse("""
                    :::plane[Les états du sac]{x=0..7 y=0..10 xlabel="capacité" ylabel="valeur"}
                    A "(3, 4)" @ 3,4
                    B @ 4,5 !
                    A -> B : prendre
                    A -- B
                    rect 0,0 7,9 "capacité"
                    polygon 0,0 A 0,4 !
                    line y = 1.4x
                    line y = -0,5x + 3 "budget" !
                    line y = 2 - x
                    line x = 3
                    :::
                    """);

            assertThat(diagnostics.list()).isEmpty();
            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(PlaneBlock.class, plane -> {
                assertThat(plane.label()).isEqualTo("Les états du sac");
                assertThat(plane.x()).isEqualTo(new PlaneBlock.Range(0, 7));
                assertThat(plane.y()).isEqualTo(new PlaneBlock.Range(0, 10));
                assertThat(plane.xLabel()).contains("capacité");
                assertThat(plane.points()).containsExactly(
                        new PlaneBlock.Point("A", Optional.of("(3, 4)"), new PlaneBlock.Coordinate(3, 4), false),
                        new PlaneBlock.Point("B", Optional.empty(), new PlaneBlock.Coordinate(4, 5), true));
                assertThat(plane.segments()).containsExactly(
                        new PlaneBlock.Segment("A", "B", true, Optional.of("prendre"), false),
                        new PlaneBlock.Segment("A", "B", false, Optional.empty(), false));
                assertThat(plane.shapes()).containsExactly(
                        new PlaneBlock.Shape(true, List.of(new PlaneBlock.Coordinate(0, 0), new PlaneBlock.Coordinate(7, 9)),
                                Optional.of("capacité"), false),
                        new PlaneBlock.Shape(false, List.of(new PlaneBlock.Coordinate(0, 0), new PlaneBlock.Coordinate(3, 4),
                                new PlaneBlock.Coordinate(0, 4)), Optional.empty(), true));
                assertThat(plane.lines()).containsExactly(
                        new PlaneBlock.Line("y = 1.4x", 1.4, 0, false, Optional.empty(), false),
                        new PlaneBlock.Line("y = -0,5x + 3", -0.5, 3, false, Optional.of("budget"), true),
                        new PlaneBlock.Line("y = 2 - x", -1, 2, false, Optional.empty(), false),
                        new PlaneBlock.Line("x = 3", 0, 3, true, Optional.empty(), false));
            });
        }

        @Test
        void withoutRangesTheAxesGoFromZeroToTen() {
            PlaneBlock plane = (PlaneBlock) parse(":::plane\nline y = x\n:::\n").blocks().findFirst().orElseThrow();

            assertThat(plane.x()).isEqualTo(new PlaneBlock.Range(0, 10));
            assertThat(plane.y()).isEqualTo(new PlaneBlock.Range(0, 10));
        }

        @Test
        void eachMistakeSaysWhatToWrite() {
            parse("""
                    :::plane
                    A @ 1,1
                    A @ 2,2
                    A => B
                    A -> C
                    rect 0,0
                    polygon 0,0 D 1,1
                    line y = x^2
                    :::
                    :::plane{x=5..1}
                    A @ 1,1
                    :::
                    :::plane
                    :::
                    """);

            assertThat(messages(DiagnosticCode.F055)).containsExactly(
                    "point `A` is given twice: write it on one line",
                    "`A => B` is neither a point (`A \"Label\" @ 3,4`), a segment (`A -> B : label` or `A -- B`), a rectangle "
                            + "(`rect 0,0 7,9 \"Label\"`), a polygon (`polygon 0,0 3,0 A`) nor a line (`line y = 1.4x + 2` or `line x = 3`), "
                            + "with `!` at the end to make it stand out",
                    "`rect 0,0`: a rectangle takes two opposite corners, such as `rect 0,0 7,9`",
                    "`line y = x^2` is not a line Boussole can draw: write `line y = 1.4x + 2`, `line y = 3` or `line x = 3`",
                    "point `C` is not placed: give it a line of its own, such as `C @ 1,2`",
                    "point `D` is not placed: give it a line of its own, such as `D @ 1,2`, or write its place, such as `1,2`",
                    "`plane` is empty: write one item per line, such as `A \"(3, 4)\" @ 3,4` or `line y = 2x`");
            assertThat(messages(DiagnosticCode.F027)).singleElement().asString()
                    .contains("`x=0..10` or `x=-2..2`, not `5..1`");
        }

        @Test
        void aPointBeyondTheAxesIsAWarning() {
            parse(":::plane{x=0..5 y=0..5}\nA @ 6,1\nrect 0,0 5,7\n:::\n");

            assertThat(messages(DiagnosticCode.P017)).containsExactly(
                    "point `A` at 6,1, a corner at 5,7 lies beyond the axes `x=0..5 y=0..5`: widen them, or it is cut from the drawing");
        }
    }

    @Nested
    class Landmarks {

        @Test
        void aLandmarkKeepsItsIdItsTitleAndWhatItHolds() {
            SessionContent session = parse("""
                    ::::landmark[Le programme de l'exemple du cours]{#pl-cours}
                    $$\\max z = -x_1 + x_2$$

                    :::graph
                    a -> b
                    :::
                    ::::
                    """);

            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(LandmarkBlock.class, landmark -> {
                assertThat(landmark.id()).isEqualTo("pl-cours");
                assertThat(landmark.title()).isEqualTo("Le programme de l'exemple du cours");
                assertThat(landmark.content()).hasSize(2);
            });
            assertThat(messages(DiagnosticCode.F050)).isEmpty();
        }

        @Test
        void eachMistakeSaysWhatToWrite() {
            parse(":::landmark{#vide}\n:::\n");

            assertThat(messages(DiagnosticCode.F050)).containsExactly(
                    "landmark `vide` has no title: say what it is, `:::landmark[Le programme de l'exemple du cours]{#vide}`",
                    "landmark `vide` is empty: put inside it what the learner keeps in view (a program, a table, a graph)");
        }
    }

    @Nested
    class Walkthroughs {

        @Test
        void aWalkthroughKeepsItsStagesInOrder() {
            SessionContent session = parse("""
                    ::::walkthrough[Passer de la phase 1 à la phase 2]
                    :::stage[Le tableau final de la phase 1]
                    | Base | $T^1$ | $t$ |
                    |---|---|---|
                    | (2) | :mark[1/2]{as=pivot} | 1 |
                    :::

                    :::stage[On barre la colonne de $y$]
                    La colonne :mark[$T^y$]{as=out} ne sert plus.

                    :::note
                    $y$ est hors base.
                    :::
                    :::
                    ::::
                    """);

            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(WalkthroughBlock.class, walkthrough -> {
                assertThat(walkthrough.title()).isEqualTo("Passer de la phase 1 à la phase 2");
                assertThat(walkthrough.stages()).extracting(stage -> stage.title())
                        .containsExactly("Le tableau final de la phase 1", "On barre la colonne de $y$");
                assertThat(walkthrough.stages().get(1).content()).hasSize(2);
            });
            assertThat(messages(DiagnosticCode.F051)).isEmpty();
            assertThat(messages(DiagnosticCode.F027)).isEmpty();
        }

        @Test
        void aSolutionMayUnrollTheResolutionStepByStep() {
            parse("""
                    ::::::exercise{#s1-a1 type=numeric}
                    Que vaut $2 \\cdot 3 + 1$ ?

                    :::answer
                    7
                    :::

                    :::::solution
                    ::::walkthrough[Calculer dans l'ordre]
                    :::stage[On multiplie]
                    $2 \\cdot 3 = 6$
                    :::

                    :::stage[On ajoute]
                    $6 + 1 = 7$
                    :::
                    ::::
                    :::::
                    ::::::
                    """);

            assertThat(messages(DiagnosticCode.F051)).isEmpty();
            assertThat(messages(DiagnosticCode.F020)).isEmpty();
        }

        @Test
        void eachMistakeSaysWhatToWrite() {
            parse("""
                    ::::walkthrough
                    Du texte hors d'une étape.

                    :::stage
                    :::
                    ::::

                    :::stage[Seule]
                    Perdue.
                    :::
                    """);

            assertThat(messages(DiagnosticCode.F051)).containsExactly(
                    "a `walkthrough` holds only `stage` parts: put this in a :::stage[…], or before the walkthrough",
                    "a stage has no title: name the move it shows, such as `:::stage[On divise la ligne du pivot]`",
                    "the stage `` is empty: put in it the state it shows (a table, a system, a figure) and a sentence on the move",
                    "the walkthrough has no title: say what it walks through, `::::walkthrough[Passer de la phase 1 à la phase 2]`",
                    "a walkthrough needs at least two stages, it has 1: one :::stage[…] per state, from the first to the last",
                    "`stage` is only allowed inside a `walkthrough`, as :::stage[what this stage shows]");
        }

        @Test
        void aMarkSaysWhatItMarks() {
            parse("Le pivot :mark[2]{as=pivot}, puis :mark[3]{as=red} et :mark[4].");

            assertThat(messages(DiagnosticCode.F027)).containsExactly(
                    "`mark`: `as=red` is not a mark; write `as=pivot` (the pivot), `as=out` (what leaves or is struck out),"
                            + " `as=in` (what enters or is new) or `as=focus` (where to look)",
                    "`mark` needs the attribute `as`");
        }
    }

    @Nested
    class RolesInCode {

        private static final String STATE = """
                ```java {numbers roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"}
                class Porte { private Etat etat = new Fermee(); }
                interface Etat { void ouvrir(Porte p); }
                class Ouverte implements Etat { }
                class Fermee implements Etat { }
                ```
                """;

        @Test
        void aCodeBlockGivesItsRolesAndTheTextNamesThem() {
            SessionContent session = parse(STATE + "\nLa :role[Porte] délègue à son :role[Etat].\n");

            assertThat(diagnostics.list()).isEmpty();
            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(ProseBlock.class,
                    prose -> assertThat(prose.markdown()).startsWith("```java {numbers roles=\"Contexte=Porte; État=Etat; État concret=Ouverte, Fermee\"}"));
        }

        @Test
        void malformedRolesSayWhatToWrite() {
            parse("""
                    ```java {roles=Contexte=Porte}
                    ```

                    ```java {roles="Contexte"}
                    ```

                    ```java {roles="=Porte"}
                    ```

                    ```java {roles="Contexte=Porte(); État=Etat"}
                    ```

                    ```java {roles="Contexte=Porte; État=Porte"}
                    ```

                    ```java {roles="État=Etat; État=Autre"}
                    ```

                    ```java {roles=" ; "}
                    ```

                    ```java {roles="A=a; B=b; C=c; D=d; E=e; F=f; G=g"}
                    ```
                    """);

            assertThat(messages(DiagnosticCode.F053)).containsExactly(
                    "code block: put the roles between double quotes, `roles=\"Contexte=Porte; État=Etat; État concret=Ouverte, Fermee\"`",
                    "code block: the role `Contexte` lists no identifier; write `Contexte=Identifier, Other`, roles separated by `;`",
                    "code block: `=Porte` gives no role name; write the role first, `Contexte=Porte`",
                    "code block: `Porte()` in the role `Contexte` is not an identifier; list names only, separated by commas, such as `Porte, changerEtat`",
                    "code block: `Porte` is in two roles, `Contexte` and `État`; give each identifier one role",
                    "code block: the role `État` is given twice; list all its identifiers once, `État=Etat, Autre`",
                    "code block: `roles` is empty; write each role and its identifiers, `roles=\"Contexte=Porte; État=Etat; État concret=Ouverte, Fermee\"`",
                    "code block: 7 roles, and there are 6 colours; keep the 6 roles that matter most");
        }

        @Test
        void anIdentifierMissingFromTheCodeOrARoleNoBlockListsIsAWarning() {
            parse(":role[Etat] avant le code.\n\n```java {roles=\"Contexte=Porte; État=Etat, Ouvert\"}\nclass Porte { Etat etat; String s = \"Ouverte\"; }\n```\n\n"
                    + ":role[Etat] et :role[Inconnu].\n");

            assertThat(messages(DiagnosticCode.F054)).containsExactly(
                    "`:role[Etat]`: no code block before it lists `Etat` in its `roles`; name an identifier of a code block above, as written in its `roles`",
                    "code block: `Ouvert` (role `État`) is not in its code; write it as the code does, or take it out of `roles`",
                    "`:role[Inconnu]`: no code block before it lists `Inconnu` in its `roles`; name an identifier of a code block above, as written in its `roles`");
        }
    }

    @Nested
    class Algorithms {

        @Test
        void eachLineKeepsItsDepthAndItsText() {
            SessionContent session = parse("""
                    :::algorithm[List Scheduling]
                    Entrée : $m$ machines, les tâches $J_1, …, J_n$

                    pour $j$ de 1 à $n$ faire
                        si une machine est libre alors
                            placer $J_j$ sur la machine la moins chargée   // la première en cas d'égalité
                    retourner l'ordonnancement
                    :::
                    """);

            assertThat(diagnostics.list()).isEmpty();
            assertThat(session.blocks().findFirst().orElseThrow()).isInstanceOfSatisfying(AlgorithmBlock.class, algorithm -> {
                assertThat(algorithm.label()).isEqualTo("List Scheduling");
                assertThat(algorithm.lines()).containsExactly(
                        new AlgorithmLine(0, "Entrée : $m$ machines, les tâches $J_1, …, J_n$"),
                        new AlgorithmLine(0, "pour $j$ de 1 à $n$ faire"),
                        new AlgorithmLine(1, "si une machine est libre alors"),
                        new AlgorithmLine(2, "placer $J_j$ sur la machine la moins chargée   // la première en cas d'égalité"),
                        new AlgorithmLine(0, "retourner l'ordonnancement"));
            });
        }

        @Test
        void itsTitleMayHoldMathsWithBrackets() {
            SessionContent session = parse(":::algorithm[Accepter $a^n b^n$ sur $[0, n]$]\nrefuser\n:::\n");

            assertThat(diagnostics.list()).isEmpty();
            assertThat(((AlgorithmBlock) session.blocks().findFirst().orElseThrow()).label()).isEqualTo("Accepter $a^n b^n$ sur $[0, n]$");
        }

        @Test
        void aTabIsOneLevelLikeFourSpaces() {
            SessionContent session = parse(":::algorithm\ntant que $x > 0$ faire\n\t$x \\gets x - 1$\n:::\n");

            AlgorithmBlock algorithm = (AlgorithmBlock) session.blocks().findFirst().orElseThrow();
            assertThat(algorithm.label()).isEmpty();
            assertThat(algorithm.lines()).extracting(AlgorithmLine::depth).containsExactly(0, 1);
        }

        @Test
        void eachMistakeSaysWhatToWrite() {
            parse("""
                    :::algorithm[Vide]
                    :::
                    ::::algorithm[Avec un bloc]
                    pour chaque tâche faire
                    :::note
                    Une remarque.
                    :::
                    ::::
                    """);

            assertThat(messages(DiagnosticCode.F049)).containsExactly(
                    "`algorithm` is empty: write one step per line, indented under the loop or test that holds it",
                    "`algorithm` holds only lines of pseudo-code: write this step as a line, and put any other block after the algorithm");
        }
    }

        @Nested
    class Exercises {

        @Test
        void anExerciseHasExactlyOneAnswerAndOneSolution() {
            parse("::::exercise{#e1 type=text}\nQuestion ?\n::::\n");

            assertThat(messages(DiagnosticCode.F021)).containsExactly(
                    "`exercise` needs exactly one `answer`, it has 0",
                    "`exercise` needs exactly one `solution`, it has 0");
        }

        @Test
        void aFreeExerciseHasNoAnswer() {
            parse(exerciseOfType("type=free", "oui"));

            assertThat(messages(DiagnosticCode.F021)).singleElement().asString().contains("free exercise has no `answer`");
        }

        private static String freeWithRubric(String attributes, String rubric) {
            return "::::exercise{#e1 type=free " + attributes + "}\nÉcris la fabrique.\n\n:::solution\nSolution.\n:::\n\n:::rubric\n"
                    + rubric + "\n:::\n::::\n";
        }

        @Test
        void aFreeExerciseMayHaveARubricAndBeDoneOnPaper() {
            ExerciseBlock exercise = onlyExercise(parse(freeWithRubric("paper=true minutes=20",
                    "- [2] La classe abstraite déclare `créeMotif()`.\n- [0.5] `Cadre` ne nomme aucune\n  classe concrète.\n- [1,5] Le `main` choisit la fabrique.")));

            assertThat(diagnostics.list()).isEmpty();
            assertThat(exercise.paper()).isTrue();
            assertThat(exercise.rubric()).get().satisfies(rubric -> {
                assertThat(rubric.criteria()).extracting(c -> c.text()).containsExactly(
                        "La classe abstraite déclare `créeMotif()`.", "`Cadre` ne nomme aucune classe concrète.", "Le `main` choisit la fabrique.");
                assertThat(rubric.criteria()).extracting(c -> c.weight()).containsExactly(2.0, 0.5, 1.5);
                assertThat(rubric.total()).isEqualTo(4.0);
            });
        }

        @Test
        void aRubricBelongsToAFreeExercise() {
            parse("::::exercise{#e1 type=text}\nQ ?\n\n:::answer\nx\n:::\n\n:::solution\nx\n:::\n\n:::rubric\n- [1] x\n:::\n::::\n");
            parse("::::mcq{#q1}\nQ ?\n\n- [x] Oui\n- [ ] Non\n  > Non.\n\n:::solution\nOui.\n:::\n\n:::rubric\n- [1] x\n:::\n::::\n");
            parse(":::rubric\n- [1] x\n:::\n");

            assertThat(messages(DiagnosticCode.F047)).containsExactly(
                    "a text exercise is checked by Boussole: remove the `rubric`, or make the exercise `type=free`",
                    "an MCQ is checked by Boussole: remove the `rubric`, or make it an `exercise` with `type=free`");
            assertThat(messages(DiagnosticCode.F020)).contains("`rubric` is only allowed inside a free exercise (`type=free`), as :::rubric");
        }

        @Test
        void eachCriterionHasAWeightAboveZero() {
            parse(freeWithRubric("", "- La fabrique est abstraite.\n- [0] Rien.\n- [beaucoup] Tout.\nUne phrase."));

            assertThat(messages(DiagnosticCode.F048)).containsExactly(
                    "criterion without a weight: write each criterion as `- [2] what the corrector checks`, its weight in brackets",
                    "the weight `0` is not a number above 0: write `[1]`, `[2]` or `[0.5]`, the points the corrector gives",
                    "the weight `beaucoup` is not a number above 0: write `[1]`, `[2]` or `[0.5]`, the points the corrector gives",
                    "`Une phrase.` is not a criterion: write each criterion as `- [2] what the corrector checks`, its weight in brackets");
        }

        @Test
        void aRubricIsNotEmptyAndComesOnce() {
            parse(freeWithRubric("", ""));
            parse("::::exercise{#e2 type=free}\nQ\n\n:::solution\nS\n:::\n\n:::rubric\n- [1] a\n:::\n\n:::rubric\n- [1] b\n:::\n::::\n");

            assertThat(messages(DiagnosticCode.F048)).containsExactly(
                    "the `rubric` is empty: write each criterion as `- [2] what the corrector checks`, its weight in brackets",
                    "a free exercise has one `rubric`: put every criterion in the first");
        }

        @Test
        void onlyAFreeExerciseIsDoneOnPaper() {
            parse(exerciseOfType("type=text paper=true", "x"));

            assertThat(messages(DiagnosticCode.F027)).singleElement().asString().contains("`paper` is not an attribute of a text exercise");
        }

        @Test
        void aMcqHasNoAnswer() {
            parse("::::mcq{#q1}\nQ ?\n\n- [x] Oui\n- [ ] Non\n\n:::answer\nOui\n:::\n\n:::solution\nOui.\n:::\n::::\n");

            assertThat(messages(DiagnosticCode.F021)).singleElement().asString().contains("tick the right choices");
        }

        @Test
        void theTypeIsKnown() {
            parse(exerciseOfType("type=essay", "x"));

            assertThat(messages(DiagnosticCode.F027)).singleElement().asString().contains("must be one of numeric, text, fill, order, match, free");
        }

        @Test
        void anAttributeBelongsToTheType() {
            parse(exerciseOfType("type=text tolerance=1", "x"));

            assertThat(messages(DiagnosticCode.F027)).singleElement().asString().contains("`tolerance` is not an attribute of a text exercise");
        }

        @Test
        void aNumericAnswerIsANumber() {
            parse(exerciseOfType("type=numeric", "quarante-huit"));

            assertThat(messages(DiagnosticCode.F024)).hasSize(1);
        }

        @Test
        void numericAnswersAcceptFractionsAndCommas() {
            ExerciseBlock exercise = onlyExercise(parse(exerciseOfType("type=numeric tolerance=0,01", "3/4\n0,75")));

            assertThat(diagnostics.list()).isEmpty();
            assertThat(exercise.answer()).get().isInstanceOfSatisfying(SingleAnswer.class, answer ->
                    assertThat(answer.expected()).isInstanceOfSatisfying(NumberExpectation.class, number -> {
                        assertThat(number.values()).containsExactly(rational("3/4"), rational("3/4"));
                        assertThat(number.tolerance()).isEqualTo(rational("1/100"));
                    }));
        }

        @Test
        void aRegularExpressionCompiles() {
            parse(exerciseOfType("type=text", "re:(forwarding"));

            assertThat(messages(DiagnosticCode.F025)).hasSize(1);
        }

        @Test
        void fillOrderAndMatchAnswersAreRead() {
            ExerciseBlock fill = onlyExercise(parse(exerciseOfType("type=fill", "1: a | b\n2: re:c+")));
            assertThat(fill.answer()).get().isInstanceOfSatisfying(FillAnswer.class, answer ->
                    assertThat(answer.gaps()).extracting(gap -> ((TextExpectation) gap.expected()).accepted().size())
                            .containsExactly(2, 1));

            ExerciseBlock order = onlyExercise(parse(exerciseOfType("type=order", "1. Physique\n2. Liaison\n3. Réseau")));
            assertThat(order.answer()).get().isInstanceOfSatisfying(OrderAnswer.class,
                    answer -> assertThat(answer.items()).containsExactly("Physique", "Liaison", "Réseau"));

            ExerciseBlock match = onlyExercise(parse(exerciseOfType("type=match", "TCP => transport\nIP => réseau")));
            assertThat(match.answer()).get().isInstanceOfSatisfying(MatchAnswer.class,
                    answer -> assertThat(answer.pairs()).containsExactly(new MatchPair("TCP", "transport"), new MatchPair("IP", "réseau")));

            assertThat(diagnostics.list()).isEmpty();
        }

        @Test
        void aGapIsTypedTextANumberOrAChoice() {
            ExerciseBlock proof = onlyExercise(parse(exerciseOfType("type=fill",
                    "1: x | $x$\n2: number 3/4 ±0.01\n3: choice $\\leq$ | *$\\geq$ | $=$")));

            assertThat(diagnostics.list()).isEmpty();
            assertThat(proof.answer()).get().isInstanceOfSatisfying(FillAnswer.class, answer -> {
                assertThat(answer.gaps().get(0).expected()).isInstanceOf(TextExpectation.class);
                assertThat(answer.gaps().get(1).expected()).isInstanceOfSatisfying(NumberExpectation.class, number -> {
                    assertThat(number.values()).containsExactly(rational("0.75"));
                    assertThat(number.tolerance()).isEqualTo(rational("0.01"));
                });
                assertThat(answer.gaps().get(2).expected()).isInstanceOfSatisfying(ChoiceExpectation.class, choice -> {
                    assertThat(choice.options()).containsExactly("$\\leq$", "$\\geq$", "$=$");
                    assertThat(choice.correctOption()).isEqualTo("$\\geq$");
                });
            });
        }

        @Test
        void aChoiceGapStarsOneOptionAndANumberGapIsANumber() {
            parse(exerciseOfType("type=fill", "1: choice a | b"));
            parse(exerciseOfType("type=fill", "1: choice *a | *b"));
            parse(exerciseOfType("type=fill", "1: number beaucoup"));

            assertThat(messages(DiagnosticCode.F021)).hasSize(2).allMatch(message -> message.contains("one starred"));
            assertThat(messages(DiagnosticCode.F024)).hasSize(1);
        }

        @Test
        void malformedAnswerLinesAreReported() {
            parse(exerciseOfType("type=match", "TCP transport\nIP => réseau"));
            parse(exerciseOfType("type=order", "Physique\nLiaison"));
            parse(exerciseOfType("type=fill", "a | b"));

            assertThat(messages(DiagnosticCode.F021)).containsExactly(
                    "a match answer line reads `left => right`",
                    "an order answer is a list: `1. first item`",
                    "a fill answer line reads `1: answer | other answer`, `2: number 62` or `3: choice *right | wrong`");
        }

        @Test
        void textAfterTheChoicesOfAMcqIsReported() {
            parse("::::mcq{#q1}\nQ ?\n\n- [x] Oui\n- [ ] Non\n\nEt ceci ?\n\n:::solution\nOui.\n:::\n::::\n");

            assertThat(messages(DiagnosticCode.F022)).hasSize(1);
        }

        @Test
        void aTaskListInsideCodeBelongsToTheStatementOfAMcq() {
            SessionContent session = parse("""
                    ::::mcq{#q1}
                    Laquelle de ces écritures est un QCM valide ?

                    ```markdown
                    - [x] Oui
                    - [x] Non
                    ```

                    - [x] La première
                    - [ ] Aucune
                      > Relis la syntaxe des choix.

                    :::solution
                    La première.
                    :::
                    ::::
                    """);

            assertThat(messages(DiagnosticCode.F022)).isEmpty();
            McqBlock mcq = (McqBlock) session.blocks().findFirst().orElseThrow();
            assertThat(mcq.choices()).extracting(McqChoice::text).containsExactly("La première", "Aucune");
        }

        private Rational rational(String text) {
            return Rational.parse(text).orElseThrow();
        }
    }

    @Nested
    class Times {

        @Test
        void anExampleOrAWalkthroughMaySayTheTimeItTakes() {
            SessionContent session = parse("""
                    :::example[Le tableau rempli]{minutes=4}
                    Texte.
                    :::

                    ::::walkthrough[Deux étapes]{minutes=6}
                    :::stage[La première]
                    A.
                    :::

                    :::stage[La seconde]
                    B.
                    :::
                    ::::
                    """);

            assertThat(session.blocks().filter(ExampleBlock.class::isInstance).map(ExampleBlock.class::cast))
                    .singleElement().satisfies(example -> assertThat(example.minutes()).hasValue(4));
            assertThat(session.blocks().filter(WalkthroughBlock.class::isInstance).map(WalkthroughBlock.class::cast))
                    .singleElement().satisfies(walkthrough -> assertThat(walkthrough.minutes()).hasValue(6));
            assertThat(diagnostics.list()).isEmpty();
        }

        @Test
        void aTimeIsAWholeNumberOfMinutes() {
            parse("""
                    :::example[Aucun temps]{minutes=0}
                    Texte.
                    :::

                    ::::walkthrough[En toutes lettres]{minutes=cinq}
                    :::stage[La première]
                    A.
                    :::

                    :::stage[La seconde]
                    B.
                    :::
                    ::::

                    ::::exercise{#s1-a1 type=free minutes=300}
                    Démontre-le.

                    :::solution
                    Ainsi.
                    :::
                    ::::
                    """);

            assertThat(messages(DiagnosticCode.F027)).containsExactly(
                    "`example`: `minutes` is the time it takes at a normal pace, a whole number of minutes from 1 to 240"
                            + " such as `minutes=5`, not `0`",
                    "`walkthrough`: `minutes` is the time it takes at a normal pace, a whole number of minutes from 1 to 240"
                            + " such as `minutes=5`, not `cinq`",
                    "`exercise`: `minutes` is the time it takes at a normal pace, a whole number of minutes from 1 to 240"
                            + " such as `minutes=5`, not `300`");
        }
    }
}
