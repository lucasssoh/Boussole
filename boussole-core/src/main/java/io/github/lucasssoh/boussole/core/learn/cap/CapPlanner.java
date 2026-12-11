package io.github.lucasssoh.boussole.core.learn.cap;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;

/**
 * Places the sessions of each track on the days before its exam, in the free time of each day.
 *
 * <ul>
 *   <li>Each day, the tracks whose exam is still ahead take turns by priority: first a track on
 *       its last day with free time before its exam, while its next session is in the trunk, since
 *       it has no other day; then those whose next session is in the trunk, then the one whose
 *       exam is closest and the learner least sure of ({@link CapTrack#weight}).</li>
 *   <li>A track gives its first session whose prerequisites are finished or placed before: never
 *       a session before one it needs.</li>
 *   <li>A session goes in one stretch of free time. When the first track's does not fit what is
 *       left of the stretch, a shorter session of another track may; else the next stretch begins.
 *       A session longer than every stretch of the day may fill one at least half its length.</li>
 *   <li>The final mock exam waits for the last day with free time before the exam.</li>
 * </ul>
 *
 * What is not placed before its exam is left for later. Nothing is fixed: the plan is made again
 * from the progress each time it is read.
 */
final class CapPlanner {

    private CapPlanner() {
    }

    static CapPlan plan(LocalDate today, List<CapTrack> tracks, Function<LocalDate, List<TimeSlot>> free) {
        List<State> states = tracks.stream().map(State::new).toList();
        LocalDate last = tracks.stream().map(track -> track.exam().day()).max(Comparator.naturalOrder()).orElse(today);
        for (State state : states) {
            state.eve = eve(today, state.track.exam().day(), free);
        }
        List<CapDay> days = new ArrayList<>();
        for (LocalDate day = today; !day.isAfter(last); day = day.plusDays(1)) {
            days.add(day(day, free.apply(day), states));
        }
        Map<String, List<CapSession>> later = new LinkedHashMap<>();
        for (State state : states) {
            later.put(state.track.subject(), state.left());
        }
        return new CapPlan(days, later);
    }

    /** The last day before the exam with free time: the mock exam waits for it. */
    private static Optional<LocalDate> eve(LocalDate today, LocalDate exam, Function<LocalDate, List<TimeSlot>> free) {
        for (LocalDate day = exam.minusDays(1); !day.isBefore(today); day = day.minusDays(1)) {
            if (!free.apply(day).isEmpty()) {
                return Optional.of(day);
            }
        }
        return Optional.empty();
    }

    private static CapDay day(LocalDate day, List<TimeSlot> free, List<State> states) {
        List<CapItem> items = new ArrayList<>();
        int longest = free.stream().mapToInt(TimeSlot::minutes).max().orElse(0);
        int slot = 0;
        LocalTime cursor = free.isEmpty() ? null : free.getFirst().start();
        while (slot < free.size()) {
            TimeSlot stretch = free.get(slot);
            LocalTime from = cursor.isBefore(stretch.start()) ? stretch.start() : cursor;
            Optional<CapItem> placed = Optional.empty();
            for (State state : byPriority(states, day)) {
                Optional<CapSession> next = state.next(day);
                if (next.isPresent() && fits(next.get().minutes(), from, stretch, longest)) {
                    state.place(next.get());
                    placed = Optional.of(new CapItem(next.get(), from));
                    break;
                }
            }
            if (placed.isPresent()) {
                items.add(placed.get());
                cursor = from.plusMinutes(placed.get().session().minutes());
                // Past midnight, the day is over.
                if (cursor.isBefore(from)) {
                    break;
                }
            } else {
                slot++;
                cursor = slot < free.size() ? free.get(slot).start() : null;
            }
        }
        List<String> exams = states.stream().filter(state -> state.track.exam().day().equals(day)).map(state -> state.track.subject()).toList();
        return new CapDay(day, free, items, exams);
    }

    private static boolean fits(int minutes, LocalTime from, TimeSlot stretch, int longest) {
        if (!from.isBefore(stretch.end())) {
            return false;
        }
        int left = new TimeSlot(from, stretch.end()).minutes();
        if (minutes <= left) {
            return true;
        }
        // A session no stretch of the day can hold takes a whole one, at least half its length.
        return minutes > longest && from.equals(stretch.start()) && stretch.minutes() * 2 >= minutes;
    }

    private static List<State> byPriority(List<State> states, LocalDate day) {
        return states.stream()
                .filter(state -> state.track.exam().day().isAfter(day))
                .sorted(Comparator.comparing((State state) -> !(state.lastDay(day) && state.next(day).map(CapSession::trunk).orElse(false)))
                        .thenComparing(state -> !state.next(day).map(CapSession::trunk).orElse(false))
                        .thenComparing(state -> -state.track.weight(day))
                        .thenComparing(state -> state.track.exam().day())
                        .thenComparing(state -> state.track.subject()))
                .toList();
    }

    /** What is placed of a track while the days are filled. */
    private static final class State {
        private final CapTrack track;
        private final Set<String> placed = new HashSet<>();
        private Optional<LocalDate> eve = Optional.empty();

        State(CapTrack track) {
            this.track = track;
        }

        Optional<CapSession> next(LocalDate day) {
            Optional<CapSession> exam = track.finalExam().filter(session -> eve.isPresent() && eve.get().equals(day))
                    .filter(session -> !placed.contains(session.id()) && ready(session));
            if (exam.isPresent()) {
                return exam;
            }
            return track.queue().stream().filter(session -> !placed.contains(session.id()) && ready(session)).findFirst();
        }

        /** The last day with free time before its exam: it has no other day left. */
        boolean lastDay(LocalDate day) {
            return eve.isPresent() && eve.get().equals(day);
        }

        /** Its prerequisites not finished yet are placed before it. */
        private boolean ready(CapSession session) {
            return placed.containsAll(session.prerequisites());
        }

        void place(CapSession session) {
            placed.add(session.id());
        }

        List<CapSession> left() {
            List<CapSession> left = new ArrayList<>(track.queue().stream().filter(session -> !placed.contains(session.id())).toList());
            track.finalExam().filter(session -> !placed.contains(session.id())).ifPresent(left::add);
            return left;
        }
    }
}
