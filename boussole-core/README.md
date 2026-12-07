# boussole-core

The domain: what a learner does with a course. No framework, no database, no network.

**It knows how to** open a course and a session, check a response to an MCQ or an exercise,
reveal hints one at a time, show a solution once it is allowed, record a finished session, and
answer a question in the Aside: the context of the step for a language model, without the solution
of a question not answered yet, and its answer read back in the course format.

**It does not** read files, store anything or speak HTTP: it asks its ports,
`ContentRepository`, `ProgressRepository`, and for the Aside `LanguageModel` and
`AssistantSettingsRepository`, implemented in `boussole-adapters`.

```java
SubmitAttempt submit = new SubmitAttempt(content, progress, RewardedSubjects.all(), Clock.systemDefaultZone());
AttemptOutcome outcome = submit.submit(new ExerciseKey("oc", "s34-a1"), new ChoicesResponse(Set.of(1)));
outcome.result().verdict();   // CORRECT, PARTLY or WRONG
```

| Package | Contents |
|---|---|
| `learn` | the use cases, one class each, and the `ContentRepository` port |
| `learn.check` | the responses (`LearnerResponse`), a `ResponseChecker` per kind of question, `ExpectationMatcher` |
| `learn.progress` | `ExerciseProgress`, the keys, the `ProgressRepository` port |
| `learn.assistant` | the Aside: `AskAssistant` and its harness, the `LanguageModel` and `AssistantSettingsRepository` ports |

Tests: `QuestionCheckerTest` and `ExpectationMatcherTest` for checking; `LearningTest` runs the
use cases on [`examples/reseaux`](../examples/reseaux) with progress in memory; `AssistantTest`
the Aside, with a model that answers what the test tells it.
