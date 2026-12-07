package io.github.lucasssoh.boussole.server.assistant;

import io.github.lucasssoh.boussole.core.learn.assistant.AskAssistant;
import io.github.lucasssoh.boussole.core.learn.assistant.ChangeAssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.ReadAssistant;
import java.util.Optional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The Aside: its settings, and the questions asked in a session. */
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
}
