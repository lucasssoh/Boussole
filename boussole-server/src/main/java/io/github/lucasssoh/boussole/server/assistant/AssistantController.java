package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AskAssistant;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantQuestion;
import io.github.lucasssoh.boussole.core.learn.assistant.ChangeAssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.ReadAssistant;
import java.util.Optional;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** The Aside: its settings, and the questions asked in a session, answered whole or as events. */
@RestController
@RequestMapping("/api")
class AssistantController {

    private final ReadAssistant readAssistant;
    private final ChangeAssistantSettings changeSettings;
    private final AskAssistant askAssistant;

    AssistantController(ReadAssistant readAssistant, ChangeAssistantSettings changeSettings, AskAssistant askAssistant) {
        this.readAssistant = readAssistant;
        this.changeSettings = changeSettings;
        this.askAssistant = askAssistant;
    }

    @GetMapping("/assistant")
    AssistantView read() {
        return AssistantView.of(readAssistant.read());
    }

    @PutMapping("/assistant/settings")
    AssistantView change(@RequestBody AssistantSettingsRequest request) {
        return AssistantView.of(changeSettings.change(request.change()));
    }

    @PostMapping("/subjects/{subject}/sessions/{session}/assistant")
    AssistantAnswerView ask(@PathVariable String subject, @PathVariable String session, @RequestParam Optional<String> lang,
            @RequestBody AssistantRequest request) {
        return AssistantAnswerView.of(askAssistant.ask(request.question(subject, session, lang)));
    }

    /** The same question, asked with {@code Accept: text/event-stream}: what is being done comes as it is done, then the answer. */
    @PostMapping(path = "/subjects/{subject}/sessions/{session}/assistant", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    SseEmitter askStreamed(@PathVariable String subject, @PathVariable String session, @RequestParam Optional<String> lang,
            @RequestBody AssistantRequest request) {
        AssistantQuestion question = request.question(subject, session, lang);
        AssistantEvents events = new AssistantEvents();
        events.answer(() -> askAssistant.ask(question, events));
        return events.emitter();
    }
}
