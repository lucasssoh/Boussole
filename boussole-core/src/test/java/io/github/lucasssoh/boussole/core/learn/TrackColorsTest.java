package io.github.lucasssoh.boussole.core.learn;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.lucasssoh.boussole.format.SubjectInspector;
import io.github.lucasssoh.boussole.format.model.Course;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

/**
 * The colour of each track, on real tracks: the guide and the course format (education), rights
 * and credits (law), and the example on networks (information technology).
 */
class TrackColorsTest {

    private final List<Course> shown = new ArrayList<>(List.of(
            read("../guide/getting-started/en"), read("../guide/course-format/en"), read("../guide/rights-and-credits/en")));
    private final ContentRepository content = () -> List.copyOf(shown);
    private final InMemoryProgressRepository progress = new InMemoryProgressRepository();

    private static Course read(String folder) {
        return new SubjectInspector().inspect(Path.of(folder)).course().orElseThrow();
    }

    private Map<String, Integer> colors() {
        return new ListCourses(content, progress).list(Optional.empty()).stream()
                .collect(Collectors.toMap(track -> track.course().subject().id(), CourseOverview::color));
    }

    @Test
    void each_track_is_given_a_colour_of_the_palette_two_tracks_of_a_domain_never_the_same() {
        Map<String, Integer> colors = colors();

        assertThat(colors).containsOnlyKeys("boussole-guide", "boussole-format", "boussole-credits");
        assertThat(colors.values()).allSatisfy(color -> assertThat(color).isBetween(0, TrackColors.PALETTE - 1));
        assertThat(colors.get("boussole-guide")).isNotEqualTo(colors.get("boussole-format"));
        assertThat(progress.trackColors()).isEqualTo(colors);
    }

    @Test
    void a_colour_is_kept_a_new_track_repaints_no_other() {
        Map<String, Integer> before = colors();
        shown.add(read("../examples/reseaux"));

        Map<String, Integer> after = colors();

        assertThat(after).containsAllEntriesOf(before).containsKey("reseaux");
        assertThat(new OpenCourse(content, progress).open("reseaux", Optional.empty()).color()).isEqualTo(after.get("reseaux"));
    }

    @Test
    void the_learner_chooses_another_colour_kept_from_then_on() {
        colors();
        new ChooseTrackColor(content, progress).choose("boussole-credits", 6);

        assertThat(colors()).containsEntry("boussole-credits", 6);
        assertThatThrownBy(() -> new ChooseTrackColor(content, progress).choose("boussole-credits", TrackColors.PALETTE))
                .isInstanceOf(LearningRuleException.class);
        assertThatThrownBy(() -> new ChooseTrackColor(content, progress).choose("nowhere", 1))
                .isInstanceOf(ContentNotFoundException.class);
    }
}
