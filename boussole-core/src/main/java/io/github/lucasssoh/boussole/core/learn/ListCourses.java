package io.github.lucasssoh.boussole.core.learn;

import io.github.lucasssoh.boussole.format.model.Course;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import java.util.List;

/**
 * Every track the learner follows, once each whatever its number of languages, with what they
 * have finished, where to resume, and its colour: a track listed for the first time is given one.
 */
public final class ListCourses {

    private final ContentRepository content;
    private final CourseOverviews overviews;
    private final TrackColors colors;

    public ListCourses(ContentRepository content, ProgressRepository progress) {
        this.content = content;
        this.overviews = new CourseOverviews(progress);
        this.colors = new TrackColors(progress);
    }

    /** {@code language}: the one to show a track in when it exists in several, such as the interface's. */
    public List<CourseOverview> list(Optional<String> language) {
        List<Course> courses = content.courses();
        Map<String, Integer> color = colors.of(courses);
        Map<String, List<Course>> tracks = courses.stream()
                .collect(Collectors.groupingBy(course -> course.subject().id(), LinkedHashMap::new, Collectors.toList()));
        return tracks.values().stream()
                .map(versions -> overviews.of(CourseVersions.pick(versions, language), CourseVersions.languages(versions),
                        color.get(versions.get(0).subject().id())))
                .toList();
    }
}
