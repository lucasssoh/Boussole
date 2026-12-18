package io.github.lucasssoh.boussole.core.learn;

import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.Domain;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * The colour of each track: a place in the palette of the interface, given the first time Boussole
 * lists the track, then kept, so that a new track never repaints another. A track takes the place
 * after the last one given, skipping those its domain already wears: the tracks of a domain are
 * listed together, and two of them never share a colour while the palette lasts. The learner may
 * choose another ({@link ChooseTrackColor}).
 */
final class TrackColors {

    /** The colours of the palette, in their order (web/src/app/shared/subject-color.ts). */
    static final int PALETTE = 7;

    private final ProgressRepository progress;

    TrackColors(ProgressRepository progress) {
        this.progress = progress;
    }

    /** The colour of every track of {@code courses}, those without one given theirs. */
    Map<String, Integer> of(List<Course> courses) {
        Map<String, Integer> colors = new HashMap<>(progress.trackColors());
        for (Course course : courses) {
            String subject = course.subject().id();
            if (colors.containsKey(subject)) {
                continue;
            }
            Optional<Domain> domain = course.subject().domain();
            Set<Integer> worn = courses.stream()
                    .filter(other -> other.subject().domain().equals(domain))
                    .map(other -> colors.get(other.subject().id()))
                    .filter(color -> color != null)
                    .collect(Collectors.toSet());
            int start = colors.size() % PALETTE;
            int color = IntStream.range(0, PALETTE)
                    .map(step -> (start + step) % PALETTE)
                    .filter(place -> !worn.contains(place))
                    .findFirst()
                    .orElse(start);
            progress.saveTrackColor(subject, color);
            colors.put(subject, color);
        }
        return colors;
    }
}
