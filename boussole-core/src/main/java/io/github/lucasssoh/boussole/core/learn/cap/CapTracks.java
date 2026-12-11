package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.core.learn.reward.SessionFinishedRecord;
import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.ExamImportance;
import io.github.lucasssoh.boussole.format.model.SessionKind;
import io.github.lucasssoh.boussole.format.model.SyllabusChapter;
import io.github.lucasssoh.boussole.format.model.SyllabusSession;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * A track of the learner as the Heading sees it: what the exam asks of each session left, the
 * trunk, and the minutes each takes at the learner's pace.
 *
 * <p>The trunk is the key sessions and, from one to the next, every session they need. A track
 * that marks none takes its final mock exam and what it needs instead; one without a final mock
 * exam either keeps every session the exam asks.
 */
final class CapTracks {

    private CapTracks() {
    }

    static TrackPace pace(Course course, CapSettings settings, List<SessionFinishedRecord> history) {
        Map<String, Integer> planned = new HashMap<>();
        for (SyllabusChapter chapter : course.syllabus().chapters()) {
            for (SyllabusSession entry : chapter.sessions()) {
                if (entry.kind() == SessionKind.LESSON) {
                    planned.put(entry.id(), entry.duration());
                }
            }
        }
        String subject = course.subject().id();
        return TrackPace.of(subject, planned, history, settings.pace(subject));
    }

    static CapTrackSettings settings(Course course, CapSettings settings, TrackPace pace) {
        String subject = course.subject().id();
        return new CapTrackSettings(subject, course.subject().name(), course.subject().lang(), settings.exam(subject),
                settings.confidence(subject), pace,
                course.syllabus().chapters().stream()
                        .map(chapter -> new CapTrackSettings.Chapter(chapter.id(), chapter.title(), chapter.exam(),
                                settings.importance(subject, chapter.id())))
                        .toList());
    }

    static CapTrack track(Course course, CapExam exam, CapSettings settings, Set<String> finished, TrackPace pace) {
        String subject = course.subject().id();
        Set<String> written = course.sessions().stream().map(session -> session.entry().id()).collect(Collectors.toSet());
        Map<String, Left> left = new LinkedHashMap<>();
        for (SyllabusChapter chapter : course.syllabus().chapters()) {
            for (SyllabusSession entry : chapter.sessions()) {
                if (written.contains(entry.id()) && !finished.contains(entry.id())) {
                    List<String> needs = course.prerequisites(chapter, entry).stream()
                            .flatMap(id -> sessionOf(subject, id).stream())
                            .filter(id -> !finished.contains(id))
                            .toList();
                    left.put(entry.id(), new Left(chapter, entry, settings.importance(subject, chapter.id()).orElse(entry.exam()), needs));
                }
            }
        }
        Optional<String> finalExam = course.syllabus().finalExam().map(SyllabusSession::id).filter(left::containsKey);
        Set<String> trunk = trunk(left, finalExam);
        List<CapSession> queue = new ArrayList<>();
        List<CapSession> useful = new ArrayList<>();
        List<CapSession> out = new ArrayList<>();
        Optional<CapSession> mock = Optional.empty();
        for (Left session : left.values()) {
            CapSession planned = session(subject, session, trunk.contains(session.entry.id()), opens(left, session.entry.id()), pace);
            if (finalExam.filter(session.entry.id()::equals).isPresent()) {
                mock = Optional.of(planned).filter(held -> held.trunk() || held.importance() != ExamImportance.NONE);
            } else if (planned.trunk()) {
                queue.add(planned);
            } else if (planned.importance() == ExamImportance.NONE) {
                out.add(planned);
            } else {
                useful.add(planned);
            }
        }
        queue.addAll(useful);
        return new CapTrack(subject, exam, settings.confidence(subject), queue, mock, out);
    }

    private static Set<String> trunk(Map<String, Left> left, Optional<String> finalExam) {
        Set<String> key = left.values().stream().filter(session -> session.importance == ExamImportance.KEY)
                .map(session -> session.entry.id()).collect(Collectors.toSet());
        if (key.isEmpty() && finalExam.isPresent()) {
            key = Set.of(finalExam.get());
        } else if (key.isEmpty()) {
            key = left.values().stream().filter(session -> session.importance != ExamImportance.NONE)
                    .map(session -> session.entry.id()).collect(Collectors.toSet());
        }
        Set<String> trunk = new HashSet<>();
        Deque<String> next = new ArrayDeque<>(key);
        while (!next.isEmpty()) {
            String id = next.pop();
            if (left.containsKey(id) && trunk.add(id)) {
                next.addAll(left.get(id).needs);
            }
        }
        return trunk;
    }

    /** The title of the first session left that needs this one. */
    private static Optional<String> opens(Map<String, Left> left, String id) {
        return left.values().stream().filter(session -> session.needs.contains(id)).map(session -> session.entry.title()).findFirst();
    }

    private static CapSession session(String subject, Left session, boolean trunk, Optional<String> opens, TrackPace pace) {
        SyllabusSession entry = session.entry;
        int minutes = entry.kind() == SessionKind.LESSON ? pace.lesson(entry.duration()) : entry.duration();
        return new CapSession(subject, entry.id(), entry.title(), session.chapter.title(), entry.kind(), entry.duration(), minutes,
                session.importance, trunk, session.needs, opens);
    }

    /** The session a full ID names in this subject: {@code <subject>.<chapter>.<session>}. */
    private static Optional<String> sessionOf(String subject, String id) {
        int session = id.lastIndexOf('.');
        int chapter = session < 0 ? -1 : id.lastIndexOf('.', session - 1);
        return chapter > 0 && id.substring(0, chapter).equals(subject) ? Optional.of(id.substring(session + 1)) : Optional.empty();
    }

    /** A session not finished yet, with what the exam asks of it and the sessions not finished it needs. */
    private record Left(SyllabusChapter chapter, SyllabusSession entry, ExamImportance importance, List<String> needs) {
    }
}
