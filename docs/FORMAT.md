# Boussole course format — version 1

This document is the contract between three readers:

- **people** who write or correct a course in a text editor;
- **agents** that turn a learner's documents (lecture notes, slides, past exams) into a course;
- **Boussole**, which parses, validates and renders it.

If this document and the code disagree, the code has a bug.

Principles:

1. **Plain text only.** A course is Markdown and YAML files that can live in git.
2. **One file = one session** of 45 to 90 minutes.
3. **Stable identifiers.** Progress is stored against IDs, never against file names or positions.
4. **Answers stay hidden.** Answers, hints and solutions are never sent to the browser before the
   learner asks for them or makes an attempt.
5. **The course speaks the language of its sources.** The interface is bilingual (en/fr); the
   content is in the language declared by the subject.

---

## 1. Layout of a subject

A *subject* is the format's name for one course of any kind: a school subject, but also a
software manual, a company guide or a programming language. The interface calls it a course.
A subject sits next to the learner's own documents. Its folder is declared in Boussole's
configuration (see `ARCHITECTURE.md`, *Configuration*).

```
<subject>/
├── subject.yaml              # what the subject is
├── learner.yaml              # how the learner learns best (optional, §7)
├── sources/                  # the learner's documents (PDF…), never modified by Boussole
└── cursus/
    ├── syllabus.yaml         # chapters and sessions, in order
    ├── lexique.yaml          # the terms of the subject
    ├── sources.yaml          # what the course did with each document (§8)
    ├── assets/               # images used by sessions
    ├── projects/             # files the learner works on in their own editor (§5.5, project)
    └── <chapter dir>/
        └── <session file>.md
```

`boussole init` also writes `.boussole/` (this document and the agent skills), `AGENTS.md` and
`CLAUDE.md`, for the agents that build the course. Files and folders that Boussole does not know
are ignored, so a subject can hold anything else.

---

## 2. `subject.yaml`

```yaml
format: 1
id: reseaux
name: Réseaux
lang: fr
description: M1 networking course, network and transport layers.
```

| Field | Required | Meaning |
|---|---|---|
| `format` | yes | Version of this format. Always `1` for now. |
| `id` | yes | Slug: lowercase letters, digits and `-`. Unique among the learner's subjects. |
| `name` | yes | Display name. |
| `lang` | yes | BCP 47 tag (`fr`, `en`, `de`…): the language of the sources, hence of the course. |
| `sources` | no | Folder of the learner's documents, relative to the subject. Default `sources`. |
| `description` | no | One or two sentences. |
| `authors` | no | Who makes and signs the track: people or organisations. Each a `name`, optionally `organisation: true` and a `url`. |
| `contributors` | no | Who helped: each a `name`, optionally a `role` (`exercises of chapter 3`, `review`) and a `url`. |
| `level` | no (`P013` without it) | What it takes to follow the track: `discovery` (nothing), `secondary` (secondary school), `bachelor`, `master` or `research`. The points of its questions are multiplied by 1, 1.5, 2, 3 or 4. |
| `domain` | no (`P013` without it) | Its field of knowledge, one of the list below. |
| `code_colors` | no | `false` shows the code of the track in black and white, as its exam prints it; line numbers, marked lines and the copy button stay. Default `true`. Algorithms (`algorithm`, §5.5) keep their colours. |

The fields follow the detailed fields of the UNESCO International Standard Classification of
Education (ISCED-F 2013), whose code each keeps; information technology is one field, as at
its narrow level; `critical-thinking` is a field of Boussole's own. Any other value is an error
(`F001`).

| `domain` | ISCED-F 2013 |
|---|---|
| `personal-development` | 0031 |
| `education` | 011 |
| `audiovisual-media` | 0211 |
| `design` | 0212 |
| `fine-arts` | 0213 |
| `crafts` | 0214 |
| `music-and-performing-arts` | 0215 |
| `religion-and-theology` | 0221 |
| `history-and-archaeology` | 0222 |
| `philosophy-and-ethics` | 0223 |
| `languages` | 0231 |
| `literature-and-linguistics` | 0232 |
| `economics` | 0311 |
| `political-science` | 0312 |
| `psychology` | 0313 |
| `sociology-and-cultural-studies` | 0314 |
| `journalism` | 0321 |
| `library-and-archives` | 0322 |
| `business-and-management` | 041 |
| `law` | 0421 |
| `biology` | 0511 |
| `biochemistry` | 0512 |
| `environmental-sciences` | 052 |
| `chemistry` | 0531 |
| `earth-sciences` | 0532 |
| `physics` | 0533 |
| `mathematics` | 0541 |
| `statistics` | 0542 |
| `information-technology` | 061 |
| `engineering` | 071 |
| `manufacturing` | 072 |
| `architecture-and-construction` | 073 |
| `agriculture` | 081 |
| `forestry-and-fisheries` | 082 |
| `veterinary` | 0841 |
| `medicine` | 0912 |
| `dentistry` | 0911 |
| `nursing-and-care` | 0913 |
| `pharmacy` | 0916 |
| `health-technology-and-therapy` | 0914 |
| `social-work` | 092 |
| `hospitality-and-tourism` | 1013 |
| `sports` | 1014 |
| `personal-services` | 101 |
| `security-and-defence` | 103 |
| `transport` | 104 |
| `critical-thinking` | — (Boussole's own: epistemology, logic, zetetics, the scientific method, cognitive biases; Grand Sage asks for it) |

---

## 3. `cursus/syllabus.yaml`

The syllabus is the plan of the course. An agent writes it first with `status: proposed`; the
learner reads it, edits it if needed, and sets `status: approved`. Sessions are written only
after that.

```yaml
status: approved              # proposed | approved
locked: 2026-12-10            # set by the learner once every document is in
chapters:
  - id: couche-reseau
    title: La couche réseau
    dir: 01-couche-reseau
    sources: [Reseaux_Cours_Intro_2026.pdf, Reseaux_TD.pdf]
    exam: key                   # key | useful (default) | none
    sessions:
      - id: s11
        title: Rôle de la couche réseau
        duration: 60
        goal: Dire ce que la couche 3 apporte par rapport à la couche 2.
        file: 11-role-couche-reseau.md
      - id: r19
        title: Révision — la couche réseau
        kind: review
        exam: useful
        duration: 20
        goal: Retrouver l'essentiel de la couche réseau sans notes, en temps limité.
        file: 19-revision.md
      - id: s12
        title: RIB, FIB et plus long préfixe
        duration: 60
        goal: Lire une table de routage et choisir la bonne route.
        file: 12-rib-fib-lpm.md
```

| Field | Required | Meaning |
|---|---|---|
| `status` | yes | `proposed` or `approved`. |
| `locked` | no | The day the learner locked the track: every document is in. Documents that arrive after are left out (`F046`), and the final mock exam can be written. Only the learner sets or removes it (`boussole lock .`, `--off` to unlock). |
| `chapters[].id` | yes | Slug, unique in the subject. |
| `chapters[].title` | yes | Display title. |
| `chapters[].dir` | yes | Folder under `cursus/`. |
| `chapters[].sources` | no | Files of `sources/` this chapter is built from. |
| `chapters[].exam` | no | What the chapter weighs for the exam: `key` (the exam needs it), `useful` (the default) or `none` (not examined). Its sessions take it, unless they say otherwise. |
| `sessions[].id` | yes | Slug, unique in the chapter. |
| `sessions[].title` | yes | Display title. The session file has no `#` title of its own. |
| `sessions[].kind` | no | `lesson` (default), `review` or `exam`. Reviews and exams are **timed** (§5.3). |
| `sessions[].duration` | yes | For a lesson, estimated minutes of work at a normal pace, 15 to 120: an estimate of the content, not a time limit, since a lesson ends with its closing. For a review (5 to 120) or an exam (5 to 240), the time allowed. |
| `sessions[].goal` | yes | One sentence: what the learner can do at the end. |
| `sessions[].file` | yes | File in the chapter folder. It may not exist yet while the course is being written. |
| `sessions[].exam` | no | What the session weighs for the exam, as `chapters[].exam`; it wins over its chapter's. |
| `sessions[].prerequisites` | no | Full session IDs it needs first, as the plan decided them. Before the file is written, they order the chapters (`F044`) and tell the agent that writes the session; once it is written, its front matter lists the same ones (`F045` otherwise). |

The **final mock exam** is the last session of the plan when it is an `exam`. It covers the whole
track, so it is written only once the track is `locked`; until then it waits, unwritten. Unlocking
is allowed, but a document taken in after it means building it again.

**What the exam asks** (`exam`) tells Boussole what to keep when time runs short before an
exam: the `key` sessions first, with every session they need through their
`prerequisites`, then the `useful` ones; `none` is left for after the exam. The agent that plans
the track fills it in from the past exams and what the teacher said. The learner may change it in
Boussole, which keeps the change with the progress and never writes it in the file. Any other
value is `F001`.

The full ID of a session is `<subject>.<chapter>.<session>`, for example
`reseaux.couche-reseau.s11`. The order in the file is the order of the course.

---

## 4. `cursus/lexique.yaml`

Optional: a subject may have no lexicon yet.

```yaml
- id: mac
  term: Adresse MAC
  aliases: [MAC, adresse physique]
  definition: >
    L'adresse « physique » d'une interface réseau (48 bits), **plate** et valable seulement
    sur le lien local.
  see: [arp]
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Slug, unique in the subject. |
| `term` | yes | The term as displayed. |
| `aliases` | no | Other spellings, used for search. |
| `definition` | yes | Markdown, two or three sentences, for a learner who has never seen the term. |
| `see` | no | IDs of related terms. |

---

## 5. Session files

### 5.1 Front matter

```markdown
---
id: s11
objectives:
  - Dire ce que la couche 3 apporte par rapport à la couche 2.
  - Distinguer datagramme et circuit virtuel.
prerequisites: [reseaux.couche-liaison.s05]
terms: [paquet, trame, mac, routeur]
sources:
  - Reseaux_Cours_Intro_2026.pdf#page=14
---
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Must match the session's `id` in the syllabus. |
| `objectives` | yes | One to five sentences starting with a verb. |
| `prerequisites` | no | The same list as the session's `prerequisites` in the syllabus, when the plan gives them (`F045` otherwise). Full session IDs the learner should have finished before: only those really needed, not simply the previous session. In guided mode the session waits until they are finished; in free mode Boussole advises them. A prerequisite in another chapter of the track makes that session wait, never the whole chapter: a chapter opens as soon as one of its first sessions (those with no prerequisite in their own chapter) has its prerequisites finished, so a review or a branch left aside does not close what follows. The map of the track draws each chapter after the chapters its sessions need (`F044` if two chapters wait for each other). *Resume* goes to the first session whose prerequisites are finished and whose chapter is open. |
| `terms` | no | Lexicon IDs used in the session, shown as its vocabulary list. |
| `landmarks` | no | IDs of `landmark` blocks written in other sessions of the track, kept in view beside the steps of this one (`F030` for an ID no `landmark` defines). A session keeps its own landmarks in view without listing them. |
| `sources` | no | Files of `sources/`, optionally with `#page=N`. |
| `written_by` | no (`P012` without it) | Who wrote the session, then who revised or translated it, one line each: a `model` (an AI, by its **exact ID**, such as `claude-opus-5-5`) with the `tool` that ran it, or a `name` (a person); a `date` (`2026-10-21`); a `role`, `wrote` (default), `revised` or `translated`. The learner sees it on the first step of the session. |

A value holding `: ` (colon and space) reads as a key and its value in YAML: put it in quotes,
`- "Lire un diagnostic : du fichier au message."` (`F001` otherwise).

### 5.2 Body

The body is [CommonMark](https://commonmark.org) with:

- GitHub tables and strikethrough;
- math: `$…$` inline, `$$…$$` on its own lines (rendered with KaTeX);
- diagrams: a fenced code block with the language `mermaid` (flowcharts, sequences); for a
  graph of nodes and edges, the `graph` directive (§5.5), which Boussole draws and checks; for
  points, shapes and lines on two axes, the `plane` directive (§5.5);
- code: a fenced code block with its language (` ```java `), coloured for `java`, `python`, `c`,
  `cpp`, `javascript`, `typescript`, `sql`, `bash`, `ocaml`, `xml`, `json` and `yaml`, plain for any
  other; ` ```java {numbers} ` numbers its lines, ` ```java {3,5-6} ` numbers them and marks lines
  3, 5 and 6, so that the text may point to them. Each block has a button that copies its code.
  Pseudo-code goes in an `algorithm` (§5.5), not in a code block;
- **roles in code**: `roles` gives a colour to each part of a program that plays a role, as in a
  design pattern. ` ```java {roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"} `:
  roles separated by `;`, each a name (free text, spaces and accents allowed), `=`, then its
  identifiers separated by commas. Each role takes a colour, in order, out of 6; every whole word
  of the code it lists takes that colour (class, interface, variable or method name), except in
  strings and comments, even when the track has `code_colors: false`. A legend above the code
  names each role in its colour. The value goes between double quotes, and combines with the
  other options: ` ```java {numbers roles="…"} `. In the text, `:role[Etat]` writes `Etat` in the
  colour of its role, taken from the nearest code block before it in the step (§5.5). `F053`
  when `roles` cannot be read, `F054` for an identifier found nowhere;
- **directives**, following the
  [generic directives proposal](https://talk.commonmark.org/t/generic-directives-plugins-syntax/444)
  (the syntax of `remark-directive`).

The body must not contain a level-1 heading (`#`): the title comes from the syllabus.

### 5.3 Structure of a session

A session is read top to bottom in this order:

1. `:::warmup` — optional, first. Five minutes on earlier sessions of the **same subject**: the
   previous one, and one or two questions from further back, before they are forgotten; and
   possibly one hook question, a guess on what the session is about to teach.
2. **Notions** — each level-2 heading is a notion and carries an ID:
   `## Ce que la couche 3 apporte {#couche3}`. A notion runs until the next level-2 heading or
   section. Notion IDs are unique in their session.
   Inside it: the explanation, **one** `:::example`, then at least one `:::exercise` or `:::mcq`
   (the learner's « À toi »).
3. `:::checkpoint` — optional. A short quiz on the whole session; passing it validates the
   session.
4. `:::practice` — optional, last. Longer final exercises.

Text before the first notion is an introduction. Level-3 headings and below are free inside
a notion.

**Timed sessions** (`kind: review` or `exam`) only ask questions, against the clock: an optional
introduction, then exercises, MCQs and `::ref`s, with no notion and no `example`. Their questions'
estimated times (§5.7) add up to the time allowed. In an exam, hints are not shown and the corrections
come when the time is up or the learner ends the exam; in a review, hints are available before
each answer and the correction right after it.

### 5.4 Directive syntax

| Kind | Syntax | Example |
|---|---|---|
| Container | `:::name[label]{attributes}` … `:::` | `:::example[Ce que vaut la hiérarchie]` |
| Leaf (one line) | `::name[label]{attributes}` | `::video[Neural networks]{youtube=aircAruvnKk start=2:10}` |
| Inline (in a sentence) | `:name[text]{attributes}` | `les :term[adresses MAC]{id=mac} sont plates` |

- Container and leaf directives sit on their own line, starting at its first column. Inside
  fenced code, nothing is a directive.
- A label is a line of text like a title: it may hold `$…$` maths, emphasis and `code`, in every
  directive (`:::algorithm[Accepter $a^nb^nc^n$ avec deux bandes]`). A `]` inside the maths does
  not end it: `:::example[Sur $[0, 1]$]`. Only the nodes and edges of a `graph` stay plain text.
- Attributes: `{key=value key2="value with spaces" #id}`; `#x` is short for `id=x`; a bare
  `key` means `key=true`. Each attribute is given once.
- A container inside another one uses **more colons on the outside**, one more per level, and
  closes with the same number: `:::hint` (3) inside `::::exercise` (4) inside `:::::warmup` (5).
  A closing line closes the innermost open container that has that many colons.
- Directive names are lowercase English words, whatever the course language.

### 5.5 Content directives

| Directive | Kind | Meaning |
|---|---|---|
| `example` | container | A worked example, solution included and visible. One per notion. `minutes=N`: the time it takes at a normal pace, when it differs from the estimate (§5.7). |
| `recall` | container | A reminder of a term or prerequisite, just before it is needed. |
| `landmark` | container | What the whole track keeps coming back to: the program of the running example, a figure, a table, an algorithm. `{#id}` required, unique in the track; the label is its title (`F050` without a title or content). Shown where it is written, then kept in view in a panel beside the steps of its session and of every session that lists it in `landmarks`. One or two per track: what the learner would otherwise scroll back to find. |
| `walkthrough` | container | An explanation shown **one stage at a time**, for anything that goes from one state to another: a pivot, a phase that ends and the next that starts, a proof in steps, a packet going through the layers. It holds only `stage` parts, at least two; the label is its title (`F051` otherwise). The learner moves from one stage to the next and back with *Before* and *After*, or jumps to any stage from the points beside it. `minutes=N` as for an `example`. |
| `stage` | container | One stage of a `walkthrough`: `:::stage[the move it shows]`, a title without a number (Boussole numbers the stages, and leaves out « ② », « 2. » or « Step 2 : » written first), then the state it leads to (a table, a system, a figure) and the sentences on the move. Its `graph` and `plane` blocks are shown first, above the rest, in their order, and its tables last, below its sentences, in theirs; its graphs keep the places of the walkthrough's first graph when all their nodes are in it, so the figure never turns around from one stage to the next. Only inside a `walkthrough` (`F051`). |
| `note`, `tip`, `warning`, `beyond` | container | Callouts. `beyond` holds what does **not** come from the documents of the track, and says where it comes from: a web source (`:link`) or general knowledge. |
| `term` | inline | Hover definition from the lexicon. `{id=…}` is optional when the text equals a term or alias, ignoring case (`:term[Dépôt]` finds the term `dépôt`). |
| `video` | leaf | A video beside the text: `youtube=<11-character video id>` for YouTube, or `src=<file>` for a video file of the sources folder (a lecture recording), never both. `start`, `end` as seconds, `m:ss` or `h:mm:ss`. The label is the caption. A file plays in the browser when it is MP4 (H.264), WebM or Ogg (`F038` otherwise). |
| `pdf` | leaf or inline | Opens a file of `sources/` beside the text. `src=<file>` required; `page=N` optional. A Word or PowerPoint document (`doc`, `docx`, `odt`, `ppt`, `pptx`, `odp`) shows as the PDF LibreOffice makes of it: `page` counts the pages of that PDF. |
| `mark` | inline | Colours a piece of text, most often a cell of a table: `:mark[1/2]{as=pivot}`. `as` says what it marks: `pivot` (the pivot, framed), `out` (what leaves or is struck out, in red, crossed), `in` (what enters or is new, in green), `focus` (where to look, in blue). A cell that holds only a mark takes its colour whole. Maths inside it is coloured too: `:mark[$T^y$]{as=out}`. |
| `role` | inline | Writes an identifier of a code block in the colour of its role (§5.2): `La :role[Porte] délègue à son :role[Etat].` The label is the identifier as the `roles` of the block lists it; the colour comes from the nearest code block before it in the same step that lists it: an `example` and each question are steps of their own, so a `:role` there needs the code in the same block (`F054` when no code block before it in the session lists it; otherwise it shows uncoloured). No attribute. |
| `project` | leaf | Files the learner works on in their own editor: a model to finish, a program to fix, the data of a lab. `folder=<name>` required, a folder of `cursus/projects/` (lowercase letters, digits and dashes) holding the files they start from; the label says what they do with them (`F052` without a label, or when the folder is missing or empty). Boussole opens nothing: the step shows the command `boussole project <subject> <folder>`, which copies the folder into one of the learner's, once, and prints where it is. The copy is never replaced, so their work stays. Below. |
| `link` | leaf or inline | A web page the course cites (documentation, an article, a reference), opened beside the text: `url=<https://…>` required, a whole web address. Boussole shows the page in place when its site allows it, and otherwise opens it in a window of its own, beside Boussole. The label is the caption, or the words of the sentence. |
| `graph` | container | A small graph that Boussole draws and checks itself (below). The label is the caption; `layout=circle` (default), `row` or `layers`. |
| `plane` | container | Two axes with the same unit, and on them points, segments and arrows, rectangles and polygons, straight lines, which Boussole draws and checks itself (below). The label is the caption; `x=0..7` and `y=0..10` give what each axis shows (0 to 10 by default), `xlabel` and `ylabel` name them. |
| `algorithm` | container | Pseudo-code, one step per line, its indentation showing what a loop or a test holds (below). The label is its title. Boussole numbers the lines, so that a question may point to « la ligne 3 ». |

Images use plain Markdown (`![caption](../assets/route.png)`).

#### The `landmark` directive

Written once, where the track first needs it:

```markdown
:::landmark[Le programme de l'exemple du cours]{#pl-cours}
$$
\begin{cases}
\max & z = -x_1 + x_2 \\
\text{s.c.} & -2x_1 + x_2 \le 2 \\
& x_1 - 2x_2 \le 2 \\
& x_1 + x_2 \le 5 \\
& x \ge 0
\end{cases}
$$
:::
```

Then each later session that works on it lists it, `landmarks: [pl-cours]`, and its questions
need not repeat it. Mark only what the track keeps coming back to; anything else, the learner can
pin themself: every example, graph, algorithm, formula set apart and table has a button that keeps
it in view beside the steps of the track.

#### The `walkthrough` directive

When an explanation goes from one state to another, the learner must see each state, not only
the first and the last. A walkthrough shows them one at a time, each with the move that leads to
it, and lets the learner go back to compare:

```markdown
::::walkthrough[Passer de la phase 1 à la phase 2]
:::stage[Le tableau final de la phase 1]
La phase 1 s'arrête : tous les coûts réduits sont $\le 0$ et le coin vaut 0.

| Base | $T^1$ | $T^2$ | $T^y$ | $t$ |
|---|---|---|---|---|
| (2) | 1/2 | 1 | 1/2 | 1 |
| $(\bar c, -z)$ | 0 | 0 | −1 | 0 |
:::

:::stage[On barre la colonne de $y$ et la ligne des coûts]
$y$ est hors base, donc nulle : sa colonne ne sert plus. La ligne des coûts était celle de la
phase 1.

| Base | $T^1$ | $T^2$ | $T^y$ | $t$ |
|---|---|---|---|---|
| (2) | 1/2 | 1 | :mark[1/2]{as=out} | 1 |
| $(\bar c, -z)$ | :mark[0]{as=out} | :mark[0]{as=out} | :mark[−1]{as=out} | :mark[0]{as=out} |
:::

:::stage[On recalcule les coûts avec le vrai objectif]
| Base | $T^1$ | $T^2$ | $t$ |
|---|---|---|---|
| (2) | :mark[1/2]{as=pivot} | 1 | 1 |
| $(\bar c, -z)$ | :mark[1/2]{as=in} | :mark[0]{as=in} | :mark[−1]{as=in} |
:::
::::
```

One stage per state, its title naming the move (« On divise la ligne du pivot », « On barre la
colonne de $y$ »), never a jump of two moves at once. A walkthrough may sit in an `example`, and in
the `solution` of an exercise or an MCQ: the correction then unrolls the resolution one move at a
time (a proof line by line, an algorithm run to its end).

When the stages fill the **same table** (the same header, one table per stage, from the first stage
on), a lesson on one page keeps it beside the text and shows the state of the stage being read: keep
the header word for word from one stage to the next. A stage without a table leaves the state before
it in place.

#### The `project` directive

For work done away from Boussole, in the learner's own editor: an OPL model and its data, a
program to complete, a configuration to fix. The agent puts the starting files in a folder of
`cursus/projects/`:

```
cursus/projects/atelier/
├── atelier.mod
└── atelier.dat
```

and points to it where the session needs it:

```markdown
::project[L'atelier, à compléter puis à lancer]{folder=atelier}
```

The step shows the label and the command to type, with a button that copies it:
`boussole project oc atelier` (`--lang fr` is added when the track has several versions). The
command copies the folder into `projects/<subject>/<folder>/` of Boussole's data folder, then
prints that folder and its files; `--path` prints only the folder
(`cd "$(boussole project oc atelier --path)"`). Run again, it keeps the learner's copy and says
where it is. Boussole never launches an editor or a program: the learner opens the folder in
theirs. The correction stays in the session (a `solution`, an `example`), not in the folder.

#### The `graph` directive

A graph of a few nodes and edges, written as text, so that an agent writes it, Boussole checks it
and draws it the same way in light and dark themes, without any image file. Use it for a
network, a shortest path, a flow, a tree, a state machine; a flowchart or a sequence stays in
`mermaid`, a photo or a hand drawing in an image.

```
:::graph[R2 is down: packets go through R3]{layout=layers}
A "Host A" !
A -> R1 !
R1 -- R2 : down
R1 -> R3 : 2 !
R3 -> R4 : 3 !
:::
```

One line per node or edge, blank lines ignored:

| Line | Meaning |
|---|---|
| `a -> b` | an arrow from `a` to `b` |
| `a -- b` | an edge without direction |
| `… : label` | after an edge: its label, such as a weight, a cost or a capacity (`3/5`) |
| `a "Label"` | a node shown with a label instead of its ID |
| `a @ x,y` | a node at column `x`, row `y` of a grid (whole numbers, from the top left) |
| `… !` | at the end of any line: this node or edge stands out (a path, an answer) |

- A node ID is letters, digits, `_` or `'` (`s`, `v1`, `R2`, `x'`). A node used by an edge needs
  no line of its own; a node line may also stand alone (an isolated node).
- Without `@`, Boussole places the nodes: `circle` in the order they first appear, from the top
  (a node linked to all the others, in a graph of four nodes or more, goes in the middle of them);
  `row` from left to right; `layers` in columns by distance from the first node, following the
  arrows. With `@`, every node gives its place, and no two share one.
- Node and edge labels are plain text: no `$…$`; write `x₁`, `≤`, `∞` with Unicode. The caption
  of the graph may hold maths, like any label.
- No edge from a node to itself (a loop is not drawn). Above 12 nodes a graph no longer reads at
  a glance (`P011`): split it, or use an image.

#### The `plane` directive

Two axes and what lies on them, written as text: the states of a problem as points, a region of
choices that fit, a line of constraint. Boussole draws it the same way in light and dark themes,
with the same unit on both axes, so that a square looks square (unless one axis is so much longer
than the other that the drawing would be too thin to read).

```
:::plane[Les états du sac]{x=0..7 y=0..10 xlabel="capacité c" ylabel="valeur"}
A "(3, 4)" @ 3,4
B "(4, 5)" @ 4,5 !
A -> B : prendre
rect 0,0 7,9 "dans le sac"
line y = 1.4x
:::
```

One item per line, blank lines ignored:

| Line | Meaning |
|---|---|
| `A "Label" @ 3,4` | a point at x = 3, y = 4, shown with its label, or its ID without one |
| `A -> B` | an arrow from point `A` to point `B` |
| `A -- B` | a segment between two points |
| `… : label` | after an arrow or a segment: its label |
| `rect 0,0 7,9 "Label"` | a filled rectangle, given by two opposite corners |
| `polygon 0,0 3,0 A "Label"` | a filled polygon, given by its corners in order (three or more), places or points |
| `line y = 1.4x + 2 "Label"` | a straight line, `y = a·x + b`, `y = 3` or `x = 3`; without a label it shows its equation |
| `… !` | at the end of any line: it stands out, in the colour of the track |

- A point ID is letters, digits, `_` or `'` (`A`, `s1`, `x'`); arrows, segments and polygons use
  only points placed on a line of their own. Numbers may be negative or decimal, with a dot (`-0.5`).
- Shapes are drawn first, then lines, arrows and segments, then points, so a point is never
  hidden. A line is cut at the edges of the axes.
- Labels are plain text: no `$…$`; write `x₁`, `≤`, `wᵢ` with Unicode. The caption may hold maths.
- A point or a corner beyond the axes is cut from the drawing (`P017`): widen the axes.

An `algorithm` holds only lines of pseudo-code (`F049` when it is empty or holds another block):

```markdown
:::algorithm[List Scheduling]
Entrée : $m$ machines, les tâches $J_1, …, J_n$ dans l'ordre de la liste
pour $j$ de 1 à $n$ faire
    placer $J_j$ sur la machine la moins chargée   // la première en cas d'égalité
retourner l'ordonnancement
:::
```

- One step per line; blank lines are left out. The smallest indentation step is one level (a tab
  counts as four spaces).
- A line may hold `$…$` math, emphasis and `code`. A comment starts at `//` or `▷`.
- The words that give the structure are set in bold, in French and in English: *pour, pour
  chaque, pour tout, tant que, faire, si, alors, sinon, sinon si, fin, fin pour, fin si, fin tant
  que, répéter, jusqu'à, retourner, renvoyer, entrée, sortie, début*; *for, for each, for all,
  while, do, if, then, else, else if, end, end for, end if, end while, repeat, until, return,
  input, output, begin*. Only where they open the line (after its indentation), and *alors, faire,
  then, do* where they close it: « pour tout $i$ » in the middle of a step stays plain text.

Where each directive may appear:

| Directive | Allowed in |
|---|---|
| `warmup`, `checkpoint`, `practice` | the top level of a session only |
| `exercise`, `mcq` | a notion, an introduction, a section |
| `example`, `landmark` | a notion, an introduction, a section |
| `walkthrough` | a notion, an introduction, a section, an `example`, a `solution` |
| `stage` | `walkthrough` |
| `recall` | the same, and `stage`, `hint`, `solution` |
| `note`, `tip`, `warning`, `beyond` | the same as `recall`, and `example`, `recall` |
| `video`, `pdf`, `link`, `project`, `graph`, `plane`, `algorithm` | anywhere except `answer` (in a `landmark` and a `stage` too) |
| `ref` | a notion, an introduction, a section, the body of a review or exam |
| `answer` | `exercise` |
| `rubric` | an `exercise` with `type=free` |
| `hint`, `solution` | `exercise`, `mcq` |

### 5.6 Exercises

Every exercise has an `id` that is **unique in the subject and never reused**. An exercise or a
MCQ may also have `minutes=N`, the time it takes at a normal pace when it differs from the
estimate (§5.7). A `free` exercise may have `paper=true`: it is answered away from the
screen, on paper as at the exam or in the learner's own editor, so the interface shows no text
area, only its time and the button to the solution. `hook=true` marks a **hook**: a guess, in the warmup, on what the session is
about to teach; it earns no points and is not counted in *first try* (`F043` elsewhere than in a
warmup).

The convention for IDs is
`<session>-<letter><n>`: `s11-a1` (À toi), `s11-w1` (warmup), `s11-c1` (checkpoint),
`s11-p1` (practice), and `r19-q1` for a question written in a review or an exam (`q`, since
those have no parts). The validator checks the syntax of an ID (`F004`) and that it is unique
(`F003`), not this convention. Renaming an ID loses the progress recorded on it.

An exercise is a container. Its first part is the statement (Markdown); then come its parts:

| Part | Count | Meaning |
|---|---|---|
| `:::answer` | exactly one, except `free` | What is accepted. Syntax depends on the type, below. |
| `:::hint` | one or more (optional in an exam) | Hints, revealed one at a time in file order, before the learner answers. An exam never shows them: a question written in an exam may have hints, which show when a lesson or a review asks it again with `::ref`. |
| `:::solution` | exactly one | Why the right answer is right: shown beside the question as soon as the learner has answered, with the right answer in green and a wrong one in red. |
| `:::rubric` | at most one, only in a `free` exercise | What an exam corrector would check, one criterion per list item, its weight in brackets: `- [2] La classe abstraite déclare créeMotif()`. A weight is a number above 0 (`[0.5]` too). Sent with the solution only: the learner ticks the criteria their answer meets instead of grading it in three words (`F047`, `F048`). |

```markdown
::::exercise{#s11-a1 type=numeric}
Combien de bits fait une adresse MAC ?

:::answer
48
:::

:::hint
Une adresse MAC s'écrit avec 6 octets, comme `3c:52:82:1a:9f:04`.
:::

:::solution
48 bits (6 octets).
:::
::::
```

#### Exercise types

| `type` | `answer` content | Checking |
|---|---|---|
| `numeric` | One value per line. Decimal point, or a fraction `3/4`. | Attribute `tolerance` (absolute, default `0`). Attribute `unit` is displayed, not typed. The learner may use a comma, and may type the calculation instead of its result: `(7*13)/10` or `1,3 × 7` (`+ - * × · / ÷` and parentheses). |
| `text` | One accepted answer per line. A line starting with `re:` is a regular expression. | Trimmed, spaces collapsed, case ignored. `strict=true` keeps case. |
| `fill` | One line per gap, `N: …`, where the statement has `[[N]]`. A gap is **typed text** (`1: answer \| other accepted answer`, alternatives separated by a `\|` between spaces), a **number** (`2: number 62` or `2: number 3/4 ±0.01`), or a **choice** in a drop-down list (`3: choice *right \| wrong \| other`, the right option starred). A gap may sit in code too, inline or in a block, to complete a command or a line of a program (`` `ip [[1]] show` ``). Outside the statement of a `fill` exercise, `[[N]]` is shown as written. | Typed gaps like `text` and `numeric`; a choice gap by the option picked. The options of a choice gap are shown shuffled, so their order in the file does not matter. |
| `order` | A list (`1. item` or `- item`), in the right order, at least two items. | Items are shown shuffled. |
| `match` | One line per pair: `left => right`, at least two pairs. | Right-hand sides are shown shuffled. |
| `free` | No `answer` part; a `rubric` if it is marked like an exam. | The learner writes (or answers on paper with `paper=true`), reads the solution, then grades themself: *got it / partly / not yet*, or, with a `rubric`, ticks each criterion met. Right when all are, partly when some are; the stars are the share of the weight ticked. A free exercise earns no points. For what cannot be checked otherwise. |

Typing must stay easy in a browser: an expected text or number is **short and precise** (a
value, a keyword, an address), never a formula to write in LaTeX. A proof, an algorithm or an
equation is asked as a `fill` whose gaps are mostly **choices**: the learner completes the
reasoning by picking each missing step.

Maths (`$…$`) is drawn wherever an exercise shows text: statements, MCQ choices, `order` items,
both sides of a `match`, the options of a choice gap and their units. Write the notation of the
course between dollars there too (`$T_r^j \le 0$`, not `T_r^j ≤ 0`). A bar with spaces around it
separates the options of a gap, so a bar inside a formula has none (`$|x|$`) or is `\mid`.

#### Multiple choice

A `mcq` is an exercise whose choices are a task list, at the end of its statement. A blockquote indented under a choice is
the feedback shown when the learner picks it: **every wrong choice has one**, saying why it is
wrong. `multiple=true` means several choices are right and the interface says so. The choices
are shown shuffled, the same way each time: their order in the file does not matter.

```markdown
::::mcq{#s11-a2}
Dans quel modèle les routeurs gardent-ils un état **par communication** ?

- [ ] Datagramme
  > Non : en datagramme, chaque paquet porte l'adresse complète et les routeurs ne gardent rien.
- [x] Circuit virtuel
- [ ] Les deux

:::solution
Le circuit virtuel : chaque routeur traversé garde une entrée par circuit établi.
:::
::::
```

A `mcq` has `:::hint` parts like any exercise. It has no `:::answer`: the ticked boxes are the answer.

The learner answers once: the interface then shows the right answer in green, a wrong one in red
with its feedback, and the solution beside the question. Asking again is the job of a `::ref` in
a later session.

#### Reusing an exercise

`::ref{id=s10-a3}` shows an exercise defined elsewhere in the subject. This is how a warmup asks
again a question of an earlier session, and how a review asks again the questions of a
chapter.

### 5.7 Time at a normal pace

Each step shows the time it takes at a normal pace, so that the learner can plan it: beside the
ID of a question, beside the title of an example, above an explanation (*3 min read*), in whole
minutes, at least 1. Boussole estimates it from what the step holds. `minutes=N` on an
`exercise`, a `mcq`, an `example` or a `walkthrough` replaces the estimate: a whole number from 1
to 240 (`F027` otherwise).

**Write `minutes` on every exercise, example and walkthrough.** Only the author knows the work a
block asks. Rules of thumb:

- reading: 200 words a minute, more for formulas and tables;
- a hand simulation (an algorithm run on data, a table filled step by step): 1 to 2 minutes per
  step of the algorithm;
- a proof or a model to write on paper: 5 to 15 minutes;
- a choice among a few options: about 1 minute.

What is read, when no `minutes` is given:

| Content | Estimated minutes |
|---|---|
| Prose | 1 per 200 words |
| A formula in a sentence (`$…$`) | 0.05 more each |
| A line of a formula set apart (`$$…$$`) | 0.2 |
| A row of a table | 0.15 |
| A line of code | 0.05 |
| A line of an `algorithm` | 0.1 |
| An image, a `mermaid` diagram, a `graph`, a `plane` | 0.3 |
| A `walkthrough` | what its stages hold, and 0.25 per stage to compare it with the one before |
| An `example`, a `recall`, a `landmark`, a callout | what it holds |
| A `video`, a `pdf`, a `link`, a `project` | nothing: it opens beside the text, and the learner may leave it |

A `mcq` takes 1 minute, or 1.5 with `multiple=true`, its reading included. An `exercise` takes the
time to read its statement, the time of its answer, and half the time to read its `solution`: the
solution shows the work the question asks, which the learner does before reading it.

| Answer | Estimated minutes |
|---|---|
| `order`, `match` | 0.5 per item or pair, at least 2 |
| `numeric`, `text` | 2 |
| `fill` | 1 per typed gap or number, 0.5 per choice gap, at least 1 |
| `free` | 8, or 10 with `paper=true` |

The estimates of the questions also size timed sessions (§5.3, `P008`). An exercise estimated at 10
minutes or more without `minutes` is reported (`P018`): it is the estimate least sure.

---

## 6. Validation

`boussole validate <subject folder>` checks everything below and reports
`file:line: code message`. Errors block the import; warnings do not.

| Code | Level | Rule |
|---|---|---|
| `F001` | error | A YAML file or front matter is missing, unreadable, or lacks a required field or has an invalid one (`subject.yaml`, `syllabus.yaml`, `lexique.yaml`, `learner.yaml`, a session's front matter). |
| `F002` | error | `format` is not a version this Boussole knows. |
| `F003` | error | Duplicate ID (chapter, session, notion, exercise, term). |
| `F004` | error | ID with characters other than `a-z`, `0-9`, `-`. |
| `F010` | error | A session file's `id` does not match the syllabus. |
| `F011` | warning | A session listed in an approved syllabus has no file yet. |
| `F012` | error | A level-1 heading in a session body. |
| `F013` | error | A level-2 heading without an ID. |
| `F020` | error | Unknown directive, a directive of the wrong kind (`:::video`), or in a place it is not allowed (§5.5). |
| `F021` | error | Exercise or mcq without exactly one `solution`; exercise with the wrong number of `answer` parts for its type; an `answer` that is empty or whose lines do not follow its type. |
| `F022` | error | `mcq` with fewer than two choices, no ticked choice, several without `multiple=true`, or text after its choices. |
| `F023` | error | `fill` gaps in the statement and in the answer do not match. |
| `F024` | error | `numeric` answer that is not a number. |
| `F025` | error | `text` or `fill` answer with an invalid regular expression. |
| `F026` | error | A container never closed, or a closing line with no open container of as many colons. |
| `F027` | error | An attribute unknown to its directive or exercise type, a required one missing, or a value that cannot be used. |
| `F030` | error | `ref`, `term`, `prerequisites` or `see` pointing to an ID that does not exist. |
| `F031` | error | `pdf`, `video` with `src` or `sources` naming a file absent from `sources/`, or a page past the end. |
| `F033` | warning | A document of the sources folder that `cursus/sources.yaml` does not list, or lists as `pending`; or documents and no `cursus/sources.yaml` at all (§8). |
| `F034` | warning | A document whose SHA-256 differs from the one `cursus/sources.yaml` recorded: it changed since the course used it. |
| `F035` | warning | A document `cursus/sources.yaml` lists that is no longer in the sources folder. |
| `F036` | warning | The same document (same SHA-256) in several places of the sources folder, more than one not `ignored`. |
| `F037` | error | A `graph` line that is neither a node nor an edge, a node given twice, a loop, places given for some nodes only, or two nodes at the same place. |
| `F038` | warning | A `video` file that browsers may not play (not `.mp4`, `.m4v`, `.webm` or `.ogv`): convert it, for example with `ffmpeg`. |
| `F039` | warning | An entry of `cursus/sources.yaml` with a `url` but no `licence`. |
| `F040` | error | Two versions of a track (same `id`, other `lang`) differ: sessions, notion or question IDs, or what a question asks (§9); or two versions in the same language. |
| `F041` | warning | A session written in another version of the track, not yet in this one (§9). |
| `F042` | error | A `::ref` to a question of the same session or of a later one, in the order of the syllabus: a warmup or a review asks only about what was studied before. |
| `F043` | error | A question with `hook=true` outside the warmup. |
| `F044` | error | Chapters that wait for one another: the map draws a chapter after every chapter one of its sessions has a prerequisite in, so the chapters must follow one order. |
| `F045` | error | A written session whose `prerequisites` differ from those the syllabus plans for it: write the same list in both. |
| `F046` | warning | A document new or changed after the track was `locked`: it is left out. Only the learner takes it in, by unlocking the track (`boussole lock . --off`). |
| `F047` | error | A `rubric` in an MCQ or in an exercise Boussole checks itself: only a `free` exercise has one. |
| `F048` | error | A `rubric` empty, given twice, or with a line that is not a criterion `- [weight] text`, or a weight that is not a number above 0. |
| `F049` | error | An `algorithm` empty, or holding another block than lines of pseudo-code. |
| `F050` | error | A `landmark` without a title (`:::landmark[title]{#id}`) or with nothing inside. |
| `F051` | error | A `walkthrough` without a title, with fewer than two stages, or with text outside its stages; a `stage` without a title, empty, or outside a `walkthrough`. |
| `F052` | error | A `project` without a label, or whose folder of `cursus/projects/` is missing or holds no file. |
| `F053` | error | The `roles` of a code block cannot be read: its value not between double quotes, empty, a role without a name or without identifiers, a word that is not an identifier, an identifier in two roles, a role given twice, or more than 6 roles (§5.2). |
| `F054` | warning | An identifier that the `roles` of a code block lists and that its code does not hold as a whole word, or a `:role[…]` that no code block before it in the session lists. |
| `F055` | error | A `plane` line that is neither a point, a segment, a shape nor a line; a point given twice; an arrow, a segment or a polygon that uses a point not placed; a rectangle without two corners, a polygon with fewer than three; a line that is not `y = a·x + b` or `x = c`. An axis range written other than `x=0..10` is `F027`. |
| `F032` | warning | `video` that YouTube does not know (checked only with `--check-videos`). |
| `P001` | warning | A notion without exercise or `mcq`. |
| `P002` | warning | A notion with more than one `example`. |
| `P003` | warning | `warmup` not first, or `practice` not last. |
| `P004` | warning | Exercise or `mcq` without any `hint`. |
| `P005` | warning | `term` used in the body but not listed in the front matter's `terms`. |
| `P006` | warning | With a `learner.yaml`: a session without the checkpoint, or without the final practice holding an exercise, that `closing` asks for. |
| `P007` | warning | With `quick_check: true`: a notion without a `mcq` before its example. |
| `P008` | warning | A review or exam whose questions' estimated times add up to less than 80 % or more than 110 % of its duration. |
| `P009` | warning | A review or exam holding a notion or an `example`. |
| `P010` | warning | Wrong choice of a `mcq` without feedback. |
| `P011` | warning | A `graph` of more than 12 nodes. |
| `P012` | warning | A session without `written_by`: the learner cannot see who wrote it. |
| `P013` | warning | `subject.yaml` without `level` or `domain`. |
| `P014` | warning | In a track with documents, a notion that cites no source: no `:pdf` page and no `:link`. |
| `P015` | warning | A `mcq` whose right choice stands out: it is the only one to give a reason (« : … », « car », « parce que »…), or it is much longer than every wrong one (half as long again, and 15 characters more). |
| `P016` | warning | An `exercise` or a `mcq` whose statement sends the learner to another session (« l'atelier de s51 ») or to another question (« le tableau final de l'exercice s24-p1 ») for its data: the statement gives what the question needs and names its origin in words, since the learner does not know sessions by their IDs, or the track keeps it in view with a `landmark`. Only IDs with a digit are looked for, outside formulas and code. |
| `P017` | warning | A point or a corner of a shape of a `plane` beyond its axes: it is cut from the drawing. |
| `P018` | warning | An `exercise` without `minutes` estimated at 10 minutes or more (§5.7): a free answer, many gaps, a solution that unrolls a long work. Do it, then write the time it took at a normal pace, `minutes=N`. |

`P001`, `P002`, `P006` and `P007` apply to lessons only; `P004` does not apply to exams, which
show no hints.

`F` codes are about the format, `P` codes about the teaching contract.

---

## 7. `learner.yaml`

Optional. How the learner learns best: agents shape the sessions after it, and `P006`, `P007`
check that they do. The Aside reads its `background`, `explanations` and `notes` with every
question, so a wish written there (« a proof as a chain, one line per relation ») holds in its
answers too. Without it, the defaults below apply and those checks are skipped.

```yaml
background: >
  M1 computer science. Has done linear algebra, never studied duality.
goal: top
session_minutes: 60
explanations: concise
order: example-first
quick_check: true
closing: both
videos: some
notes: >
  Retains better with a quick quiz after each point.
```

| Field | Values | Default | Meaning |
|---|---|---|---|
| `background` | text | empty | What the learner has studied, and what feels shaky. |
| `goal` | `pass`, `good`, `top`, `understand` | `good` | How much practice, and how close to the exam. |
| `session_minutes` | 15 to 120 | `60` | Usual size of a session when planning, timed at a normal pace. |
| `explanations` | `concise`, `detailed` | `concise` | How much an explanation spells out. |
| `order` | `example-first`, `try-first` | `example-first` | Whether a notion's exercise comes after its example, or before. |
| `quick_check` | `true`, `false` | `false` | A short `mcq` right after each notion's explanation, before its example. |
| `closing` | `quiz`, `exercise`, `both` | `quiz` | What ends a session: a `checkpoint`, a final `practice` holding an exercise, or both. |
| `videos` | `none`, `some`, `many` | `some` | How many videos to add. |
| `notes` | text | empty | Anything else, in the learner's words. |

Any other field is an error (`F001`), to catch misspellings.

---

## 8. `cursus/sources.yaml`

Documents arrive during the year: the slides of the next lecture, a new tutorial sheet, a
corrected version, a past exam. `cursus/sources.yaml` records what the course did with each
document of the sources folder, so that Boussole can say what is new and what changed
(`F033`–`F035`), instead of relying on anyone's memory.

```yaml
- file: oc08-s06-Dualite.pdf
  sha256: 9c1e…            # of the document as the course used it
  status: used
  chapters: [dualite]
  note: Transparents du cours 6.
- file: "Annales/**"
  status: pending
  note: Pour l'examen blanc, quand les chapitres seront écrits.
- file: Planning_TD.pdf
  status: ignored
  note: Administratif.
- file: web/tutoriel-python.md     # notes of the agent on a web page
  url: https://docs.python.org/fr/3/tutorial/
  title: Le tutoriel Python
  licence: PSF License
  retrieved: 2026-10-21
  chapters: [bases]
```

| Field | Required | Meaning |
|---|---|---|
| `file` | yes | A document, relative to the sources folder, or a glob pattern (`Annales/**`, `TD*.pdf`) for several. |
| `sha256` | no | The SHA-256 of the document when the course used it. Without it, a change goes unnoticed. Not for a pattern. |
| `status` | no | `used` (default): taken into the course. `ignored`: deliberately left out. `pending`: seen, to be taken in later. |
| `chapters` | no | IDs of the chapters that draw on it. |
| `note` | no | What it is, or why it is ignored or pending. |
| `url` | no | The web page the document was taken from, or that it sums up: a whole address, `https://…`. |
| `title` | no | The title of that page or work. |
| `licence` | with `url` | The licence it is shared under, as its page says: `CC BY-SA 4.0`, `public domain`, `all rights reserved`… (`F039` without it). |
| `retrieved` | no | The day it was retrieved, `2026-10-21`. |

A track built without documents of the learner (the `cursus-discover` playbook) keeps its
sources in the sources folder as well: a document whose licence allows a copy is downloaded
there; any other page gets a **source note**, `web/<name>.md`, the agent's own summary of it
with its address and short quotes, never a copy. Each one has its entry here, with `url` and
`licence`, and the sessions cite them with `:pdf[…]{src=…}` or `:link[…]{url=…}`.

A document is any file of the sources folder, sub-folders included, with one of these extensions: `pdf`, `ppt`, `pptx`,
`odp`, `doc`, `docx`, `odt`, `md`, `txt`, `tex`, `zip`, `png`, `jpg`, `jpeg`, and the videos `mp4`, `m4v`,
`webm`, `ogv`, `mov`, `mkv`, `avi`; hidden files and
folders are not. When the sources folder is the subject folder itself (`sources: .`), the files of
the course (`cursus/`, `subject.yaml`, `learner.yaml`, `AGENTS.md`, `CLAUDE.md`) are not documents.
Once the track is locked (`locked` in the syllabus, §3), a new or changed document gives `F046`
instead of `F033` or `F034`: it is left out until the learner unlocks the track.
An entry naming the file exactly wins over a pattern. `boussole sources <subject folder>` lists
what is new, changed, pending or gone, with the entries to add and their SHA-256.

## 9. A track in several languages

A track can exist in several languages: one subject folder per language, each with its own
`lang`, and **the same `id`**. Boussole shows them as one track: the learner picks the language
on the track's page, or switches during a session, and finds the same place in the other
language. Progress is kept by ID, so it is the same in every language.

```
python/
├── en/   subject.yaml: id: python, lang: en
└── fr/   subject.yaml: id: python, lang: fr
```

**Only the text is translated.** Every ID stays the same in every version: sessions, notions
(`{#…}`), exercises and MCQs, so that progress and the place in a session carry over. Each
question asks the same thing: the same kind, the same number of choices with the same ones
right, the same gaps, the same number of items to order or pairs to match. The accepted answers
of a typed gap or a `text` exercise are in the language of their version.

`boussole validate` compares a version with the others it finds: the folders next to it, and
the subjects of `config.yaml` with the same `id`. A difference is an error (`F040`); a session
written in one version and not yet in another is a warning (`F041`), the time to translate it.

To add a language: copy a version's folder, translate its text, set `lang`, and open it with
`boussole open`. The `track-translate` playbook does it with an agent.

## 10. Versions

`format: 1` is this document. A change that makes existing courses invalid increments the
version; Boussole keeps reading older versions, or tells exactly what to change.

A complete subject following this format is in [`examples/reseaux`](../examples/reseaux).
