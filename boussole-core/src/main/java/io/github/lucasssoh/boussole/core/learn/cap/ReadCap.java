package io.github.lucasssoh.boussole.core.learn.cap;

import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.CourseVersions;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.core.learn.reward.RewardedSubjects;
import io.github.lucasssoh.boussole.core.learn.reward.SessionFinishedRecord;
import io.github.lucasssoh.boussole.format.model.Course;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The Heading (le Cap): a day by day plan of the sessions of each track until its exam, made again
 * from the progress at each reading. It plans the tracks whose exam is still ahead; without any,
 * it gives only its settings. Each reading keeps the plan of the day, so that the next day can
 * tell what moved after a day passed without a session.
 */
public final class ReadCap {

    /** The latest an added stretch of time may end. */
    static final LocalTime LATEST = LocalTime.of(23, 0);

    private final ContentRepository content;
    private final ProgressRepository progress;
    private final CapRepository cap;
    private final RewardedSubjects rewarded;
    private final Clock clock;

    public ReadCap(ContentRepository content, ProgressRepository progress, CapRepository cap, RewardedSubjects rewarded, Clock clock) {
        this.content = content;
        this.progress = progress;
        this.cap = cap;
        this.rewarded = rewarded;
        this.clock = clock;
    }

    /** {@code language}: the one to show a track in when it exists in several. */
    public Cap read(Optional<String> language) {
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDate today = now.toLocalDate();
        CapSettings settings = cap.settings();
        List<SessionFinishedRecord> history = progress.sessionsFinished();
        List<Course> courses = courses(language);
        Map<String, TrackPace> paces = new HashMap<>();
        courses.forEach(course -> paces.put(course.subject().id(), CapTracks.pace(course, settings, history)));
        List<CapTrackSettings> trackSettings = courses.stream()
                .map(course -> CapTracks.settings(course, settings, paces.get(course.subject().id())))
                .toList();
        List<Course> examined = courses.stream()
                .filter(course -> settings.exam(course.subject().id()).filter(exam -> !exam.day().isBefore(today)).isPresent())
                .sorted(Comparator.comparing(course -> settings.exam(course.subject().id()).orElseThrow().day()))
                .toList();
        if (examined.isEmpty()) {
            return new Cap(false, today, List.of(), List.of(), List.of(), Optional.empty(), Optional.empty(), settings.week(),
                    settings.days(), trackSettings);
        }
        List<CapTrack> tracks = examined.stream()
                .map(course -> {
                    String subject = course.subject().id();
                    return CapTracks.track(course, settings.exam(subject).orElseThrow(), settings, progress.finishedSessions(subject),
                            paces.get(subject));
                })
                .toList();
        Collection<CapExam> exams = tracks.stream().map(CapTrack::exam).toList();
        Function<LocalDate, List<TimeSlot>> free = day -> settings.free(day, now, exams);
        CapPlan plan = CapPlanner.plan(today, tracks, free);

        Map<SessionKey, LocalDate> planned = new LinkedHashMap<>();
        Map<SessionKey, CapSession> sessions = new HashMap<>();
        for (CapDay day : plan.days()) {
            for (CapItem item : day.items()) {
                planned.put(key(item.session()), day.day());
            }
        }
        for (CapTrack track : tracks) {
            Stream.of(track.queue().stream(), track.finalExam().stream(), track.outOfExam().stream()).flatMap(stream -> stream)
                    .forEach(session -> sessions.put(key(session), session));
        }
        List<CapTrackStatus> statuses = new ArrayList<>();
        List<CapLater> later = new ArrayList<>();
        for (int at = 0; at < tracks.size(); at++) {
            CapTrack track = tracks.get(at);
            Course course = examined.get(at);
            List<CapSession> left = plan.later().get(track.subject());
            List<CapSession> trunkLeft = Stream.concat(track.queue().stream(), track.finalExam().stream()).filter(CapSession::trunk).toList();
            List<CapSession> trunkLater = left.stream().filter(CapSession::trunk).toList();
            statuses.add(new CapTrackStatus(track.subject(), course.subject().name(), course.subject().lang(), track.exam(), track.confidence(),
                    paces.get(track.subject()), trunkLeft.size() - trunkLater.size(), trunkLeft.size(),
                    trunkLater.stream().mapToInt(CapSession::minutes).sum()));
            later.add(later(track, left, planned.keySet()));
        }
        Optional<CapNotice> notice = notice(today, planned, sessions, history);
        Optional<CapOffer> offer = offer(today, settings, tracks, statuses, later, notice);
        return new Cap(true, today, statuses, plan.days(), later, notice, offer, settings.week(), settings.days(), trackSettings);
    }

    /** The learner's tracks, once each in the language asked for; the tracks built into Boussole have no exam. */
    private List<Course> courses(Optional<String> language) {
        Map<String, List<Course>> tracks = content.courses().stream()
                .filter(course -> rewarded.rewards(course.subject().id()))
                .collect(Collectors.groupingBy(course -> course.subject().id(), LinkedHashMap::new, Collectors.toList()));
        return tracks.values().stream().map(versions -> CourseVersions.pick(versions, language)).toList();
    }

    private static CapLater later(CapTrack track, List<CapSession> left, Set<SessionKey> planned) {
        Map<String, Integer> outOfExam = new LinkedHashMap<>();
        track.outOfExam().forEach(session -> outOfExam.merge(session.chapter(), 1, Integer::sum));
        Set<String> placed = planned.stream().filter(key -> key.subject().equals(track.subject())).map(SessionKey::session)
                .collect(Collectors.toSet());
        Optional<CapLater.Waiting> waiting = left.stream()
                .filter(session -> session.kind().isTimed())
                .map(session -> new CapLater.Waiting(session.title(),
                        (int) session.prerequisites().stream().filter(id -> !placed.contains(id)).count()))
                .filter(wait -> wait.missing() > 0)
                .findFirst();
        return new CapLater(track.subject(), left,
                outOfExam.entrySet().stream().map(entry -> new CapLater.OutOfExam(entry.getKey(), entry.getValue())).toList(), waiting);
    }

    /**
     * What moved since the last plan of an earlier day, when some of its days passed without a
     * session: shown until a session is finished today or the learner closes it.
     */
    private Optional<CapNotice> notice(LocalDate today, Map<SessionKey, LocalDate> planned, Map<SessionKey, CapSession> sessions,
            List<SessionFinishedRecord> history) {
        Optional<CapSnapshot> previous = cap.snapshot(CapSnapshot.Kind.PREVIOUS);
        Optional<CapSnapshot> latest = cap.snapshot(CapSnapshot.Kind.LATEST);
        if (latest.isPresent() && latest.get().made().isBefore(today)) {
            previous = latest;
            cap.saveSnapshot(CapSnapshot.Kind.PREVIOUS, latest.get());
        }
        cap.saveSnapshot(CapSnapshot.Kind.LATEST, new CapSnapshot(today, planned));
        if (previous.isEmpty()) {
            return Optional.empty();
        }
        CapSnapshot before = previous.get();
        Set<LocalDate> studied = history.stream().map(finished -> LocalDate.ofInstant(finished.at(), clock.getZone())).collect(Collectors.toSet());
        List<LocalDate> missed = before.planned().values().stream()
                .filter(day -> !day.isBefore(before.made()) && day.isBefore(today) && !studied.contains(day))
                .distinct()
                .sorted()
                .toList();
        if (missed.isEmpty() || studied.contains(today) || cap.noticeClosed().filter(today::equals).isPresent()) {
            return Optional.empty();
        }
        List<CapNotice.Change> changes = before.planned().entrySet().stream()
                .sorted(Map.Entry.comparingByValue())
                .filter(entry -> sessions.containsKey(entry.getKey()))
                .filter(entry -> !entry.getValue().equals(planned.get(entry.getKey())))
                .map(entry -> new CapNotice.Change(sessions.get(entry.getKey()), entry.getValue(), Optional.ofNullable(planned.get(entry.getKey()))))
                .toList();
        return Optional.of(new CapNotice(missed, changes));
    }

    /**
     * Time to add so as to keep a session that does not fit: one the notice left for later, else
     * the first trunk session left over of the track whose exam comes first. It goes right after the
     * free time of the last day before the exam that can hold it, ending by 23:00.
     */
    private Optional<CapOffer> offer(LocalDate today, CapSettings settings, List<CapTrack> tracks, List<CapTrackStatus> statuses,
            List<CapLater> later, Optional<CapNotice> notice) {
        List<CapSession> wanted = new ArrayList<>();
        notice.ifPresent(found -> found.changes().stream()
                .filter(change -> change.to().isEmpty())
                .map(CapNotice.Change::session)
                .sorted(Comparator.comparing(session -> !session.trunk()))
                .forEach(wanted::add));
        for (int at = 0; at < statuses.size(); at++) {
            if (statuses.get(at).shortfall() > 0) {
                later.get(at).sessions().stream().filter(CapSession::trunk).findFirst().ifPresent(wanted::add);
            }
        }
        Map<String, CapExam> exams = tracks.stream().collect(Collectors.toMap(CapTrack::subject, CapTrack::exam));
        for (CapSession session : wanted) {
            CapExam exam = exams.get(session.subject());
            for (LocalDate day = exam.day().minusDays(1); !day.isBefore(today); day = day.minusDays(1)) {
                Optional<CapOffer> offer = extension(settings, day, session, exams.values());
                if (offer.isPresent()) {
                    return offer;
                }
            }
        }
        return Optional.empty();
    }

    private static Optional<CapOffer> extension(CapSettings settings, LocalDate day, CapSession session, Collection<CapExam> exams) {
        List<TimeSlot> slots = settings.slots(day);
        if (slots.isEmpty()) {
            return Optional.empty();
        }
        LocalTime start = slots.getLast().end();
        LocalTime end = start.plusMinutes(session.minutes());
        if (end.isBefore(start) || end.isAfter(LATEST)) {
            return Optional.empty();
        }
        TimeSlot added = new TimeSlot(start, end);
        boolean duringExam = exams.stream().anyMatch(exam -> exam.day().equals(day) && exam.hours().overlaps(added));
        return duringExam ? Optional.empty() : Optional.of(new CapOffer(session, day, added));
    }

    private static SessionKey key(CapSession session) {
        return new SessionKey(session.subject(), session.id());
    }
}
