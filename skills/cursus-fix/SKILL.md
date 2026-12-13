---
name: cursus-fix
description: Run the Boussole validator on a subject and fix what it reports until there is no error. Use after any change to a course file, and before telling the learner something is done.
---

# Fix what the validator reports

From the subject folder, run:

```
boussole validate .
```

Each line reads `path:line: error|warning CODE message`. The command ends with status `0` when
there is no error. **Repeat until it does.** Then fix the warnings of the files you wrote: they
are about the teaching contract and matter to the learner.

`.boussole/FORMAT.md` §6 lists every code. The usual fixes:

| Code | Usual cause | Fix |
|---|---|---|
| F001 | missing or invalid field in a YAML file or front matter | add it, as in FORMAT.md §2–5; a text holding `: ` goes in quotes; `exam` is `key`, `useful` or `none` |
| F003 | the same ID twice | rename the **newer** one; never an ID that already had progress |
| F004 | capital letter, `_` or accent in an ID | lowercase letters, digits, `-` |
| F010 | the file's `id` differs from the syllabus | make the file's `id` match the syllabus |
| F011 | a planned session has no file yet | write it, or say it is still to do |
| F013 | `## Title` without `{#id}` | add an ID to the heading |
| F020 | directive misspelled (often translated: `:::exemple`) or in the wrong place | English names; see where each directive may appear, FORMAT.md §5.5 |
| F021 | exercise without `solution`, or with a wrong `answer` | exactly one `solution`; one `answer` matching the type (none for `free`) |
| F022 | MCQ with no `[x]`, or several without `multiple=true` | tick the right choice(s) |
| F023 | gaps `[[n]]` and answer lines differ | one answer line per gap |
| F024, F025 | answer not a number, or invalid `re:` | write `2.5` or `3/4`; fix the regex |
| F026 | container not closed | close it with as many colons as it opened with |
| F027 | unknown, missing or invalid attribute | see the directive's attributes in FORMAT.md §5.5–5.7; `minutes` is a whole number of minutes from 1 to 240 |
| F030 | reference to an ID that does not exist | add the term to the lexicon, or fix the ID |
| F031 | source file or page not found | use the exact file name in the sources folder and a real page |
| F039 | a document from the web without its licence | read the licence on its page and write it in `licence`; when the page gives none, write `all rights reserved` and make sure the file is a source note, not a copy |
| F040 | this version of the track differs from another language: an ID or what a question asks | keep every ID of the other version (sessions, `{#notion}`, exercises) and the same choices, gaps, items; translate only the text |
| F041 | a session written in another language is not translated yet | translate it with `track-translate`, keeping every ID |
| F043 | a question with `hook=true` outside the warmup | move it into the warmup, or remove `hook=true` |
| F044 | chapters that wait for one another, through the prerequisites of their sessions | keep the chapters in one order: move the session that needs a later chapter after it, or remove a prerequisite that is not really needed |
| F045 | the `prerequisites` of a session differ from those the syllabus plans | copy the list of the syllabus into the front matter; if the session really needs other ones, change both, and say so in your report |
| F042 | a `::ref` asks a question of this session or of a later one | point to a question of an earlier session (`boussole index . --before <session>`), or write a new question |
| F038 | a video file browsers may not play | ask the learner to convert it to MP4 or WebM (`ffmpeg -i in.mkv out.mp4`), then point `src` to the new file |
| F037 | a `graph` line Boussole cannot read, a node twice, a loop, or places given for some nodes only | one node (`a "Label" @ 0,1`) or edge (`a -> b : 3`) per line; `@` on every node or none; FORMAT.md §5.5 |
| F055 | a `plane` line Boussole cannot read, a point twice, an arrow or a polygon on a point not placed, a rectangle without two corners, a line that is not straight | one item per line: `A "Label" @ 3,4`, `A -> B : label`, `rect 0,0 7,9`, `polygon 0,0 3,0 A`, `line y = 1.4x + 2` or `line x = 3`; place every point it uses; FORMAT.md §5.5 |
| F033 to F036 | a document is new, changed, gone, or the same as another | follow `sources-update`: take it into the course, then record it in `cursus/sources.yaml` |
| F047 | a `rubric` in an MCQ or in an exercise Boussole checks | remove the `rubric`, or make the exercise `type=free` if it is really marked by hand |
| F048 | a `rubric` empty, twice, or with a line that is not `- [weight] text`, or a weight of 0 or not a number | write one criterion per item, `- [2] what the corrector checks`; merge two rubrics into one |
| F050 | a `landmark` without a title or with nothing inside | `:::landmark[what it is]{#id}`, with the program, figure or table inside; FORMAT.md §5.5 |
| F051 | a `walkthrough` without a title, with fewer than two stages or text outside them; a `stage` without a title, empty or outside a walkthrough | `::::walkthrough[what it walks through]` holding one `:::stage[the move]` per state, everything inside a stage; FORMAT.md §5.5 |
| F052 | a `project` without a label, or its folder of `cursus/projects/` missing or empty | `::project[what the learner does with it]{folder=<name>}`, and the starting files in `cursus/projects/<name>/`; FORMAT.md §5.5 |
| F053 | the `roles` of a code block cannot be read | write ` ```java {roles="Contexte=Porte; État=Etat, Ouverte"} `: the value between double quotes, roles separated by `;`, each `Role name=Identifier, Other`, an identifier in one role only, 6 roles at most; FORMAT.md §5.2 |
| F054 | an identifier of `roles` not in the code of its block, or a `:role[…]` no code block before it lists | write the identifier exactly as the code spells it, or take it out of `roles`; put a `:role` after the code block that lists it, or write the word plainly |
| F049 | an `algorithm` empty, or holding another block (a note, an exercise) | write one step per line, indented under its loop or test; move the other block after the algorithm; FORMAT.md §5.5 |
| F046 | a document arrived or changed after the learner locked the track | nothing: leave it out, and tell the learner. Never remove `locked` yourself; only they unlock the track |
| P001–P005 | teaching contract | add the exercise, keep one example, move warmup/practice, add hints (MCQs too: one or two, never the answer), list terms |
| P006, P007 | the session does not follow `learner.yaml` | close it as `closing` asks; add the quick MCQ before the example |
| P011 | a `graph` of more than 12 nodes | split it into two graphs, or keep only what the explanation needs |
| P017 | a point or a corner of a `plane` beyond its axes | widen `x=` or `y=` until it fits, or move the point |
| P018 | an exercise without `minutes` looks long (10 minutes or more by its statement, its answer and its solution) | do it yourself, then write the time it takes at a normal pace, `minutes=N` (`exercise-author`: 1 to 2 minutes per step of a hand simulation, 5 to 15 for a proof on paper). Never shorten the exercise to silence it |
| P014 | a notion cites no source | point to the page it relies on (`:pdf[…]{src=… page=…}`), or the web source (`:link`); put what comes from elsewhere in a `:::beyond` that says where |
| P013 | `subject.yaml` without `level` or `domain` | write them as the `cursus-plan` playbook says, and show them to the learner |
| P012 | a session without `written_by` | add your line: `- model: <your exact model ID>`, `tool: <the tool you run in>`, `date: <today>`; never guess another author |
| P008 | the questions of a review or exam do not fill its time | add or remove questions (estimated times in `exam-build`), or set `minutes=` on a long one |
| P009 | a review or exam holds a notion or a worked example | move it to a lesson; a timed session only asks questions |
| P010 | a wrong MCQ choice has no feedback | add `  > why it is wrong` under it |
| P015 | the right MCQ choice stands out: the only one with a reason, or much longer | give every choice the same form: each wrong one with the reason a learner would wrongly give, at the same length; or cut the reason from the right one and put it in the `:::solution`. Keep the order of the choices and which one is ticked |
| P016 | a statement sends the learner to another session or question for its data (« l'atelier de s51 », « le tableau de s24-p1 ») | copy into the statement what the question needs: the program, the table it starts from, the values, set out as data (one item per line), and name where it comes from in words, not by its ID. If the whole track keeps coming back to it, make it a `:::landmark` listed in `landmarks` and say « à droite » instead of the ID. Keep the question and its answer as they are |

Never "fix" an error by deleting content the learner needs, and never edit the sources folder.
