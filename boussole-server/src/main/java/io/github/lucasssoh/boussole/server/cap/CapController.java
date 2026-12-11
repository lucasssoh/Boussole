package io.github.lucasssoh.boussole.server.cap;

import io.github.lucasssoh.boussole.core.learn.cap.CapWeek;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeCapDay;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeCapTrack;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeCapWeek;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeExamImportance;
import io.github.lucasssoh.boussole.core.learn.cap.CloseCapNotice;
import io.github.lucasssoh.boussole.core.learn.cap.ReadCap;
import io.github.lucasssoh.boussole.core.learn.cap.TimeSlot;
import java.time.DayOfWeek;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The Heading: the plan until the exams, and its settings. Each change answers with the Heading made again. */
@RestController
@RequestMapping("/api/cap")
class CapController {

    private final ReadCap readCap;
    private final ChangeCapTrack changeTrack;
    private final ChangeCapWeek changeWeek;
    private final ChangeCapDay changeDay;
    private final ChangeExamImportance changeImportance;
    private final CloseCapNotice closeNotice;

    CapController(ReadCap readCap, ChangeCapTrack changeTrack, ChangeCapWeek changeWeek, ChangeCapDay changeDay,
            ChangeExamImportance changeImportance, CloseCapNotice closeNotice) {
        this.readCap = readCap;
        this.changeTrack = changeTrack;
        this.changeWeek = changeWeek;
        this.changeDay = changeDay;
        this.changeImportance = changeImportance;
        this.closeNotice = closeNotice;
    }

    @GetMapping
    CapView read(@RequestParam Optional<String> lang) {
        return CapView.of(readCap.read(lang));
    }

    @PutMapping("/tracks/{subject}")
    CapView track(@PathVariable String subject, @RequestBody CapRequests.Track request, @RequestParam Optional<String> lang) {
        changeTrack.change(subject, Optional.ofNullable(request.exam()).map(CapRequests.Exam::exam), request.confidence(),
                Optional.ofNullable(request.pace()));
        return read(lang);
    }

    @PutMapping("/week")
    CapView week(@RequestBody CapRequests.Week request, @RequestParam Optional<String> lang) {
        Map<DayOfWeek, List<TimeSlot>> days = new EnumMap<>(DayOfWeek.class);
        for (CapRequests.WeekDay day : request.days()) {
            days.put(DayOfWeek.of(day.weekday()), CapRequests.slots(day.slots()));
        }
        changeWeek.change(new CapWeek(days));
        return read(lang);
    }

    @PutMapping("/days/{day}")
    CapView day(@PathVariable String day, @RequestBody CapRequests.Day request, @RequestParam Optional<String> lang) {
        changeDay.change(CapRequests.day(day), Optional.of(CapRequests.slots(request.slots())));
        return read(lang);
    }

    @DeleteMapping("/days/{day}")
    CapView weekAgain(@PathVariable String day, @RequestParam Optional<String> lang) {
        changeDay.change(CapRequests.day(day), Optional.empty());
        return read(lang);
    }

    @PutMapping("/importance/{subject}/{chapter}")
    CapView importance(@PathVariable String subject, @PathVariable String chapter, @RequestBody CapRequests.Importance request,
            @RequestParam Optional<String> lang) {
        changeImportance.change(subject, chapter, request.value());
        return read(lang);
    }

    @PostMapping("/notice/close")
    CapView close(@RequestParam Optional<String> lang) {
        closeNotice.close();
        return read(lang);
    }
}
