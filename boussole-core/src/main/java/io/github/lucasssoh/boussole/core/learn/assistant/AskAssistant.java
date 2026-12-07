package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.LearningRuleException;
import io.github.lucasssoh.boussole.core.learn.OpenSession;
import io.github.lucasssoh.boussole.core.learn.OpenedSession;
import io.github.lucasssoh.boussole.core.learn.progress.FirstAnswer;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.progress.SessionKey;
import io.github.lucasssoh.boussole.format.model.SessionKind;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Answers a question of the learner in the Aside, from the session and the step on screen only.
 * The learner's answers the browser keeps come under their questions, a draft labelled as one; the
 * solution of a question not answered yet never reaches the model. Its answer is read with the
 * parser of the course format; when it breaks the format, the model gets the problems once to
 * correct them, and an answer still broken is shown as plain text. Nothing of it is recorded but
 * the tokens it spent, against the daily limit: once reached, the model is not asked. While it
 * works, it tells an {@link AssistantProgress} the phase it is in and the tokens written so far.
 */
public final class AskAssistant {

    private final OpenSession openSession;
    private final ProgressRepository progress;
    private final AssistantSettingsRepository settings;
    private final LanguageModel model;
    private final Clock clock;

    public AskAssistant(ContentRepository content, ProgressRepository progress, AssistantSettingsRepository settings, LanguageModel model,
            Clock clock) {
        this.openSession = new OpenSession(content, progress);
        this.progress = progress;
        this.settings = settings;
        this.model = model;
        this.clock = clock;
    }

    public AssistantAnswer ask(AssistantQuestion question) {
        return ask(question, AssistantProgress.NONE);
    }

    /** The same answer, telling {@code report} what is being done as it is done. */
    public AssistantAnswer ask(AssistantQuestion question, AssistantProgress report) {
        AssistantSettings current = settings.read();
        if (!current.configured()) {
            throw new AssistantNotConfiguredException();
        }
        if (question.question().isBlank() && question.practiceAttempt().isEmpty()) {
            throw new LearningRuleException("ask a question, or answer the practice question");
        }
        OpenedSession opened = openSession.open(question.subject(), question.session(), question.language());
        String sourcesDir = opened.course().subject().sourcesDir();
        LocalDate today = LocalDate.now(clock);
        long usedBefore = progress.assistantTokens(today);
        if (usedBefore >= current.dailyLimit()) {
            return new AssistantAnswer(List.of(), "", Optional.empty(), new AssistantUsage(0, 0, usedBefore, current.dailyLimit()), true,
                    sourcesDir);
        }
        report.phase(AssistantProgress.Phase.READING);
        List<SessionScreens.Screen> screens = SessionScreens.of(opened.session().session(), opened.referenced());
        int screen = Math.clamp(question.screen(), 0, screens.size() - 1);
        String system = AssistantPrompt.system(opened.course(), opened.session(), screens, screen, answered(opened), opened.progress(),
                AssistantPrompt.answers(question.answers()));
        List<AssistantMessage> messages = new ArrayList<>(AssistantPrompt.messages(question, opened.course().subject().lang()));
        String chosen = current.modelFor(question.stepByStep());

        report.phase(AssistantProgress.Phase.WRITING);
        ModelReply reply = model.reply(new ModelRequest(chosen, system, messages, current.maxOutputTokens()), report::written);
        long input = reply.inputTokens();
        long output = reply.outputTokens();
        report.phase(AssistantProgress.Phase.CHECKING);
        ReplyParser.ParsedReply parsed = checked(reply.text(), question);
        if (!parsed.valid()) {
            report.phase(AssistantProgress.Phase.FIXING);
            messages.add(AssistantMessage.assistant(reply.text()));
            messages.add(AssistantMessage.learner(AssistantPrompt.repair(parsed.problems())));
            long firstWritten = output;
            reply = model.reply(new ModelRequest(chosen, system, messages, current.maxOutputTokens()),
                    written -> report.written(firstWritten + written));
            input += reply.inputTokens();
            output += reply.outputTokens();
            parsed = checked(reply.text(), question);
        }
        long usedToday = usedBefore + input + output;
        progress.addAssistantTokens(today, input + output);
        AssistantUsage usage = new AssistantUsage(input, output, usedToday, current.dailyLimit());
        String text = reply.text().strip();
        if (!parsed.valid()) {
            return new AssistantAnswer(List.of(new ProseBlock(text, List.of(), new SourcePosition(ReplyParser.FILE, 1))), text,
                    Optional.empty(), usage, false, sourcesDir);
        }
        return new AssistantAnswer(parsed.blocks(), text, parsed.practice(), usage, false, sourcesDir);
    }

    /** The reply read, with one more problem when it lacks the practice question it was asked for. */
    private static ReplyParser.ParsedReply checked(String text, AssistantQuestion question) {
        ReplyParser.ParsedReply parsed = ReplyParser.parse(text);
        if (AssistantPrompt.needsPractice(question) && parsed.practice().isEmpty() && parsed.valid()) {
            List<String> problems = List.of("the answer must end with a new practice question, one `::::mcq{#practice}`");
            return new ReplyParser.ParsedReply(parsed.blocks(), parsed.practice(), problems);
        }
        return parsed;
    }

    /**
     * The questions whose solution the model may see: those answered in this session, with their
     * first answer. In a mock exam not finished, none: its corrections wait for its end.
     */
    private Map<String, FirstAnswer> answered(OpenedSession opened) {
        String subject = opened.course().subject().id();
        String session = opened.session().entry().id();
        if (opened.session().entry().kind() == SessionKind.EXAM && !progress.finishedSessions(subject).contains(session)) {
            return Map.of();
        }
        return progress.firstAnswers(new SessionKey(subject, session));
    }
}
