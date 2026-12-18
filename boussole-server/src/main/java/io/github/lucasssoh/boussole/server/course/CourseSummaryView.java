package io.github.lucasssoh.boussole.server.course;

import io.github.lucasssoh.boussole.core.learn.CourseOverview;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.Domain;
import io.github.lucasssoh.boussole.format.model.SyllabusChapter;
import io.github.lucasssoh.boussole.format.model.SyllabusSession;
import io.github.lucasssoh.boussole.server.guide.BundledTracks;
import java.util.List;
import java.util.Set;

/**
 * A subject in the list of subjects. {@code builtIn} marks a track shipped inside Boussole, and
 * {@code starter} the one a new Boussole opens on, shown beside the session to resume; {@code color}
 * is its place in the palette of the interface; {@code domain} its field of knowledge, when it says;
 * {@code chapters} its chapters in order, each with its sessions planned and finished, {@code current}
 * the one of the session to resume.
 */
record CourseSummaryView(
        String id,
        String name,
        String lang,
        List<String> languages,
        String description,
        int planned,
        int written,
        int finished,
        String lastStudied,
        ResumeView resume,
        boolean builtIn,
        boolean starter,
        int color,
        String domain,
        List<ChapterSummaryView> chapters) {

    /** A chapter in the list of subjects. */
    record ChapterSummaryView(String title, int planned, int finished, boolean current) {
    }

    static CourseSummaryView of(CourseOverview overview, Set<String> builtIn) {
        Course course = overview.course();
        return new CourseSummaryView(
                course.subject().id(),
                course.subject().name(),
                course.subject().lang(),
                overview.languages(),
                course.subject().description().orElse(null),
                course.syllabus().chapters().stream().map(SyllabusChapter::sessions).mapToInt(java.util.List::size).sum(),
                course.sessions().size(),
                overview.finishedSessions().size(),
                overview.lastStudied().map(Object::toString).orElse(null),
                ResumeView.of(overview).orElse(null),
                builtIn.contains(course.subject().id()),
                course.subject().id().equals(BundledTracks.STARTER),
                overview.color(),
                course.subject().domain().map(Domain::id).orElse(null),
                course.syllabus().chapters().stream().map(chapter -> chapter(chapter, overview)).toList());
    }

    private static ChapterSummaryView chapter(SyllabusChapter chapter, CourseOverview overview) {
        List<String> sessions = chapter.sessions().stream().map(SyllabusSession::id).toList();
        return new ChapterSummaryView(chapter.title(), sessions.size(),
                (int) sessions.stream().filter(overview.finishedSessions()::contains).count(),
                overview.resume().filter(sessions::contains).isPresent());
    }
}
