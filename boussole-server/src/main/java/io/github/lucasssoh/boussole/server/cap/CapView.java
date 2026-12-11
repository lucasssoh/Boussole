package io.github.lucasssoh.boussole.server.cap;

import io.github.lucasssoh.boussole.core.learn.cap.Cap;
import io.github.lucasssoh.boussole.core.learn.cap.CapDay;
import io.github.lucasssoh.boussole.core.learn.cap.CapExam;
import io.github.lucasssoh.boussole.core.learn.cap.CapItem;
import io.github.lucasssoh.boussole.core.learn.cap.CapLater;
import io.github.lucasssoh.boussole.core.learn.cap.CapNotice;
import io.github.lucasssoh.boussole.core.learn.cap.CapOffer;
import io.github.lucasssoh.boussole.core.learn.cap.CapSession;
import io.github.lucasssoh.boussole.core.learn.cap.CapTrackSettings;
import io.github.lucasssoh.boussole.core.learn.cap.CapTrackStatus;
import io.github.lucasssoh.boussole.core.learn.cap.TimeSlot;
import io.github.lucasssoh.boussole.core.learn.cap.TrackPace;
import java.time.DayOfWeek;
import java.util.List;

/**
 * The Heading as the browser receives it: days as {@code 2026-12-14}, times as {@code 19:30},
 * what the exam asks as {@code key}, {@code useful} or {@code none}; what is absent is null.
 */
record CapView(boolean active, String today, List<TrackView> tracks, List<DayView> days, List<LaterView> later, NoticeView notice,
        OfferView offer, List<WeekDayView> week, List<ExceptionView> exceptions, List<TrackSettingsView> settings) {

    static CapView of(Cap cap) {
        return new CapView(cap.active(), cap.today().toString(),
                cap.tracks().stream().map(TrackView::of).toList(),
                cap.days().stream().map(DayView::of).toList(),
                cap.later().stream().map(LaterView::of).toList(),
                cap.notice().map(NoticeView::of).orElse(null),
                cap.offer().map(OfferView::of).orElse(null),
                java.util.Arrays.stream(DayOfWeek.values()).map(day -> new WeekDayView(day.getValue(), slots(cap.week().slots(day)))).toList(),
                cap.exceptions().entrySet().stream().sorted(java.util.Map.Entry.comparingByKey())
                        .map(entry -> new ExceptionView(entry.getKey().toString(), slots(entry.getValue()))).toList(),
                cap.settings().stream().map(TrackSettingsView::of).toList());
    }

    static List<SlotView> slots(List<TimeSlot> slots) {
        return slots.stream().map(SlotView::of).toList();
    }

    record SlotView(String start, String end) {
        static SlotView of(TimeSlot slot) {
            return new SlotView(slot.start().toString(), slot.end().toString());
        }
    }

    record ExamView(String day, String start, String end) {
        static ExamView of(CapExam exam) {
            return new ExamView(exam.day().toString(), exam.start().toString(), exam.end().toString());
        }
    }

    record PaceView(double factor, int measured, boolean forced) {
        static PaceView of(TrackPace pace) {
            return new PaceView(pace.factor(), pace.measured(), pace.forced());
        }
    }

    record SessionView(String subject, String id, String title, String chapter, String kind, int planned, int minutes, String importance,
            boolean trunk, String opens) {
        static SessionView of(CapSession session) {
            return new SessionView(session.subject(), session.id(), session.title(), session.chapter(), session.kind().name().toLowerCase(),
                    session.planned(), session.minutes(), session.importance().word(), session.trunk(), session.opens().orElse(null));
        }
    }

    record TrackView(String subject, String name, String lang, ExamView exam, int confidence, PaceView pace, int trunkPlaced, int trunkLeft,
            int shortfall) {
        static TrackView of(CapTrackStatus track) {
            return new TrackView(track.subject(), track.name(), track.lang(), ExamView.of(track.exam()), track.confidence(),
                    PaceView.of(track.pace()), track.trunkPlaced(), track.trunkLeft(), track.shortfall());
        }
    }

    record ItemView(SessionView session, String start) {
        static ItemView of(CapItem item) {
            return new ItemView(SessionView.of(item.session()), item.start().toString());
        }
    }

    record DayView(String day, List<SlotView> free, int freeMinutes, int plannedMinutes, List<ItemView> items, List<String> exams) {
        static DayView of(CapDay day) {
            return new DayView(day.day().toString(), slots(day.free()), day.freeMinutes(), day.plannedMinutes(),
                    day.items().stream().map(ItemView::of).toList(), day.exams());
        }
    }

    record OutOfExamView(String chapter, int sessions) {
    }

    record WaitingView(String title, int missing) {
    }

    record LaterView(String subject, List<SessionView> sessions, List<OutOfExamView> outOfExam, WaitingView waiting) {
        static LaterView of(CapLater later) {
            return new LaterView(later.subject(), later.sessions().stream().map(SessionView::of).toList(),
                    later.outOfExam().stream().map(out -> new OutOfExamView(out.chapter(), out.sessions())).toList(),
                    later.waiting().map(wait -> new WaitingView(wait.title(), wait.missing())).orElse(null));
        }
    }

    record ChangeView(SessionView session, String from, String to) {
    }

    record NoticeView(List<String> missed, List<ChangeView> changes) {
        static NoticeView of(CapNotice notice) {
            return new NoticeView(notice.missed().stream().map(Object::toString).toList(),
                    notice.changes().stream()
                            .map(change -> new ChangeView(SessionView.of(change.session()), change.from().toString(),
                                    change.to().map(Object::toString).orElse(null)))
                            .toList());
        }
    }

    record OfferView(SessionView session, String day, SlotView slot) {
        static OfferView of(CapOffer offer) {
            return new OfferView(SessionView.of(offer.session()), offer.day().toString(), SlotView.of(offer.slot()));
        }
    }

    record WeekDayView(int weekday, List<SlotView> slots) {
    }

    record ExceptionView(String day, List<SlotView> slots) {
    }

    record ChapterView(String id, String title, String planned, String learner) {
    }

    record TrackSettingsView(String subject, String name, String lang, ExamView exam, int confidence, PaceView pace, List<ChapterView> chapters) {
        static TrackSettingsView of(CapTrackSettings track) {
            return new TrackSettingsView(track.subject(), track.name(), track.lang(), track.exam().map(ExamView::of).orElse(null),
                    track.confidence(), PaceView.of(track.pace()),
                    track.chapters().stream()
                            .map(chapter -> new ChapterView(chapter.id(), chapter.title(), chapter.planned().word(),
                                    chapter.learner().map(found -> found.word()).orElse(null)))
                            .toList());
        }
    }
}
