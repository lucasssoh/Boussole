package io.github.lucasssoh.boussole.core.learn;

import io.github.lucasssoh.boussole.format.model.Course;
import java.util.Optional;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;

/** One course: its syllabus, its lexicon, and what the learner has finished. */
public final class OpenCourse {

    private final CourseLookup lookup;
    private final CourseOverviews overviews;
    private final ContentRepository content;
    private final TrackColors colors;

    public OpenCourse(ContentRepository content, ProgressRepository progress) {
        this.lookup = new CourseLookup(content);
        this.overviews = new CourseOverviews(progress);
        this.content = content;
        this.colors = new TrackColors(progress);
    }

    /** In {@code language} when the track exists in it, else in its first language. */
    public CourseOverview open(String subject, Optional<String> language) {
        Course course = lookup.course(subject, language);
        return overviews.of(course, CourseVersions.languages(lookup.versions(subject)), colors.of(content.courses()).get(subject));
    }
}
