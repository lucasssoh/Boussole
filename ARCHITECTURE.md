# Architecture

Boussole is a local web application: a Java server and an Angular interface, packaged as one
program that runs on the learner's machine. There are no accounts and no cloud. Courses are
text files written by people or by agents (see [`docs/FORMAT.md`](docs/FORMAT.md)); progress is
a SQLite database.

This document says where things are and why. Each module also has a short README saying what it
does and what it does not do.

Class diagrams of every module are in [`docs/diagrams/`](docs/diagrams/README.md).

---

## 1. Overview

```
            ┌──────────── browser ─────────────┐
            │  Angular (web/)                   │
            └───────────────┬──────────────────┘
                            │ REST + SSE (localhost)
┌───────────────────────────┴───────────────────────────────┐
│ boussole-server   Spring Boot: HTTP API, serves web/       │
│ boussole-cli      picocli: serve, open, remind, validate…  │
├────────────────────────────────────────────────────────────┤
│ boussole-adapters files, SQLite, system timers, YouTube    │
├────────────────────────────────────────────────────────────┤
│ boussole-core     the domain: learning, planning, reminders│
├────────────────────────────────────────────────────────────┤
│ boussole-format   course format: model, parser, validator  │
└────────────────────────────────────────────────────────────┘
```

Dependencies point **down only**. `boussole-format` and `boussole-core` use no framework: no
Spring, no JDBC, no HTTP. ArchUnit tests fail the build if this is broken.

---

## 2. Modules

### `boussole-format`

Knows the course format and nothing else, so it can be used on its own (the validator agents
run is this module).

- **Model**: immutable `record`s. A `Course` holds the `CourseSubject`, its `CourseSyllabus` (`SyllabusChapter`s
  of `SyllabusSession`s), its `CourseLexicon` of `LexiconTerm`s, and the `CourseSession`s read, each with its
  `SessionContent`. A session is a list of
  `Part`s (`TextPart`, `WarmupPart`, `NotionPart`, `CheckpointPart`, `PracticePart`), each a list of `Block`s.
  An exercise's `Answer` is a `SingleAnswer` (numeric, text), a `FillAnswer` of `FillGap`s, an
  `OrderAnswer` or a `MatchAnswer`; every value the learner gives is an `Expectation`: typed
  text, a number, or a choice. `Part`, `Block`, `Answer` and `Expectation` are sealed interfaces.
- **Loading**: `CourseLoader` reads the YAML files (SnakeYAML Engine, through `YamlMap`, which
  knows the line of every value) and each session file through `SessionFileReader`.
- **Parsing**: the structure of a session body is line-based, so Boussole parses it itself, in
  two steps. `RawTreeBuilder` turns lines into containers, one-line directives, headings and
  text, skipping fenced code; `BlockBuilder` checks each directive's kind, place and attributes,
  then hands it to its `DirectiveParser`, found in the `DirectiveParserRegistry`. Exercise answers are
  read by one `AnswerParser` per exercise type. Prose stays Markdown source: the interface
  renders it.
- **Validation**: what a file shows on its own is reported while it is read; what needs the
  whole course is checked by the `Validator`, which runs a list of `ValidationRule`s, one class
  per diagnostic code of `FORMAT.md` §6. `SubjectInspector` does both and returns an
  `InspectionReport`.

### `boussole-core`

The domain. Organised by feature:

```
core/
├── learn/       studying: use cases, ports
│   ├── check/      responses and how each kind of question checks them
│   ├── progress/   attempts, hints revealed, sessions finished
│   ├── reward/     points, ranks and streak, computed from the history
│   └── assistant/  the Aside: questions to a language model inside a session
├── plan/        scheduled events, the planner, commands with undo   (V2)
└── reminder/    reminder rules and planning of reminders            (V2)
```

It declares **ports**, the interfaces it needs from the outside world: `ContentRepository` and
`ProgressRepository` today; `EventRepository`, `ReminderScheduler` and `DomainEventPublisher`
with the planner. Time comes from a `java.time.Clock`.

Each thing the application does is a **use case**, one class with one public method:
`ListCourses`, `OpenCourse`, `ChooseTrackColor`, `OpenSession`, `SubmitAttempt`, `RevealNextHint`,
`RevealSolution`, `FinishSession`; later `PlanWeek`, `MoveEvent`… The list of use case classes
is the list of features.

Only what is right earns points. `SubmitAttempt` weighs each answer (`QuestionScore`: 1 for a
value, a single-choice MCQ or an order; 1 per sentence whose gaps are all right in a fill
(`GapSentences`); shares that wrong choices take back in a multiple-choice MCQ or a match; 0 for a
free exercise or a hook), multiplies it by the occasion (`PointRules`: the first answer whole,
half in another session that asks it again, nothing more in the same session) and by the level of the track
(`TrackLevel`), and keeps the points with the attempt. `FinishSession` adds a tenth, rounded up
last, the first time a session ends without a mistake. `ReadStudyStats` adds them up from the
history, and places them on two `Ladder`s (`Rank`): the culture, and the specialty of each field
(`FieldStanding`). Sage also asks for three specialties at Specialist or above; Grand Sage for
five besides critical thinking, and critical thinking itself (`Specialties`), a field of
Boussole's own. Tiers are split into divisions V to I of 14 levels; the top one never ends.
`TrackScores` tells what a track gives: every occasion a written session gives to answer a
question (its own whole, one asked again at half), what the first answer there earned and what it
missed; the page of a track shows it, earned, missed and still to play. `ReadAchievements`
counts the 19 `Achievement`s from the same history (each with levels I, II, III…, kept for
good, earning no points); the profile lists them.

Stars say how well an answer did, apart from points. `Stars` turns the share of its
`QuestionScore` an answer earned into 0 to 3 (all of it 3, at least half 2, anything 1, nothing 0;
a question that earns nothing takes the share of its verdict), and `SubmitAttempt` keeps them with
the attempt. The first answer in each session (`FirstAnswer`) gives the stars the interface shows
again; `SessionProgress` adds those of a session's own questions that earn points, out of 3 each.
The interface shows them gold, blue for a question asked again (a warmup, a review: they add
nothing to the total), outlined for a free exercise the learner grades, none for a hook.

In a lesson a question is answered once (`AnswerOnce`): `SubmitAttempt` refuses a second answer
in the same session, and `OpenSession` returns the verdict of each answer already given, which
the interface shows again (with the answer itself when the browser kept it). A review or a mock
exam can be sat again.

A finished session can be played again (`replay` on the attempt; the interface calls it « Partie
+ », *Replay*): `SubmitAttempt` takes a second answer there, earns nothing for it, and keeps the
attempt with no session, so that the first answers, the stars and the score of the session stay
those of the first time. The interface opens every question afresh, the hints included.

**The review** (`learn.review`; *To review* in English, *À revoir* in French) asks again the
questions that were not got right. Nothing of it is stored but the tracks left out
(`ReviewRepository`): `ReviewQueue` reads the history of answers.

- **When a question comes back**: 7 days after it was missed or partly right, then 7 days after
  each time it is found again; the third time, it leaves. Missed again, it starts over. A right
  answer before its day (a warmup, a replay) changes nothing; on its day, it counts.
- **The questions of the day**: 8 (`ReadReview.SIZE`), the same until they are done, whatever is
  reloaded; 8 more only when the learner asks. `ReviewPick` takes half from the questions that
  came back before, half from those never asked again, so that a backlog goes down without
  forgetting what was found; the tracks take turns.
- **Left out**: the hooks, guessed before the lesson; the questions over 5 minutes; those an
  agent must fix before they can be answered; the built-in tracks; the tracks the learner unticks
  (`ChooseReviewedTracks`).
- **What an answer is worth**: blue stars, no points. It is kept with no session, as in a replay,
  so the score of the session and the session to resume stay as they were (`LastActivity`).
  `ForgetAnswer` (*I no longer know*) shows the solution and counts as wrong.

A response is a sealed `LearnerResponse` (choices, a value, gaps, an order, pairs, a self
grade). `QuestionChecker` hands it to the `ResponseChecker` of the question's kind, which
returns a `CheckResult`: a `Verdict` (correct, partly, wrong) and each part judged, never the
expected value.

**The Aside** (`learn.assistant`; *Aside* in English, *Aparté* in French) answers a quick question
on the step on screen with a language model, behind the port `LanguageModel`. `AskAssistant` is the
harness, and the harness makes the precision more than the model does:

- **A tight context, its stable part first**, so that a provider caching the start of a prompt
  reads the rest of a conversation from its cache (`AssistantPrompt`): the rules of conduct (never
  digress, extremely pedagogical, the intuitive form first, the course's words, short, in the
  session's `lang`), the part of the course format it may write, the session (its goal, every step
  as a line, each question with the learner's first answer or *not answered yet*), then the step on
  screen in full. Under each question comes what the learner gave to it, as the browser keeps it
  (`LearnerAnswer`: the choices' texts, the gaps' values, the text written): the model starts from
  it when the learner asks why an answer is wrong. An answer to a question not answered yet is a
  draft, labelled *not checked yet*, and its solution still never comes. `SessionScreens` cuts a session into steps exactly as the player does
  (`session-screens.ts`), so that the index the interface sends names the step the learner sees.
  Then the last 8 exchanges of the conversation and the question.
- **No spoiler**: a question not answered in this session reaches the model (`BlockTranscript`)
  with its statement, its choices unmarked and the nudges already shown, never its answer, the
  feedback of its choices nor its solution; the model is told to give only a nudge. In a mock exam
  not finished, no question counts as answered.
- **Its answer in the course format**: text with maths and code, walkthroughs, and at most one
  practice question, an `::::mcq{#practice}`. `ReplyParser` reads it with `SessionBodyParser`;
  on an error, the model gets the messages once to correct them; still broken, the answer is shown
  as its text. The practice question is checked by the interface and kept nowhere: no attempt, no
  points, no stars. After an answer to one (`PracticeAttempt`), the model names the confusion and
  asks a new one when it was wrong, or asks one verification question when it was right.
- **Limits**: `max_output_tokens` per answer (a model that reasons spends it on its reasoning too: when it wrote only reasoning, `OpenAiCompatibleModel` asks once more with `"reasoning": {"effort": "low"}`), and `daily_token_limit` a day; the tokens of the day
  are the only thing kept (`ProgressRepository.assistantTokens`), and once the limit is reached the
  model is not asked. A step by step asks `strong_model` when there is one.
- **What it is doing, told as it does it**: `ask(question, AssistantProgress)` tells the phases it
  really goes through (reading the step, writing, checking the format, fixing once) and the tokens
  written so far, which `LanguageModel.reply(request, written)` passes on while the model streams.
  Nothing is made up to look busy; the answer without progress passes `AssistantProgress.NONE`.

**The Heading** (`learn.cap`; *Heading* in English, *Cap* in French) plans the sessions of each
track, day by day, until its exam. It plans only once the learner gives at least one exam date
ahead; without one, `ReadCap` answers its settings alone and the interface shows nothing of it
outside its settings page. Nothing is fixed: the plan is made again from the progress at each read.

- **What it places**: the written sessions not finished of each track with an exam ahead (the
  built-in tracks are left out). A chapter or a session of the plan says what the exam asks of
  it (`exam: key | useful | none`, FORMAT.md §3), and the learner may correct a chapter
  (`ChangeExamImportance`). The *trunk* is the `key` sessions and every session they need; a
  track without `key` takes its final mock exam, else every session not `none`. The trunk goes
  first, then the `useful` sessions; `none` waits for after the exam (`CapTracks`).
- **How long**: a lesson takes its planned time times the pace of its track: the median of spent
  over planned on its finished lessons, or 1.2 under 3 lessons (`TrackPace`); the learner may
  force one (0.5 to 3). A quick review or a mock exam takes its time allowed.
- **When**: the free time of each day comes from the week (`CapWeek`, a default of evenings and
  weekends), a day that differs replacing its day of the week; today counts from now, and exam
  hours are removed (`CapSettings.free`). `CapPlanner` fills the days in order: a track on its
  last day with free time before its exam first, while its trunk lasts; then the tracks whose
  next session is in the trunk, then the closest exam the learner is least sure of
  (`(100 − confidence + 5) / days left`). A session never comes before one it needs, goes in one
  stretch of free time, and the final mock exam waits for the eve of the exam.
- **What does not fit**: each track says how many of its trunk sessions fit and the minutes
  missing (`CapTrackStatus`); the rest is *later* (`CapLater`). `ReadCap` offers the time that
  keeps one (`CapOffer`): after the last stretch of the latest day before the exam, ending by 23:00.
- **A day without a session**: each read keeps the plan of the day (`CapSnapshot`, `LATEST`;
  that of an earlier day becomes `PREVIOUS`). When days planned in it passed without a session
  finished, `CapNotice` says what moved, until a session is finished today or the learner closes it.
- **Left out**: the spaced quick reviews (a quick review of a chapter again some days later) are
  not planned; the Heading places the reviews of the plan like any session.

### `boussole-adapters`

The implementations of the ports:

| Port | Adapter |
|---|---|
| `ContentRepository` | `FileContentRepository`: reads the folders of `config.yaml` with `boussole-format`, each again only when one of its course files changed (no watcher: a fingerprint of the files, compared on each request) |
| `CapRepository` | `SqliteCapRepository`: the settings of the Heading and its last plans, beside the progress (`V7__cap.sql`), never in the folders of the tracks |
| `ReviewRepository` | `SqliteReviewRepository`: the tracks left out of the review (`V9__review.sql`) |
| `ProgressRepository`, later `EventRepository` | `Sqlite…Repository`: plain JDBC; `SqliteDatabase` runs the migrations of `db/V*.sql` once each, counted by `PRAGMA user_version` |
| `ReminderScheduler` (V2) | `SystemdReminderScheduler`, `LaunchdReminderScheduler`, `WindowsTaskReminderScheduler` |
| `VideoCatalog` (of `boussole-format`) | `YoutubeOEmbedCatalog` |
| `LanguageModel` | `OpenAiCompatibleModel`: the Chat Completions API of OpenAI (`POST {baseUrl}/chat/completions`, the key as `Authorization: Bearer`), which OpenRouter, OpenCode Zen, Ollama and LM Studio speak (`AssistantProvider`); the answer whole, within 60 s |
| `AssistantSettingsRepository` | `AssistantSettingsFile`: the `assistant:` section of `config.yaml`, and the key in `assistant-key` beside it or in `BOUSSOLE_ASSISTANT_KEY` |
| `OfficeDocuments` | `LibreOfficeDocuments`: the PDF of a Word or PowerPoint document, made by `soffice --headless` with a profile of its own, kept in `pdf/` of the data folder until the document changes; nothing when LibreOffice is not installed |

`config/` reads and writes `config.yaml` (`BoussoleConfigFile`, which adds a folder or writes the
`assistant:` section without touching the rest of the file) and knows the per-user folders
(`BoussolePaths`).

### `boussole-server`

Spring Boot. Controllers turn HTTP into use case calls and nothing more. Spring wires the
adapters into the use cases here (`LearningConfiguration`), and only here. What the browser
receives are `…View` records; `BlockViewMapper` builds the blocks of a session and leaves out
every answer, hint not yet revealed and solution. Their TypeScript twins are in
`web/src/app/core/api.ts`.

The server listens on 127.0.0.1. `AccessFilter` refuses a `Host` other than localhost (another
site pointed at 127.0.0.1) and a change without the `X-Boussole` header (a form posted from
another site). It also serves the interface, any other path answering with its `index.html`.

**Other devices.** With `network: true`, a second listener (`NetworkConnector`) answers over
HTTPS on `network_port`, on every address of the computer, with a certificate made on it by the
Java runtime's `keytool` (`LocalCertificate`, kept in the data folder, made again when the
computer gets an address it does not name). There, `AccessFilter` checks the `Host` against the
computer's addresses and `.local` name, gives the interface's files to anyone but nothing of the
API without the key of a paired device, refuses any change from a read-only one, and never lets
the network reach `/api/devices` or stop the server. Pairing (`core.device`, `PairingDesk`) works
without accounts: the owner shows a six-digit code (and its QR code) with `boussole devices pair`,
or a device without a keyboard shows one and the owner accepts it with `boussole devices accept`.
Codes last two minutes and serve once; five wrong codes withdraw an offer; a few requests wait at
a time. The device's key (256 bits) is handed once, in an `HttpOnly`, `Secure`, `SameSite=Strict`
cookie the page cannot read; the database keeps only its SHA-256. A device is named the way the
network knows its address (reverse DNS, which home routers answer with each device's name),
else by what its browser says: never by a name it gives itself. The certificate's fingerprint is
shown by `boussole devices`, to compare with what the device's browser shows; a page cannot prove
its own certificate.

The tracks built into Boussole are ordinary subjects, written in the course format under
`guide/<track>/<language>/` and copied into the jar: `getting-started`, the guide a new
Boussole opens on (its subject ID is `BundledTracks.STARTER`), and the tracks to learn more,
such as `course-format` (writing a track by hand). `BundledTracks` installs them, in every
language, into the data folder at start, and `ServerSettings.builtIn` lists them after the learner's subjects, always:
the home page shows the guide first under *How to Boussole* (and resumes it only while there is
no other subject), and the others on two shelves: *How to Boussole* for IDs starting with
`boussole-`, *Discover* for the others. They earn no points and keep no
streak (`RewardedSubjects`, in the core). `GuideSubjectTest` keeps every track valid in both
languages, with the same sessions.

### `boussole-cli`

picocli. One class per command.

| Command | Does |
|---|---|
| `boussole open [SUBJECT_DIR]` | Starts the server in the background if it is not running, then opens the browser, on the subject when one is given (added to `config.yaml` the first time). |
| `boussole serve` | Runs the server in the terminal, until Ctrl+C. |
| `boussole stop` | Stops the server. |
| `boussole init SUBJECT_DIR` | Creates `subject.yaml`, `cursus/` and the agent instructions. |
| `boussole validate SUBJECT_DIR [--check-videos]` | Runs the validator. |
| `boussole sources SUBJECT_DIR [--all]` | Lists the documents against `cursus/sources.yaml`: new, changed, pending, gone, with the entries to add. |
| `boussole brief SUBJECT_DIR [--only DOCUMENT]…` | Says where a subject stands, for an agent that continues it: documents to take in, each chapter with its documents, sessions (written or not) and notions, the lexicon, the learner's profile. |
| `boussole lock SUBJECT_DIR [--off]` | Locks a subject once every document is in (`locked` in `syllabus.yaml`): documents added later are left out (`F046`), the final mock exam can be written. `--off` unlocks it. |
| `boussole project SUBJECT PROJECT [--lang LANG] [--path]` | Copies the files of a project of a track (`cursus/projects/<folder>/`, shown by a `::project` step) into `$XDG_DATA_HOME/boussole/projects/<subject>/<folder>/`, once, then prints that folder and its files; never replaces the learner's copy, launches nothing (`TrackProject`). |
| `boussole index SUBJECT_DIR [--before SESSION]` | Lists every question of a subject, one per line, with how many times it is asked again (`::ref`): agents pick warmup and review questions there. |
| `boussole devices [pair\|accept\|deny\|rename\|access\|remove]` | Pairs other devices of the network and manages them, through the running server's `/api/devices`. |
| `boussole` (alone, beta) | In a terminal, the same full screen (Lanterna, `cli.admin`); without a terminal, the help: the server (start, stop, restart, network on or off in `config.yaml`), the devices (requests, pairing with its QR code), the tracks of `config.yaml` (validated as `boussole validate` does, with their documents to take into account; add or remove a folder). `ServerControl` and `TrackCheck` are what it shares with `open`, `stop` and `validate`. |
| `boussole remind EVENT` (V2) | Shows the reminder of an event (called by system timers). |
| `boussole import-legacy …` (planned) | Imports the former Markdown sessions and Boussole settings. |

`spring-boot-maven-plugin` packages the commands, the server and the interface as one
executable `boussole.jar`. `bin/package` makes of it a program of its own for each system
(`jlink` for a smaller Java, `jpackage` for the program), which the release workflow publishes;
a packaged Boussole starts its server by running its own program again (`Launcher`).
The server runs with a bounded heap, the serial collector and two compiler threads
(`Launcher.SERVER_JAVA_OPTIONS`, repeated in `bin/package`): it stays up between sessions.

### `web/`

Angular, built and tested by `frontend-maven-plugin` during the build of `boussole-server`,
into its resources. See §5.

### `skills/`

Instructions for agents (Agent Skills format, one `SKILL.md` per skill) that build a course from
the learner's documents. `boussole init` installs them in the subject folder with an `AGENTS.md`
that any agent can read. See §7.

---

## 3. Design patterns

A pattern is used where it solves a real problem, and the class name says which one it is.

| Pattern | Where | Why |
|---|---|---|
| Ports and adapters | between `core` and `adapters` | the domain knows neither Spring, nor SQLite, nor systemd |
| Use case | `core/*/` | one action = one class |
| Repository | ports of `core` | data access behind an interface |
| Strategy | `AnswerParser` per exercise type; `ResponseChecker` per kind of question; `ReminderScheduler` per OS | add a case without touching the others |
| Template method | `LineAnswerParser`: each answer type only says how a line reads and what the lines make | the reading loop and its error handling exist once |
| Registry + factory | `DirectiveParserRegistry`, `AnswerParserRegistry` | a new directive or exercise type is a new class, registered |
| Sealed interface + exhaustive `switch` | `Block`, `Answer`, `Expectation`, `LearnerResponse`, `BlockView`, `ScheduledEvent`; in `web/`, the `@switch` of `BlockListComponent` on the block type | the compiler lists every place a new type must be handled |
| Composite | `Validator` of `ValidationRule`s | one rule per file, tested alone |
| Command | planning actions (`MoveEvent`, `PinEvent`…) | undo and history |
| Observer (domain events) | `EventChanged` → `ReminderSync` | planning does not know reminders exist |
| Value object | `ExerciseKey`, `SessionKey`, `Rational`; later `EventId`, `TimeSlot`, `Offset` | no bare `String` or `long` travelling around |
| Facade | `LearnFacade` in `web/`, one per feature | components talk to one service |

---

## 4. Reminders

There is no separate kind of "notification". There are **scheduled events** (a study session,
an exam, a deadline, a class of the timetable, a task), and any of them can be reminded.

```java
public sealed interface ScheduledEvent
        permits StudySession, Exam, Deadline, TimetableClass, Task {
    EventId id();
    LocalizedText title();
    TimeSlot slot();
    String context();      // "RESEAUX · Adressage IPv4 · 60 min"
    DeepLink link();       // the page to open
}
```

```
ScheduledEvent ─► ReminderPolicy ─► ReminderPlanner ─► ReminderScheduler (port)
                  rules per event    applies rules,    sync(List<Reminder>)
                  kind, overridable  quiet hours,      ├─ systemd user timers
                  per event          daily cap         ├─ launchd
                                                       └─ Windows Task Scheduler
```

- No daemon: when the plan changes, `ReminderSync` writes system timers for the next 7 days.
  `sync` is idempotent: it compares the installed timers with the expected ones and changes
  only the difference.
- A timer runs `boussole remind <event>`, which shows one notification: title, context line,
  and an *Open* action running `boussole open <link>`.
- Without a supported scheduler, reminders are shown only while the interface is open.

**Durations are estimates, except for timed sessions.** The `duration` of a lesson is its content
timed at a normal pace; a lesson ends with its closing, never with a timer. Reviews and exams
(`kind: review`, `exam`) are timed: their duration is the time allowed, and their questions are
sized to fill it. Each block has its own time at a normal pace, which the step shows: the
`minutes` the author wrote, or else an estimate of `boussole-format` (`ReadingTimeEstimator` for what
is read, `QuestionTimeEstimator` for a question; FORMAT.md §5.7); the server sends it unrounded on
each block, and the interface adds up the blocks of a step. The player records the time actually spent,
and the planner (V2) plans with the learner's measured pace, which varies from day to day,
rather than with the estimate alone.

---

## 5. Interface (`web/`)

```
web/src/app/
├── core/        BoussoleApi and the types of the API (api.ts), language, theme, settings panel
├── i18n/        the interface in English and French, compiled in
├── cap/         the Heading: its pages (/cap, /cap/days/:day, /cap/later, /cap/settings), the card of the home page
├── review/      the questions to review: the page /review, the card of the home page
├── learn/       subjects, course outline, session player, side panel (video, PDF)
│   ├── blocks/     BlockListComponent and one component per kind of block
│   └── question/   MCQ and exercises, sharing QuestionState and QuestionFooterComponent
├── plan/        today, week, deadlines, quick add                        (V2)
└── shared/      Markdown (markdown-it, KaTeX, :term, :pdf, gaps), code blocks (highlight.js), Mermaid
```

- **The home page** puts on top the session to resume (in the track studied last: the session
  answered in last, unless finished, else the next one whose `prerequisites` are finished), with
  how many of its questions are answered, and the next session of the two tracks studied after
  it. Under them, the questions to review, once one was missed: how many today and from which
  tracks. Then every track on a line: its next session, a ribbon of its chapters (each as wide as its
  sessions, filled as far as they are finished, the one to resume ringed), how many sessions are
  finished, when it was last studied. The tracks are grouped by domain, each with the learner's
  specialty in it (`FieldStanding`), the tracks without `domain` last, or by progress
  (`track-groups.ts`); the choice is kept on the browser. While the Heading plans (an exam date
  ahead), its sessions of tonight and the exams stand beside the tracks; *The Heading* joins the
  header. A track's page puts the session to resume first, then its chapters and sessions on a map
  (`CourseMapComponent`): the block to go on with is the only one filled, the finished ones step
  back, and pointing at a block lights those it needs and those it opens (`neighbours()`). Each
  session comes with how many of its questions are answered and right, and its stars
  (`SessionProgress`, computed by the server from the progress kept). A session whose
  `prerequisites` are not finished (`CourseOverview.waitingFor`) is locked in guided mode (it stays
  on its first screen, which links to them) and only advised after them in free mode. That first
  screen lists the objectives, the sessions it builds on (finished or not) and how it goes: each
  part with its explanations, examples, questions and minutes (`session-outline.ts`). Once
  questions are answered, its button goes on at the step after the last of them.
- **The review** (`/review`, `ReviewPageComponent`) draws each question from the session that
  holds it, opened through `LearnFacade` so that its landmarks, its lexicon and its images work;
  the session of the next question is read ahead (`readAhead()`), so that *Next* shows it at
  once. `SessionRun.beginReview()` makes every `QuestionState` start afresh and answer with no
  session.
- **In a session**, the bar of the session is the only one (`in-session` on the root): the track
  and the session, the time large in the middle, the streak and the rank small beside the tools of
  the study, and a menu
  that opens the search and the settings of the header (`HeaderTools`) and copies the ID of the
  step. A ribbon under it has a stroke per step, by part. The keys of the controls show from the
  first key typed until the mouse is used again (`KeyHintsService`: with the keyboard, always or
  never); those of the choices of a question sit inside them.
- **A lesson is one page** by default (`reading.ts`): the steps reached show one under the other, the
  next one joins them with *Next*, within what the guided mode allows (`gate`), and a finished lesson
  shows whole. `ReadingDirective` marks that page, so that a step by step inside it shows all its
  stages. The step being read stays the current one (`?screen=N`) as the page scrolls. The first step
  and the wrap-up stand alone; so do the steps of a review or an exam.
- **The search** of the header (`SessionSearchComponent`, `/` or Ctrl+K from anywhere) finds a
  session in every track and opens it: an exact ID first, then the IDs that begin so in the order
  of their numbers, then the words of the title, case and accents ignored (`searchSessions()`).
  It reads the tracks and their sessions at each opening (`LearnFacade.searchableSessions()`:
  `GET /api/subjects`, then each track), with no endpoint of its own.
- **The session player** shows **one screen at a time**, never the whole session
  (`sessionPlan()`): the goal, then within each part (warm-up, each notion, checkpoint,
  practice) the explanation, the worked example and each question on a screen of their own,
  then a closing screen. *Previous* and *Next* (or ← →) move between them. Beside it, the plan
  of the session drawn as a path (`SessionPathComponent`): a node per screen, winding down through
  a zone per part (warm-up, each notion, checkpoint, practice, each its own tint), opened by a
  sign on the line; the component computes every position, and zones and line are one SVG; the
  path scrolls back to the current screen at each change of screen, and may be scrolled by hand,
  its scroll bar on the left, and folds away to give the text its room (kept in the browser,
  `boussole.trail`); green once seen, the colour of its verdict for a question with its
  stars on a plate under it (`StarsComponent`), locked
  while a question before it waits for an answer; and the video or the document opened (the
  browser's own PDF viewer, at the page). The screen is in the address and, for the next
  visit, in this browser; `SessionRun` keeps the answers of the sitting. A lesson ends with
  *I have finished this session*; a review or a mock exam starts with its countdown and ends
  with the number of questions right at the first attempt; the wrap-up gives the stars of each
  part and the total of the session, counting up. `SessionRun` measures the time
  spent while the page is visible.
- **A question** owns a `QuestionState`: hints revealed one at a time before answering, then
  **one answer**, which closes the question for the sitting. The server answers it with the
  verdict, its stars and the correction together: the right answer turns green, a wrong one red
  with its feedback, the stars arrive one by one beside the verdict, and
  `QuestionCorrectionComponent` shows *why* (the solution) beside the question,
  or below it on a narrow screen. In an exam, the correction waits for the end, and there is no
  hint. A free exercise shows its solution first, then the learner grades their answer: in three
  words, or by ticking the criteria of its rubric, which come with the solution only (the share
  of their weight gives the stars, `CheckResult.share`). With `paper=true` it has no text area. A fill
  exercise places its fields where the statement has `[[N]]` (`FillGaps`).

- **Standalone components and signals.** State lives in services, exposed as signals; no NgRx.
- **Container and presentational components.** A container gets data from its feature's
  facade; a presentational component only has inputs and outputs.
- **Translations** with Transloco, so the language changes without reloading. The interface is
  in English and French (the learner's choice, else `language:` of `config.yaml`, else the
  browser's); course content keeps its own language.
- **The look**: rounded, colourful; relief marks one thing, what comes next (*Resume*, *Check*, *Next*, the step the learner is on in the Trail), and every other control is flat, the Nunito font bundled with the
  interface. A session is calmer: a plain ground, the text of the course in STIX Two Text (`--read`, close to the letters of KaTeX) on lines of about 70 characters, frames reduced to a line in the colour of their kind, one strong button at a time (*Check*, then *Next*), the Trail folded until asked for. Each track has its colour (`trackColor()`), one of seven places whose neighbours stay told apart, colour-blind eyes included: `TrackColors` gives it the first time a track is listed, never twice in a domain while the palette lasts, and keeps it (`V8__track_color.sql`); the learner may choose another. It is set as `--subject` (lines, dots, text) and `--subject-fill` (the ground of a text), with shades of its own for Nuit. The map of a track keeps to that one colour; in a session, its chapter and its notions take two shades of it, alternating (`chapterTint()`).
  The header, one quiet bar, shows the time, the rank (`RankEmblemComponent`), the level and the streak from its first day
  (`StatsService`), and leads to the profile (`ProfilePageComponent`: the card, the route of
  divisions, the next one, the fields Sage asks for, each specialty) and to the tiers
  (`RanksPageComponent`: the culture, overall, beside one branch per field, its specialty from
  Novice to Luminary with where the learner stands); each answer shows what it was worth and the points it
  earned. A division higher than the one last seen on this browser (`rank.seen`) is shown once,
  full screen (`PromotionComponent`).
- **Bubbles**: entering a page or a screen, its elements pop in one after the other (the
  `bubble` keyframes, a rank `--i` per element). They animate `scale`, `translate` and
  `opacity`, never `transform`, so that centring and pressing are left alone; nothing moves when
  the system asks for reduced motion.
- **Motion never makes the learner wait**: after *Next* or *Resume*, everything is still in
  about 300 ms, and after *Check* the correction reads as soon and the last star lands within half a
  second. `--bubble-time` and `--bubble-step` set the pace of the bubbles,
  the stars follow it, and a scroll Boussole decides goes through `glideTo()` or
  `glideIntoView()` (`shared/glide.ts`, 200 ms, stopped by the wheel, a finger or a key), never
  through the smooth scroll of the browser. Only a new division takes its time.
- **Icons** are SVG paths of `shared/icon.component.ts` (`<app-icon name="…">`, or `iconSvg()` in
  markup built outside templates). No emoji or pictographic character anywhere in the code.
- **Two themes** from CSS variables: *Brume*, a soft light ground for reading, and *Nuit*, very dark (near black, soft grey text, dimmed colours) for reading at night. `ThemeService` follows the system unless the learner chose (*System*, *Day*, *Night* in the settings) and sets `data-theme` on the root; `index.html` sets it before the app starts, so a night page never flashes white. The night of the places of the game (the high tiers, the achievements, a new division) is the same in both.

---

## 6. HTTP API (excerpt)

A track may exist in several languages: subjects with the same ID (FORMAT.md §9).
`ContentRepository.versions` lists them, `CourseVersions` picks the one asked for (`?lang=` on
every call that reads content, the attempt included, since a typed answer is in a language),
and progress stays keyed by ID, so it is shared. Answers, hints and solutions never reach the
browser before they are asked for. Boussole looks
at a web page only when the learner opens it, and never at an address of this machine or its
local network (`HttpWebPages`). Under `/api/subjects/{subject}`:

```
GET  /api/subjects?lang=                 tracks (once each, in lang when they have it), progress, the session to resume
GET  …?lang=                             chapters (the chapters each waits for), sessions (written, finished, the sessions of their chapter they need, stars), lexicon, the languages of the track
GET  …/sessions/{session}                parts and blocks; questions without answers, with the verdict and stars of one already answered in a lesson
POST …/sessions/{session}/finish         { spentSeconds }
POST …/exercises/{id}/attempts?session=  verdict, each part judged, the stars and the correction, recorded
POST …/exercises/{id}/forgotten?lang=    the learner no longer knows: the correction, counted as wrong (only once the question was answered)
POST …/exercises/{id}/hints              the next hint, recorded
GET  …/exercises/{id}/solution           after an attempt (at once for a free exercise)
GET  …/files/{path}                      a file of the subject folder: PDFs, videos (range requests), images; a Word or PowerPoint document as its PDF (`ShowDocument`), 404 without LibreOffice; `?original` for the file itself
GET  …/lang/{lang}/files/{path}          the same, in one version of the track (the language in the path keeps relative links)
POST …/sessions/{session}/assistant?lang= the Aside: { screen, question, stepByStep, history, practiceAttempt, answers } → blocks, rawText, practice, usage, limitReached
GET  /api/assistant                      the settings of the Aside (hasKey, never the key), the tokens of the day, the providers
PUT  /api/assistant/settings             { provider, baseUrl, model, strongModel, dailyLimit, apiKey: null keeps it, "" removes it }
GET  /api/cap?lang=                      the Heading: active, tracks, days, later, notice, offer, week, exceptions, settings
PUT  /api/cap/tracks/{subject}           { exam: { day, start, end } | null, confidence: 0..100, pace: 0.5..3 | null }
PUT  /api/cap/week                       { days: [{ weekday: 1..7, slots: [{ start, end }] }] }
PUT, DELETE /api/cap/days/{day}          the free time of one day { slots }; DELETE gives it back to the week
PUT  /api/cap/importance/{subject}/{chapter} { importance: key | useful | none | null (as the plan says) }
POST /api/cap/notice/close               the notice of a day without a session, closed for today
GET  /api/review?lang=&another=          the questions to review today: answered, left, another, returns, nextDay, tracks; another=true begins 8 more
PUT  /api/review/tracks/{subject}?lang=  { reviewed: true | false }: a track in the review or out of it
GET  /api/references/preview?url=        whether a web page a course cites may show beside the text
GET  /api/stats                          points, culture rank, specialty of each field, streak, records, route
GET  /api/ranks                          both ladders: every division, where it starts, its first level
GET  /api/achievements                   each achievement: the value counted, the levels reached, the values they ask
POST /api/pairing/preview, /claim       a device gives the owner's code; claim sets its key in a cookie (network port only)
POST /api/pairing/requests               a device without a keyboard asks, and shows the code it gets
GET  /api/pairing/requests/{id}          pending, accepted (its key in a cookie, once), denied or expired
GET  /api/devices                        the network, the requests waiting, the paired devices (this computer only)
POST /api/devices/pairing                a code for one device { access: full | read-only }, and the addresses with it
POST /api/devices/requests/{code}/accept { access }; …/deny
PATCH, DELETE /api/devices/{id}          rename, change access; remove
GET  /api/server                         lets boussole open recognise a running Boussole
POST /api/server/stop                    boussole stop
```

The Aside: `screen` counts the steps of the session from 0 as the player does (`sessionPlan()` of
`session-screens.ts`: 0 is the goal, then the steps of each part, the last is the end); `history`
gives each earlier answer as its `rawText`, the text the model wrote, its practice question
included, so that the model sees the questions it asked; `practiceAttempt`
(`{ statement, choices, correct, picked, verification }`) is the learner's answer to the last
practice question, and the question may then be empty; `answers` (optional,
`[{ "question": "<id>", "answer": "<readable text>" }]`) gives the learner's answers to the
questions of the session drawn in this sitting, drafts included, as the browser keeps them. After
a reload while the Aside writes, the conversation kept ends on a question without its answer: the
interface offers *Try again*, which asks it again as it was. Without a model, or without the key its
provider needs, the server answers 409 `{ "error": "not_configured" }`; when the provider fails or
takes more than 60 s, 502 `{ "error": "provider", "message" }`; once the daily limit is reached,
200 with `limitReached: true` and no blocks, the model not asked.

**The streamed answer.** The same `POST`, with `Accept: text/event-stream`, answers as server-sent
events (`AssistantEvents`, an `SseEmitter` fed from a virtual thread): `phase`
`{ "phase": "reading" | "writing" | "checking" | "fixing" }` as `AskAssistant` goes through them;
`progress` `{ "tokens": n }` while the model writes, at most every 200 ms; then exactly one
`answer`, the same JSON as the answer not streamed, or one `error` `{ "error", "message" }` with
the codes above (`not_configured`, `provider`; `refused` for an empty question, `not_found`). Once
the limit is reached, the `answer` comes at once. The interface reads it with `fetch`
(`askAssistantStreamed`), and aborts it when the conversation goes; the server still finishes the
answer, so that its tokens count. `OpenAiCompatibleModel` asks the provider for a streamed answer
(`"stream": true`, `"stream_options": { "include_usage": true }`): while it comes, the tokens are
estimated from the characters (four to a token, reasoning included); at the end, those the
provider counted are kept, estimated the same way when it gives no usage. A provider that answers
whole is read whole; one that refuses the streamed request (400, 422) is asked once more without
it; one that stops for 60 s in the middle of its answer is a `provider` failure.

The Heading: every change answers with the Heading made again, so that the interface draws what it
gets. Days are `2026-12-14`, times `19:30`, both in the time zone of the computer; a setting out of
range or two stretches of a day that overlap is a 400.

---

## 7. Agent skills

Agents work on the files, the application reads them: Boussole writes no course with an AI
itself. It calls a language model in two places only: the Aside, which answers a question inside a
session with the model the learner chose (§2, `learn.assistant`), and a convenience of `boussole`
alone: on the Tracks screen, `r` starts
Claude Code (`claude --print`, or the program named by the `boussole.agent` system property) in
the folder of a track whose plan is approved: to take in the documents that arrived, changed or
went, those the learner ticks (`DocumentPick`; the others wait, named in the brief as left for
later), else to write the sessions left; the final mock exam (the last session of the plan, an `exam`)
waits until the learner locks the track (`L`, `TrackLock`). Its prompt carries the brief of the
track (`TrackBrief`, the output of `boussole brief`), so that it continues the track instead of
reading every session again. That agent changes the files of the track only (`--permission-mode acceptEdits`, `Write` and
`Edit` left out of `--allowedTools`), searches the web (`WebSearch`, `WebFetch`: guessing costs more than a search), and runs any
command (`Bash` allowed) in the sandbox of
Claude Code (`Sandbox`; `bwrap` and `socat` on Linux, none on Windows: else the agent is not started), which writes
only in the track and has no network (`--settings` with `sandbox.allowUnsandboxedCommands: false`):
a loop or a variable, which rules by command prefix cannot check, is no longer refused. The same
sandbox and `Bash` rule go into the `.claude/settings.json` of the track (`ClaudeHooks`), unless
the learner set up a sandbox of their own, so that an agent opened by hand gets them too. The
agent waits for the agents of the chapters it starts in the background
(`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0`; Claude Code stops them after 10 minutes otherwise). Its events go to `.boussole/runs/<time>.jsonl`, with its process number in a
`.pid` beside them, so that the screen shows where it stands and the tokens it spent (the totals
of every model it used, the agents it started included, counted at input price as
`docs/research/couts.md` does, `Tokens.weighted()`, and the cost at list price) even after
`boussole` closed and opened again: the session each agent of a chapter writes comes from the
files it writes in `cursus/<chapter>/`. The agent runs inside a short `sh` script that, once it
ends, asks the validator how many sessions are written and says it with `notify-send`, when the
desktop has it.
The skills shipped in `skills/`:

| Skill | Role |
|---|---|
| `learner-profile` | Asks the learner a few multiple-choice questions on how they learn, and writes `learner.yaml`. |
| `track-translate` | Writes a version of a track in another language next to it, translating text only and keeping every ID, so that progress and the place in a session carry over. |
| `cursus-discover` | With no documents (`boussole new`): asks what the learner wants, finds open sources on the web, downloads those whose licence allows it and sums up the others in source notes, records each with its address and licence, then hands over to `cursus-plan`. |
| `cursus-plan` | Reads `sources/`, writes `syllabus.yaml` with `status: proposed`, and stops for the learner. |
| `seance-write` | Writes one session following `FORMAT.md`, in the language of the sources. |
| `exercise-author` | Exercises and MCQs: feedback for each wrong choice, hints in tiers, answers recomputed. |
| `exam-build` | Reviews and mock exams: as many questions as the time allows, mostly MCQs, mirroring the past exams. |
| `lexique-build` | Terms and definitions for a learner who has never seen them. |
| `video-find` | Videos per notion, kept only if `boussole validate --check-videos` accepts them. |
| `sources-update` | Takes the documents that arrive or change into the course: new sessions with new IDs, never a renumbering; records each in `cursus/sources.yaml`. |
| `cursus-fix` | Runs `boussole validate` and fixes until there is no error. |

`boussole init` installs them in the subject folder:

| File | Owner | On a new `init` |
|---|---|---|
| `.boussole/skills/<skill>/SKILL.md`, `.boussole/FORMAT.md` | Boussole | rewritten, so skills follow the installed version |
| `AGENTS.md` | shared | only the block between `boussole:start` and `boussole:end` is replaced; the rest is the learner's |
| `CLAUDE.md` | shared | an `@AGENTS.md` line is added once, since Claude Code reads `CLAUDE.md` rather than `AGENTS.md` |
| `.claude/settings.json` | shared | only the hooks marked `boussole-bus` are replaced; the rest is the learner's |
| `subject.yaml`, `cursus/syllabus.yaml` | the course | created when missing, never overwritten |
| `learner.yaml` | the learner | copied from `$XDG_CONFIG_HOME/boussole/learner.yaml` when missing and that file exists, never overwritten |

`AGENTS.md` gives the exact command that runs the validator of this installation
(the packaged program, or `java -jar …/boussole.jar validate .`), so agents run the right version even when another
program is called `boussole`.

**The bus of a track.** Whatever agent works on a track, `boussole` shows what it does on the
Tracks screen. Each one adds lines to `.boussole/bus/events.jsonl`, the time in seconds then a
JSON object:

- Claude Code by itself, through the hooks `boussole init` writes in `.claude/settings.json`
  (`SessionStart`, `PreToolUse`, `SubagentStart`, `SubagentStop`, `Stop`, `SessionEnd`): a line
  of shell that appends what Claude Code gives the hook, a few milliseconds per action. The
  tokens come from the transcripts the hooks name.
- Any other agent with `boussole bus EVENT --tool NAME` (`start`, `doing`, `writing`,
  `agent-start`, `agent-end`, `waiting`, `end`), as the `AGENTS.md` of the track tells it.
- An agent that says nothing still shows: a session file of the plan changed in the last two
  minutes is shown as being written.

A learner's path: run `boussole init` on the folder of documents, ask an agent to build the
course, read and approve the syllabus, let the agent write the sessions; the interface reloads
by itself.

---

## 8. Configuration and data

```yaml
# ~/.config/boussole/config.yaml
language: fr                   # interface: en | fr
port: 7420
free_navigation: false         # true: a lesson lets you go on without answering
tracks_dir: ~/Boussole          # where boussole new creates a track (default ~/Boussole)
network: false                 # true: other devices of the local network may pair (boussole devices)
network_port: 7421             # where they reach it, over HTTPS
subjects:
  - ~/courses/mim-m1/RESEAUX
  - ~/courses/mim-m1/OC
reminders:
  quiet_hours: "22:15-07:00"
  daily_cap: 3
assistant:                     # the model of the Aside, the questions asked inside a session
  provider: opencode-zen       # openrouter | opencode-zen | ollama | lmstudio | custom (default opencode-zen)
  base_url: https://…/v1       # that of the provider when not set; required for custom
  model: big-pickle            # none: the Aside is not configured
  strong_model: …              # asked for a step by step; the model when not set
  daily_token_limit: 100000    # tokens read and written a day, every track together; then the model is not asked
  max_output_tokens: 4000      # the longest answer, the reasoning of a model that reasons included
```

The settings of the Aside in the interface rewrite the `assistant:` section of `config.yaml`, and
only it (comments inside the section are not kept): there is one place to read them.
`max_output_tokens` is set in the file only. **The key is never in `config.yaml`**: the interface
writes it in `assistant-key`, beside `config.yaml`, created readable by its owner only (600); the
variable `BOUSSOLE_ASSISTANT_KEY`, when set, wins over the file. The browser never receives it,
only whether there is one. The question, the step and the learner's answers in the session go to
the provider chosen: a model on this computer (Ollama, LM Studio) keeps them on it.

| What | Where |
|---|---|
| Configuration | `$XDG_CONFIG_HOME/boussole/config.yaml` |
| The key of the Aside's provider | `$XDG_CONFIG_HOME/boussole/assistant-key` (600), or `BOUSSOLE_ASSISTANT_KEY` |
| Progress, plan, history, paired devices, the tokens of the Aside each day, the settings and last plans of the Heading | `$XDG_DATA_HOME/boussole/state.db` |
| Network certificate | `$XDG_DATA_HOME/boussole/network/` (`network.p12` and its password, readable by its owner only) |
| Courses | the subject folders listed in the configuration, never inside Boussole |
| Agent runs started from `boussole` | `<subject>/.boussole/runs/` |
| Built-in tracks | `$XDG_DATA_HOME/boussole/guide/<track>/<language>/`, rewritten at each start |
| The learner's copies of projects (`boussole project`) | `$XDG_DATA_HOME/boussole/projects/<subject>/<folder>/`, never rewritten |

On macOS and Windows the equivalent per-user folders are used.

---

## 9. Conventions

1. **Packages by feature, not by layer**: everything about reminders is in `reminder/`.
2. **Names say the role**: a use case is named by its verb (`SubmitAttempt`); every other role
   has its suffix: `…Repository`, `…Checker`, `…Rule`, `…Scheduler`, `…Facade`, `…Component`,
   `…Controller`, `…Command`.
3. **Names say the hierarchy**, so that listing a package is enough to understand it:
   - a subtype ends with its supertype's name: `VideoBlock` is a `Block`, `NotionPart` a `Part`,
     `ExampleDirectiveParser` a `DirectiveParser`, `NumberExpectation` an `Expectation`;
   - a part of something is prefixed by its owner: `CourseSubject`, `CourseLexicon`,
     `LexiconTerm`, `SyllabusChapter`, `ExerciseHint`, `McqChoice`, `FillGap`;
   - nested types (`RawNode.Text`, `AcceptedText.Exact`) are kept for the small closed variants
     of one type.
4. **Immutable by default**: `record`s, unmodifiable collections. No `null` in the domain;
   `Optional` only as a return type.
5. **An interface needs a reason**: a port to the outside world, or at least two
   implementations.
6. **Small classes, short methods**, and names that make comments unnecessary. Comments explain
   *why*, never *what*.
7. **Tests**: JUnit 6 and AssertJ. The parser is tested on reference files
   (`examples/` and `boussole-format/src/test/resources`); each validation rule has its own test
   class; ArchUnit checks the module dependencies.
8. No emoji in the code, the interface or the command output: icons are SVG (§5), words say the rest.
9. Code, comments, commits and documentation in English. Commits, versions and releases follow
   [`CONTRIBUTING.md`](CONTRIBUTING.md).
10. **Docs follow the code, in the same commit.** [`AGENTS.md`](AGENTS.md) has a recipe per kind of
    change (block, exercise type, diagnostic code, use case, command, interface text) listing
    every file it touches; `DocumentationSyncTest` (in `boussole-cli`) fails the build when the
    format, the diagrams or the interface types no longer match the code.

---

## 10. Stack

| | |
|---|---|
| Java | 25 (LTS), Maven multi-module |
| Server | Spring Boot 4 |
| Persistence | SQLite (xerial JDBC), migrations run by `SqliteDatabase` |
| Course files | own line-based parser for the structure, SnakeYAML Engine, PDFBox for page counts; Markdown rendered by markdown-it in `web/` |
| CLI | picocli; Lanterna for `boussole` alone; QR-Code generator (Nayuki) |
| Interface | Angular 22 (standalone components, signals), Transloco, markdown-it, KaTeX, highlight.js (the languages of `code-fence.ts` only), Mermaid |
| Tests | JUnit 6, AssertJ, ArchUnit; Vitest for `web/` |

---

## 11. Roadmap

1. ✓ `boussole-format`: model, parser, validator, tested on `examples/`.
2. ✓ Server and session player: blocks, exercises, hints, video, PDF.
3. ✓ Skills and `boussole init`, tried on a full subject (OC, 25 sessions).
4. `boussole import-legacy`.
5. V2: scheduled events, planner, reminders, timetable (iCal).
6. V3: spaced repetition, notes and highlights, code exercises, statistics.
