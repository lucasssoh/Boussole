---
name: exam-build
description: Build a timed session of a Boussole course — a review or a mock exam — whose number of questions fits the time allowed, mostly multiple-choice, drawn from the lessons and the past exams. Use for every session of kind review or exam in the syllabus.
---

# Build a review or a mock exam

A lesson teaches; a **timed session** checks, against the clock. Its `duration` in the syllabus is
the **time allowed**, not an estimate: the learner works until the time is up. So the questions
must fill that time, no more, no less.

| `kind` | When | Questions | Hints | Solutions |
|---|---|---|---|---|
| `review` | end of a chapter, or a few days after it | mostly earlier questions asked again (`::ref`) and close variants | yes | after each answer |
| `exam` | before a real exam, at its real length | new questions, in the form of the real exam | none | when the time is up |

## 1. Size it to the time

Each question takes an estimated time at a normal pace: **choosing** an answer is quicker than
**building** one. Without `minutes`, an exercise takes the time to read its statement, the time of
its answer below, and half the time to read its solution (FORMAT.md §5.7).

| Question | Minutes |
|---|---|
| `mcq`, one answer | 1 |
| `mcq`, `multiple=true` | 1.5 |
| `order`, `match` | 0.5 per item or pair, at least 2 |
| `numeric`, `text` | 2 |
| `fill` | 1 per typed gap or number, 0.5 per choice gap (at least 1) |
| `free` | 8, or 10 with `paper=true` |

**Every exercise you write says its time, `minutes=N`**, as the `exercise-author` playbook
counts it: a hand simulation 1 to 2 minutes per step of the algorithm, a proof on paper 5 to 15.
`boussole validate` warns (`P018`) on an exercise estimated at 10 minutes or more without it. Add
questions until their total is **90 to 100 % of `duration`**: `boussole validate .` warns
(`P008`) below 80 % or above 110 %.

Example: a 20-minute review → 14 single-choice MCQs and 2 exercises of `minutes=3` (14 + 6 = 20).

## 2. Choose the questions

- **Mostly MCQs and fills**: in a given time they cover the most ground. A proof, an algorithm or
  a calculation from the exam becomes a `fill` with choice gaps for its steps and a number gap
  for its result. Typed answers stay short and precise (a value, a keyword); `free` only when the
  real exam asks for a written answer nothing else can check, then with a `:::rubric` marked as
  the exam would be, and `paper=true` when the exam is written by hand (`exercise-author`).
- **Cover every goal** of the sessions concerned at least once, weighted by how much of the
  course each takes.
- **Review**: reuse the lessons' questions with `::ref{id=…}` (retrieving what was learnt is what
  makes it stay), chosen from `boussole index . --before <session>`, those asked again rarely
  first, and add variants that change the **setting or the question asked**, not only
  the values. About a quarter of a chapter review comes from **earlier chapters**, and at least
  one question asks **which method applies** between two close notions.
- **Cumulative review** (planned by `cursus-plan` mid-track and before each exam): questions
  from every chapter so far, weighted towards those studied longest ago.
- **Final mock exam** (the last session of the plan, an `exam`): write it only once the track is
  locked (`locked` in `cursus/syllabus.yaml`); before that, leave it and say it waits for the lock.
  Once locked, building it again costs as much as building it the first time: when the learner
  asks for it, say so first, then do it if they confirm.
- **Mock exam**: read the **past exams** in the sources first, and mirror them: same kinds of
  questions, same balance between chapters, same difficulty, same length. Write new questions;
  do not reuse the lessons'. Say in the statement when a question is adapted from a past exam.
- Order: **mixed** within a review: notions, types of question and chapters alternate, never
  grouped notion by notion (mixing makes the learner pick the method, as the exam does). Within
  a mock exam, as the real exam does.
- Every question still has its `solution`, explaining why the right answer is right, and every
  wrong MCQ choice its feedback: in a review the learner sees them right after each answer, in
  an exam when the time is up. In a review, every question has hints, one or two at most
  (the learner has seen the notion already); in an exam, none.

## 3. Write it

A timed session has no notion and no `:::example`: an optional short introduction (what it
covers, how long), then the questions.

```markdown
---
id: r19
objectives:
  - Revoir la dualité en conditions d'examen.
prerequisites: [oc.dualite.s11, oc.dualite.s12, oc.dualite.s13]
terms: [dual, ecarts-complementaires]
---

Révision du chapitre Dualité : 20 minutes, 16 questions.

::ref{id=s11-a1}
::ref{id=s12-a2}

::::mcq{#r19-q1}
…
::::
```

In the syllabus, the session reads:

```yaml
      - id: r19
        title: Révision — Dualité
        kind: review
        duration: 20
        goal: Retrouver les résultats de dualité sans notes, en temps limité.
        file: 19-revision-dualite.md
        prerequisites: [oc.dualite.s11, oc.dualite.s12, oc.dualite.s13]
```

Every review and mock exam has `prerequisites`, in the syllabus and in its front matter: without
them it waits for nothing and the learner can open it before the lessons it asks about.

- A chapter review: the lessons of its chapter.
- A cumulative review: the last session (or the review) of each chapter it covers.
- A mock exam: the cumulative review before it, or the reviews of the chapters it covers.

Then run `boussole validate .` until it ends without error, and fix `P008` and `P009` (no notion,
no worked example) for this session.

A review or a mock exam you build says who wrote it like a lesson: `written_by` with your
exact model ID, your tool and today's date.
