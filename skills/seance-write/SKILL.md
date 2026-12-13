---
name: seance-write
description: Write one session of a Boussole course from the approved syllabus and the learner's documents, following the course format and its teaching contract (warmup, one worked example per notion, then an exercise right away). Use for each session, in syllabus order.
---

# Write one session

For lessons (`kind: lesson`, the default). Reviews and exams are built with `exam-build`.

Prerequisites: `cursus/syllabus.yaml` has `status: approved`. Write the sessions **in the order of
the syllabus**: each warmup asks about earlier sessions of the same subject.

Read first: `learner.yaml` (how this learner learns: it shapes everything below),
`.boussole/FORMAT.md` (the format), the syllabus entry of the session (title, duration, goal,
file), the pages of the sources it draws on, `cursus/lexique.yaml`, and the previous session's
file. If `learner.yaml` is missing, follow the `learner-profile` skill first.

## The teaching contract

The learner understands by **doing**, not by reading. Every session follows this shape, adjusted
by `learner.yaml` as the table after it says:

1. **Warmup** (`:::::warmup`, 5 minutes, first): two or three quick questions on **earlier
   sessions of the same subject**: one on the previous session, and **one or two from two to
   five sessions back**, or from an earlier chapter. Asking only about the previous session
   checks what is still fresh; what was learnt a while ago is what is about to be forgotten, and
   retrieving it then is what makes it stay. Reuse earlier exercises with `::ref{id=…}` or
   write new short ones. Pick them from `boussole index . --before <session>`, which lists every
   earlier question with how many times it is already asked again (`again`): prefer those asked
   again rarely, from different notions, so that the warmups of the track do not keep asking the
   same few questions; never a question of an exam.
   The warmup may also hold **one hook question** on what the session is about to teach,
   especially when it opens a new topic: a guess the learner can make from everyday intuition
   or from what they already know (« À ton avis… », « Devine… »), never one that needs the new
   notion. Trying to answer before the lesson, even wrongly, makes the lesson stick better
   (the pretesting effect). Write it as a new question (never a `::ref` to a later session), say
   in its statement that it is a guess, mark it `hook=true` (it earns no points), and let its
   solution open the session with no blame: nobody is expected to know yet. The
   first session of a subject has no warmup; the second asks only about the first.
2. **Notions**, each a level-2 heading with an ID: `## Le masque de sous-réseau {#masque}`.
   For each notion, in this order:
   1. `:::recall` of the terms and prerequisites the notion needs, **just before** it needs
      them, for a learner who may have forgotten or never seen them.
   2. The explanation: concrete, grounded in the sources. Introduce each term of the
      lexicon on first use with `:term[…]{id=…}`. Point to the source page with
      `::pdf[…]{src=… page=…}`.
   3. **One** `:::example`, fully worked, step by step: every state shown, in a
      `::::walkthrough` when it goes from one state to another (see the writing rules). One
      example per notion, never more: further cases become exercises. **Fade the help** along a chapter: in its first session
      the examples are complete; later, once the method has been shown, a notion that applies
      it again may follow its short example with a **half-solved** `fill` (the first steps
      given, the last ones to complete) before the learner does it alone.
   4. **Right away**, one or two exercises or MCQs of the **same kind** as the example
      (« À toi »). Every question, quick checks included, has hints, feedback on each wrong
      choice and a solution that explains why the right answer is right; for a calculation,
      the formula first, then every value put in, one step per line (`exercise-author`).
      Among a notion's questions, one **changes the setting** (another context, the question
      asked the other way round), not only the values, so that the learner recognises the
      method rather than the example. For a notion about an idea rather than a calculation, an
      **answer + reason** question (`exercise-author`) shows whether it is understood.
3. **Closing**, as `closing` asks: a **checkpoint** (`:::::checkpoint`), three to five questions
   on the whole session, passing it means the goal is reached; and/or a **practice**
   (`:::::practice`, last), exercises closer to the exam, often taken from the tutorial sheets
   (one written as at the exam, on paper or in the learner's editor, is a `free` exercise with
   `paper=true` and a `:::rubric`, see `exercise-author`; when the learner starts from files,
   a model, a program, the data of a lab, give them with `::project`, below)
   or past exams of the sources (say so in the statement). The closing **mixes** the notions
   of the session rather than taking them one after the other, and asks at least once **which
   method applies** (two close notions, such as two formulas or two algorithms, opposed in one
   question): choosing the method is part of what the exam checks.

How `learner.yaml` changes this shape (without the file, use the defaults):

| Field | Value | The session |
|---|---|---|
| `quick_check` | `true` | right after each explanation, **before** the example, a short `mcq` (one or two questions, 1 minute) on what was just explained |
| `order` | `try-first` | after the explanation (and the quick check), the exercise comes **before** the example; the example then shows the method, so the learner compares |
| `closing` | `quiz` *(default)* | end with a `:::::checkpoint` |
| | `exercise` | end with a `:::::practice` holding at least one `exercise`, the last part of the session |
| | `both` | a checkpoint, then a practice with at least one exercise |
| `explanations` | `concise` / `detailed` | a few sentences per idea / every step spelled out, with an intuition before the formal statement |
| `goal` | `top`, `understand` | more practice, closer to exam level or deeper; `pass`: the essentials, exam-style |
| `background` | text | what to recall or explain from scratch, and what can be taken as known |
| `videos` | `none` | no video; `many`: one per notion where a good one exists |

Size the content to the planned `duration`, timed at a normal pace: about 15 minutes per notion,
5 for the warmup and 10 for the closing. It is an estimate, not a limit: **never cut a notion or
the closing to fit a time**; if the content clearly exceeds the duration, tell the learner the
session should be split, and propose how.

**Every exercise, example and walkthrough says its time: `minutes=N`.** Each step shows the
learner how long it takes, so that they can plan it. Without `minutes`, Boussole estimates from
the words and the answer, and misses the work a question hides (FORMAT.md §5.7). Count at a
normal pace, for this learner, after doing the work yourself:

| What the block asks | Minutes |
|---|---|
| Reading | 1 per 200 words, more for formulas and tables |
| A worked example read and followed | its reading, plus 1 per calculation to check |
| A walkthrough | about 1 per stage, 2 for a stage with a table or a calculation to follow |
| A choice among a few options (`mcq`) | 1 to 2 |
| A short value or a few gaps to type | 2 to 4 |
| A hand simulation (an algorithm run on data, a table filled step by step) | 1 to 2 per step of the algorithm |
| A proof, a model or a program to write on paper or in an editor | 5 to 15, more for a whole problem |

```markdown
:::example[Le tableau final]{minutes=4}
::::walkthrough[Passer de la phase 1 à la phase 2]{minutes=6}
::::exercise{#s111-a2 type=fill minutes=12}
```

Then check that the times of the session add up to about its `duration`.

## Writing rules

- **Language**: the `lang` of `subject.yaml`, everywhere in the content. Directive names stay in
  English (`:::example`, not `:::exemple`).
- **Faithful to the sources**: same notations, same vocabulary, same conventions as the
  teacher. If the documents and your knowledge disagree, follow the documents and add a
  `:::note` explaining the difference.
- **Sentences a learner reads once**: whole sentences with a verb, one idea each, the context
  before the details. Never notes in shorthand: a sentence the learner must decode costs the
  attention the notion needs. The vocabulary of the course stays as the teacher writes it.
- **Whole words, not abbreviations**: write « programmation dynamique », not « PD »; « si et
  seulement si », not « ssi ». An acronym stays only when it is the usual name of the thing
  (`TCP`, `UML`, `CPLEX`, the classes `NP` or `PTAS`) or the name of an algorithm as the course
  gives it (`LPT`, `FFD`); notation in maths stays too ($OPT$). Never « (PD) » after the words:
  the learner does not need the short form. Statements of exercises follow `exercise-author`.
- **Nothing that only decorates**: an anecdote, an image or a video that does not serve the
  goal takes attention away from it. Leave it out.
- **Go from one form to another**: when the course shows the same thing in several forms (a
  formula, a graph, a table, code), ask at least one question that goes from one to the other.
- **No hidden prerequisites**: anything the documents take for granted gets a `:::recall` or a
  short explanation.
- **Source every claim.** Boussole is worth only as much as what it says can be checked:
  - **every notion points to the page it relies on**, `:pdf[…]{src=… page=…}` in the sentence
    (for a Word or PowerPoint document, the page of the PDF Boussole shows: make it with
    `soffice --headless --convert-to pdf --outdir <scratch folder> <file>` and read that)
    (or a `::pdf` block), at least once, and again wherever a definition, a theorem, a figure
    or a method is taken from the documents (`boussole validate` warns, P014);
  - a web source the track recorded is a `:link[…]{url=…}`, or a `::link[…]{url=…}` block for
    a reference worth reading in full; the learner opens it beside the text;
  - **what does not come from the documents** (an intuition of your own, an analogy, a fact
    from general knowledge, a complement found elsewhere) goes in a `:::beyond` that says where
    it comes from: « de culture générale », or its `:link`. Never mix it into the text drawn from
    the documents: the learner must always know what the teacher said and what was added;
  - the `:::solution` of an exercise points to the page that gives its method.
- **Maths in a title is maths**: the label of any directive takes `$…$` like the text
  (`:::algorithm[Accepter $a^nb^nc^n$ avec deux bandes]`, `:::example[Sur $[0, 1]$]`); never
  `a^n` left bare, which the learner reads as written. Only the labels inside a graph or a plane
  stay Unicode.
- **Draw when a picture helps**: a network, a path, a flow, a tree or a state machine is a
  `:::graph` (`docs/FORMAT.md` §5.5): nodes and edges as lines of text, `!` on what matters,
  checked by `boussole validate`. States of a problem as points, a region of choices that fit, a
  constraint as a line, an optimum at a corner: a `:::plane` (`docs/FORMAT.md` §5.5), two axes
  with points, arrows, `rect`, `polygon` and `line y = a·x + b`, the axes named with `xlabel` and
  `ylabel`. A flowchart or a sequence is a `mermaid` block. Keep each to a
  few nodes; never invent a figure the sources do not support. Draw sparingly: a figure earns its
  place when it shows what the text cannot (a path, a frontier, a structure); one that repeats
  the table or the sentence just above is cut. Short node labels (one or two words) and short
  edge labels, or none: the picture is read at a glance.
- **What the track keeps coming back to is a `:::landmark`**: the program of the running example,
  a figure, a table or an algorithm that many questions use. Write it once, where the track first
  needs it, `:::landmark[Le programme de l'exemple du cours]{#pl-cours}`; every later session that
  works on it lists it in its front matter, `landmarks: [pl-cours]`, and Boussole keeps it in view
  beside the steps. Its questions then say « le programme de l'exemple du cours, à droite »
  instead of copying it again, but still give any data that changes. One or two per track; an
  example used in one notion only stays an `:::example` (the learner can pin it themself).
- **An algorithm is an `:::algorithm`**, never prose or a bare code block: one step per line,
  indented under the loop or test that holds it, `$…$` for the maths, `//` for a comment
  (`docs/FORMAT.md` §5.5). Its lines are numbered: the explanation and the questions point to
  « la ligne 3 ». Keep the teacher's names for the variables and the steps.
- **Code is a fenced block with its language** (` ```java `), so it is coloured; add
  `{numbers}` when the text refers to its lines, and `{3,5-6}` to mark the lines that matter. A
  track whose exam prints code in black and white has `code_colors: false` in `subject.yaml`
  (ask the learner when the exam has code); its algorithms stay in colour.
- **Code whose parts play roles gets `roles`**: a design pattern (the context, the abstract
  state, the concrete states), a client and its server, a model and its view. Each role takes a
  colour, and the learner sees the structure at a glance:
  ` ```java {numbers roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"} `. Name the
  roles with the words of the course, list every identifier that plays one (class, interface,
  field, method), and keep the same roles in the same order from one block of the pattern to the
  next, so a colour keeps its meaning. In the text, `:role[Etat]` names an identifier in its
  colour, in the same step as the code (an `example` or a question is a step of its own). The colours stay with `code_colors: false`: the exam prints code in black, so a
  question may also show the code without `roles` and ask which part plays which role.
- **Maths that has a shape is set out, not run into a sentence**: in the explanation, the
  examples, the statements, the hints and the solutions. A linear program, a system of
  equations, a matrix, a dictionary or a tableau, a computation of more than one step: each goes
  in a `$$…$$` block, one objective, constraint, equation or step per line, after a sentence
  that says what it is. Inline `$…$` is for a symbol or a short formula the sentence reads
  aloud ($x_1 \ge 0$, $v(P) = 4$). Points or values the learner compares go in a list or a
  table, not in a row of commas. When in doubt, go to the line: the learner should never have
  to pick a formula out of the words around it. A linear program, in the layout and notation of
  the teacher (`s.c.` or `s.t.`, `\max` or `\text{Max}`):

  ```
  On maximise le total produit :

  $$
  \begin{cases}
  \max & x_1 + x_2 \\
  \text{s.c.} & x_1 + x_2 \le 4 \\
  & x_1 \le 3 \\
  & x_2 \le 3 \\
  & x_1, x_2 \ge 0
  \end{cases}
  $$
  ```

  A computation in steps is an `aligned` block, one `=` per line (`&=` and `\\`).
- **Show every state, never a jump**: the learner gets lost between two states the text does not
  show (« on obtient le tableau suivant »). Whenever the explanation or the example takes a
  table, a system, a figure or a configuration from one state to another (a pivot, a phase that
  ends and the next that starts, a row or a column removed, a rewriting, a proof in steps, a
  packet through the layers), write it as a `::::walkthrough` with one `:::stage` **per move**
  (in an example, and in the `:::solution` of an exercise whose resolution takes several moves):
  the state before, then each move on its own stage, its title naming it (« On divise la ligne du
  pivot par le pivot », « On barre la colonne de $y$ »), never numbering it (Boussole numbers the
  stages: no « ② », « 2. » or « Pas 2 : »), down to the state after. Inside a stage:
  - the state it leads to, whole (the full table, not only the cells that changed); a `graph`
    or a `plane` is shown first in the stage, above the sentences, wherever you write it, and a
    graph keeps the places of the first graph of the walkthrough: put every node in that first
    graph; a table is shown last, below the sentences, wherever you write it, so write the
    sentences so that they lead to it (« En vert, les états gardés : »);
  - what changed, coloured with `:mark`: `as=pivot` for the pivot, `as=out` for what leaves or
    is struck out (each cell of a removed column or row), `as=in` for what enters or is new,
    `as=focus` for where to look (the column of the ratios, the cell read);
  - **every value the move reads, on the stage itself**: a stage is read alone, so never make
    the learner remember a table, a datum or a numbered step from an earlier stage. When a table
    is filled from data (the table $T$ from the costs $C$, a schedule from the durations), show
    the data on each stage too, beside the table or as a row of it, its cells read marked
    `as=focus`. Write each computation with its names, then its values, then its result:
    « $T[1][1] = C[1][1] + \min(T[0][1],\ T[1][0]) = 5 + \min(4,\ 2) = 7$ », never a bare sum
    « $1 + 3 = 4$ » whose terms come from elsewhere. Name a step of a method by its name
    (« la remontée »), never by a mark like « ⑤ » defined on another stage or screen;
  - why the move is allowed, in a sentence, when it is not obvious (« $y$ est hors base, donc
    nulle : retirer sa colonne ne change aucune égalité »);
  - a computation on whole rows set out as a column sum, in a table, one value per column, never
    a run of vectors in a sentence:

    ```
    |   |   | $T^1$ | $T^2$ | $t$ |
    |---|---|---|---|---|
    |   | ligne (4) | 1 | 1 | 3 |
    | − | 1 × ligne (2) | 1/2 | 1 | 1 |
    | = | nouvelle ligne (4) | **1/2** | **0** | **2** |
    ```

  Say how each operation relates to the rule of the course (« c'est la règle du rectangle
  appliquée à toute la ligne : la division par le pivot est déjà faite »), so the learner
  recognises the method of the teacher. The exercises keep their own format: their solutions
  are already one step per line.
- **Every value says what it is**: give an instance as a table whose columns name each quantity
  and its unit (« Objet | Poids $w$ (kg) | Valeur $v$ »), never as bare tuples such as « $(3, 4)$,
  $(4, 5)$ » where the learner must remember which number is which. Give each item a name (a
  word, or $o_1$, $J_3$) and use that name in the choices, the hints and the solutions; a table of
  a solution repeats the columns of the data it reads. A pair is fine only for what is a pair in
  the course itself, such as a cell $(i, j)$ or a state $[\ell_1, \ell_2]$, and then the first
  use says what each coordinate is.
- **Answers are never in the text**: the solution of an exercise is only in its `:::solution`.
  An `:::example` is the only place where a worked answer is visible.
- **Say who wrote it**: the front matter gets `written_by` with your **exact model ID** (the one
  you run as, such as `claude-opus-5-5`, never a guess or a family name), the `tool` you run in
  and today's `date`. When you revise a session someone else wrote, keep their line and add
  yours with `role: revised`. The learner sees it.
- Front matter: `objectives` (the goal, possibly split in two or three), `terms` (every lexicon
  ID used in the session), `prerequisites` (full session IDs: the list the syllabus gives the
  session, copied as is, `F045` otherwise), `sources` (files and pages).
- `prerequisites` lists only the sessions this one **really needs** (a notion it uses without
  explaining it again), never simply the previous one: in guided mode the learner cannot begin
  the session until they are finished, so a needless prerequisite blocks them for nothing; one
  in another chapter makes the whole chapter wait for that chapter.
- Exercise IDs: `<session>-w1` (warmup), `<session>-a1` (À toi), `<session>-c1` (checkpoint),
  `<session>-p1` (practice).

For the exercises themselves, follow the `exercise-author` skill. For terms missing from the
lexicon, the `lexique-build` skill. Videos are optional: the `video-find` skill.

## Finish

1. Run `boussole validate .` and fix every error and warning of your session (`cursus-fix`).
2. Tell the learner what the session covers, its exercise count, and anything in the sources
   you were unsure how to explain. When several sessions are to be written, ask whether to go
   on with the next one (interactive tool if you have one: *Next session*, *Stop here*).
