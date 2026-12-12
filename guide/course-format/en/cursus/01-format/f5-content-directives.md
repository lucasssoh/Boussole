---
id: f5
objectives:
  - Choose between example, reminder, callout and term to explain a notion.
  - Open a document, a video or a web page beside the text.
  - Draw a diagram with `graph` or `mermaid`, and write maths.
  - Place points, a region and lines on two axes with `plane`.
  - Show coloured code and an algorithm with numbered lines.
  - Colour the roles of a program, as in a design pattern, with `roles`.
  - Keep what the whole track comes back to in view with a landmark.
  - Show each state of a computation with a walkthrough, and colour what changes.
  - Give the learner files to open in their own editor, with `project`.
terms: [worked-example, directive, lexicon, notion]
prerequisites: [boussole-format.format.f4]
written_by:
  - model: claude-opus-5-5
    tool: Claude Code
    date: 2026-10-21
  - model: claude-opus-5-5
    tool: Claude Code
    date: 2026-11-10
    role: revised
  - model: claude-opus-5-5
    tool: Claude Code
    date: 2026-12-11
    role: revised
---

:::::warmup
::ref{id=f4-a2}
:::::

## Examples, reminders and callouts {#callouts}

**How do you make what matters stand out in an explanation?** With four
:term[directives]{id=directive}:

| Directive | Role | How many |
|---|---|---|
| `:::example[title]` | a :term[worked example]{id=worked-example}: a case solved step by step, solution visible | one per notion |
| `:::recall` | a reminder of a term or a prerequisite, just before it is needed | as many as needed |
| `:::note`, `:::tip`, `:::warning` | a remark, a tip, a mistake to avoid | as many as needed |
| `:::beyond` | what does not come from the documents, and where it comes from | as many as needed |
| `:term[text]{id=…}` | a word whose definition, taken from the :term[lexicon]{id=lexicon}, shows on hover | as many as needed |

For `:term`, `{id=…}` is optional when the text is exactly the term or one of its aliases. Each
term cited is also declared in `terms`, in the front matter (`P005` otherwise).

:::example[The notion "Creating a repository" of s1]
````markdown
## Creating a repository {#init}

:::recall
A :term[repository]{id=repository} is the folder where Git keeps the whole history of a project.
:::

In the folder of the project, `git init` creates a hidden folder, `.git`: that is the repository.

:::example[A repository for your website]
```
cd ~/website
git init
```
Git answers `Initialized empty Git repository in /home/lea/website/.git/`.
:::

:::warning
Do not run `git init` in your home folder: Git would track all your files.
:::
````

The reminder comes before the explanation, the example after it, the warning at the end. Then
comes the question of the notion.
:::

::::exercise{#f5-a1 type=match}
Match each directive with its role.

:::answer
`:::example` => a case solved step by step, solution visible
`:::recall` => a term or a prerequisite, just before it is needed
`:::warning` => a mistake to avoid
`:term` => a definition on hover
:::

:::hint
`recall` means "bring back to mind".
:::

:::hint
Only one of these directives is written inside a sentence.
:::

:::solution
`example` shows a solved case, `recall` reminds what you need to know, `warning` warns, and `term`
shows a definition of the lexicon on hover.
:::
::::

::::mcq{#f5-a2}
Your notion already has an `:::example`. You want to show a second case. What do you do?

- [x] You turn it into a question, right after the example
- [ ] You add a second `:::example`, right after the first
  > A notion has only one example (`P002`): the learner understands by trying the next case.
- [ ] You put it in a `:::recall`, before the example
  > A reminder brings back what is already known; it does not show a new case.

:::hint
What does the learner do right after the example of a notion?
:::

:::solution
**A question.** One example per notion; the next case, the learner solves it, and the solution
of the question shows the method.
:::
::::

::::mcq{#f5-a6}
Your track is built from your teacher's slides. You want to add an analogy of your own that the
slides do not give. Where does it go?

- [x] In a `:::beyond`, which says it does not come from the slides
- [ ] In the explanation, with the rest
  > The learner would take it for what the teacher said: what comes from elsewhere is set apart.
- [ ] Nowhere: a track may only repeat its documents
  > An analogy can help; it is simply shown for what it is.

:::hint
The learner must always know what the teacher said and what was added.
:::

:::solution
Every notion points to the page it relies on (`:pdf`); what comes from elsewhere, an analogy, a
fact of general knowledge, a web source, goes in a `:::beyond` that says where it comes from.
:::
::::

## Documents, videos and links {#media}

**How do you point to a page of the book, a video or a web page?** Three directives open them
beside the text. The label is the caption, or the words of the sentence.

| Directive | Form | Attributes |
|---|---|---|
| `pdf` | line or inline | `src=` a file of `sources/` (required), `page=N` |
| `video` | line | `youtube=` the 11-character video identifier **or** `src=` a video file of `sources/`; `start` and `end` in seconds, `m:ss` or `h:mm:ss` |
| `link` | line or inline | `url=` a whole address, `https://…` (required) |

A web page shows inside Boussole when its site allows it, and otherwise in a window of its own.

:::example[Three references in s1]
```markdown
The book shows it :pdf[on page 32]{src=progit.pdf page=32}.

::video[Git in 100 seconds]{youtube=hwP7WQkmECE start=0:15}

::link[The documentation of git init]{url=https://git-scm.com/docs/git-init}
```

- `:pdf` is inline: it fits in the sentence.
- `::video` is a line on its own; it starts at 15 seconds.
- `::link` is a line on its own: a reference worth reading in full.
:::

::::mcq{#f5-a3}
Which line is valid?

- [x] `::video[Git in 100 seconds]{youtube=hwP7WQkmECE start=0:15}`
- [ ] `:::video[Git in 100 seconds]{youtube=hwP7WQkmECE}`
  > `video` is a line on its own: two colons, not three.
- [ ] `::video[Git]{youtube=hwP7WQkmECE src=git.mp4}`
  > A video comes from YouTube or from a file, never both.
- [ ] `::link[The docs]{url=git-scm.com/docs}`
  > The address must be whole: `https://git-scm.com/docs`.

:::hint
Check the number of colons, then each attribute.
:::

:::solution
**`::video[…]{youtube=hwP7WQkmECE start=0:15}`**: a line, a YouTube identifier, a start at 15
seconds.
:::
::::

::::exercise{#f5-a4 type=fill}
Fill in.

A YouTube video is given with the attribute [[1]], a file of the `sources/` folder with [[2]]. To
start at 2 minutes 10, you write `start=` followed by [[3]].

:::answer
1: choice *youtube | url | src
2: choice *src | file | url
3: choice *2:10 | 210 | 2h10
:::

:::hint
Read the `video` row of the table again.
:::

:::hint
`start` accepts seconds, `m:ss` or `h:mm:ss`.
:::

:::solution
`youtube=…` or `src=…`, and `start=2:10` (or `start=130`, in seconds). `210` would mean 210
seconds, that is 3 minutes 30.
:::
::::

## Diagrams and maths {#diagrams}

**How do you draw a diagram without an image file?** Two ways:

- `:::graph`: nodes and arrows, one line each; Boussole draws it and checks it;
- a `mermaid` code block: a flowchart or a sequence.

| `graph` line | Meaning |
|---|---|
| `a -> b` | an arrow from `a` to `b` |
| `a -- b` | an edge without direction |
| `a -> b : 3` | an arrow with a label |
| `a "My node"` | node `a` shown with this text |
| `… !` | at the end of a line: this element stands out |

The placement is chosen with `{layout=circle}` (default), `row` or `layers`; in a circle, a node linked to all the others goes in the middle. Above 12 nodes, the
validator warns (`P011`).

Maths is written `$…$` in a sentence and `$$…$$` on lines of their own: Git can name $2^{160}$
different commits. Images use Markdown: `![caption](../assets/branches.png)`.

::::example[The history of s2, as a graph]
You write:

```markdown
:::graph[Three commits, from oldest to newest]{layout=row}
c1 "Add README"
c2 "Add index.html"
c3 "Fix the title" !
c1 -> c2
c2 -> c3
:::
```

Boussole draws:

:::graph[Three commits, from oldest to newest]{layout=row}
c1 "Add README"
c2 "Add index.html"
c3 "Fix the title" !
c1 -> c2
c2 -> c3
:::

The `!` makes the last commit stand out.
::::

::::mcq{#f5-a5}
Which `graph` line does the validator accept?

- [x] `a -> b : 3`
- [ ] `a -> a`
  > An arrow from a node to itself is not drawn: the validator refuses it.
- [ ] `a => b`
  > An arrow is written `->`, an edge without direction `--`.

:::hint
Read the table of `graph` lines again.
:::

:::solution
**`a -> b : 3`**: an arrow from `a` to `b`, with the label `3`.
:::
::::

## A plane with two axes {#planes}

**How do you show states, a region or a line on two axes?** With `:::plane`. Its two axes have
the same unit: a square stays square, a slope of 1 rises at 45 degrees. `x=0..5` and `y=0..5`
say what each axis shows (0 to 10 otherwise); `xlabel` and `ylabel` name them.

| `plane` line | Meaning |
|---|---|
| `A "(1, 2)" @ 1,2` | point `A` at $x = 1$, $y = 2$, shown with this text |
| `A -> B : take` | an arrow from `A` to `B`, with a label; `A -- B` draws a segment |
| `rect 0,0 4,3 "region"` | a filled rectangle, given by two opposite corners |
| `polygon 0,0 4,0 A` | a filled polygon, given by its corners in order: places or points |
| `line y = 1.4x + 2` | a straight line; also `line y = 3` or `line x = 3` |
| `… !` | at the end of a line: this element stands out |

Labels are plain text: write `x₁` or `≤` in Unicode. A point beyond the axes is cut from the
drawing, and the validator warns (`P017`).

::::example[The points where $x + y \le 4$]
You write:

```markdown
:::plane[The points where $x + y \le 4$]{x=0..5 y=0..5 xlabel="x" ylabel="y"}
polygon 0,0 4,0 0,4 "x + y ≤ 4"
line y = 4 - x !
A "A (1, 2)" @ 1,2
B "B (3, 3)" @ 3,3
:::
```

Boussole draws:

:::plane[The points where $x + y \le 4$]{x=0..5 y=0..5 xlabel="x" ylabel="y"}
polygon 0,0 4,0 0,4 "x + y ≤ 4"
line y = 4 - x !
A "A (1, 2)" @ 1,2
B "B (3, 3)" @ 3,3
:::

Point `A` is in the region, `B` beyond the line that bounds it.
::::

::::mcq{#f5-a12}
Which `plane` line does the validator accept?

- [x] `line y = 2x + 1`
- [ ] `A @ (1, 2)`
  > A place is written without brackets: `A @ 1,2`.
- [ ] `rect 0,0 "region"`
  > A rectangle takes two opposite corners: `rect 0,0 4,3`.
- [ ] `line y = x^2`
  > A `plane` line is straight: `y = a·x + b`, `y = 3` or `x = 3`.

:::hint
Read the table of `plane` lines again.
:::

:::solution
**`line y = 2x + 1`**: the line of slope 2 that crosses the $y$ axis at 1.
:::
::::

## Code and algorithms {#code}

**How do you show code or an algorithm?** Two blocks, two uses:

- **code**: a code block with its language (` ```java `, ` ```python `…). Boussole colours it
  and adds a button that copies the code into your editor. `{numbers}` numbers the lines;
  `{3,5-6}` numbers them and marks lines 3, 5 and 6;
- an **algorithm** in pseudo-code: `:::algorithm[title]`, one step per line, indented under the
  loop or test that holds it. Boussole numbers the lines, sets the structure words in bold
  (*for*, *if*, *while*, *return*…) and puts the comments written after `//` on the right. Maths
  is written `$…$`.

If the exam prints code in black and white, `code_colors: false` in `subject.yaml` takes the
colours out of the code. Algorithms keep theirs.

::::example[An algorithm of s1]
You write:

~~~markdown
:::algorithm[Publish a change]
for each changed file do
    if the file belongs in the commit then
        git add the file   // it goes into the index
git commit -m "message"
:::
~~~

Boussole shows:

:::algorithm[Publish a change]
for each changed file do
    if the file belongs in the commit then
        git add the file   // it goes into the index
git commit -m "message"
:::

A question can then refer to "line 3": the one with `git add`.
::::

::::mcq{#f5-a7}
A course describes insertion sort step by step, and a question must be able to point to one of
its lines. How do you write it in a session?

- [x] In an `:::algorithm`, one step per line, indented under its loop
- [ ] In a ` ```python ` code block
  > A code block is for the code of a real language. Pseudo-code goes in `algorithm`, which sets the structure words in bold.
- [ ] In a paragraph, the steps separated by commas
  > A paragraph has no numbered lines: the question could point to no step.

:::hint
Which of the three numbers its lines and reads the words "for", "if", "return"?
:::

:::solution
**An `:::algorithm`**: one step per line, the indentation shows what the loop holds, and the
lines are numbered.
:::
::::

## Roles in code {#roles}

**How do you show who does what in a program?** In a design pattern, each part plays a role:
the context, the state, the concrete states. `roles` gives each role a colour:

- after the language, `{roles="…"}`, the value between double quotes;
- the roles separated by `;`, each `Role name=Identifier, Other`;
- each role takes a colour, in order, and a legend above the code names it.

Every identifier listed takes the colour of its role: class, interface, variable or method.
Strings and comments stay as they are. In the text, `:role[State]` writes `State` in its colour.
The colours stay with `code_colors: false`: they are there to learn the structure.

::::example[The State pattern]
You write:

~~~markdown
```java {roles="Context=Door; State=State; Concrete state=Open, Closed"}
class Door {
    private State state = new Closed();
    void push() { state = state.next(); }
}
interface State { State next(); }
class Open implements State { public State next() { return new Closed(); } }
class Closed implements State { public State next() { return new Open(); } }
```
~~~

Boussole shows:

```java {roles="Context=Door; State=State; Concrete state=Open, Closed"}
class Door {
    private State state = new Closed();
    void push() { state = state.next(); }
}
interface State { State next(); }
class Open implements State { public State next() { return new Closed(); } }
class Closed implements State { public State next() { return new Open(); } }
```

The :role[Door] never tests what state it is in: it hands the work to its :role[State].
::::

::::mcq{#f5-a11}
A code block has `roles="Context=Door; State=State, Open"`. Which colour does `Open` take in
the code?

- [x] The colour of the role State, the second one
- [ ] The colour of the role Context, the first one
  > `Open` comes after the `;`: it belongs to the group of State.
- [ ] A colour of its own, the third one
  > A colour goes to a role, not to an identifier: `State` and `Open` share theirs.

:::hint
The `;` separates the roles; the comma separates the identifiers of one role.
:::

:::solution
**The colour of State**: `State, Open` is one group, so both take the second colour.
:::
::::

## Landmarks {#landmarks}

**What if the whole track keeps coming back to the same thing?** A running example, the program
of a course, a table of values: the learner should not have to scroll back to find it. Write it
once in a `:::landmark`, with an ID and a title:

~~~markdown
:::landmark[The commands of s1]{#commands-s1}
| Command | What it does |
|---|---|
| `git init` | creates the repository |
| `git add` | puts a change in the index |
| `git commit` | records the index |
:::
~~~

Boussole shows it where it is written, then keeps it in view in the *Landmarks* panel, beside the
steps. A later session that uses it lists it in its front matter, `landmarks: [commands-s1]`, and
its questions need not copy it again. One or two per track: only what the learner keeps coming
back to.

The learner can pin anything else themself: every example, graph, algorithm, formula set apart
and table has a button that keeps it in view in every session of the track.

:::landmark[The commands of s1]{#commands-s1}
| Command | What it does |
|---|---|
| `git init` | creates the repository |
| `git add` | puts a change in the index |
| `git commit` | records the index |
:::

::::mcq{#f5-a8}
In an operations research track, almost every question of chapter 2 works on the same linear
program. How do you spare the learner from scrolling back to it?

- [x] A `:::landmark` where it first appears, then `landmarks:` in the later sessions
- [ ] A `:::recall` holding the program, at the start of each later notion
  > A reminder is read once, then scrolls away with the text: the program is out of view during the questions.
- [ ] A second `:::example` holding the program, in each notion that uses it
  > A notion has one example (`P002`), and the program would still scroll away with the text.
- [ ] The program copied into the statement of each question that needs it
  > It works, but the learner reads the same program twenty times; a landmark stays in view once and for all.

:::hint
Which of these stays in view while the learner goes from one step to the next?
:::

:::solution
**A `:::landmark`**, written once where the program first appears. Each later session lists it
in `landmarks:`, and Boussole keeps it in view beside the steps: the questions no longer copy it.
:::
::::

## Step by step {#walkthroughs}

**What if the explanation goes from one state to another?** A table before and after a pivot, a
file that goes from the working directory to the index and then to the repository: if the text
shows only the first and the last state, the learner has to guess what happened in between. A
`::::walkthrough` shows each state in a `:::stage` of its own, whose title names the move that
leads to it. The learner sees the list of the moves, goes forward with *After* and back with
*Before* to compare.

The title of a stage names the move, with no number: Boussole numbers the stages itself.

A step by step also fits in the `:::solution` of an exercise: the correction unrolls the
resolution move by move (an algorithm run to its end, a proof line by line), and the learner
stops at the move they missed.

To show what changes, colour it with `:mark`, most often in a cell of a table:

| Mark | For | Colour |
|---|---|---|
| `:mark[2]{as=pivot}` | the pivot | :mark[framed]{as=pivot} |
| `:mark[T^y]{as=out}` | what leaves or is struck out | :mark[struck]{as=out} |
| `:mark[x_1]{as=in}` | what enters or is new | :mark[green]{as=in} |
| `:mark[t]{as=focus}` | where to look | :mark[blue]{as=focus} |

~~~markdown
::::walkthrough[Recording a change with git]
:::stage[The file is changed]
| File | Working directory | Index | Last commit |
|---|---|---|---|
| `notes.md` | :mark[new]{as=focus} | old | old |
:::

:::stage[git add notes.md]
`git add` copies the version of the working directory into the index.

| File | Working directory | Index | Last commit |
|---|---|---|---|
| `notes.md` | new | :mark[new]{as=in} | old |
:::
::::
~~~

One `:::stage` per move, never two moves at once, and the whole state each time: the full table,
not only the cells that change. A graph or a plane of the stage is always shown first, above its
sentences, wherever it is written, and the nodes of a graph stay where the first graph put them.
A table is always shown last, below the sentences: you read the move, then check it in the cells. Here is what the learner sees:

::::walkthrough[Recording a change with git]
:::stage[The file is changed]
| File | Working directory | Index | Last commit |
|---|---|---|---|
| `notes.md` | :mark[new]{as=focus} | old | old |
:::

:::stage[git add notes.md]
`git add` copies the version of the working directory into the index.

| File | Working directory | Index | Last commit |
|---|---|---|---|
| `notes.md` | new | :mark[new]{as=in} | old |
:::

:::stage[git commit]
`git commit` records the index: the last commit gets the new version.

| File | Working directory | Index | Last commit |
|---|---|---|---|
| `notes.md` | new | new | :mark[new]{as=in} |
:::
::::

::::mcq{#f5-a9}
Your explanation of a simplex pivot shows the table before, then the table after, with « we
get ». The learner does not see how one leads to the other. What do you change?

- [x] A `::::walkthrough`, with one `:::stage` per move
- [ ] A second `:::example`, with another pivot
  > Another example would have the same gap between its two tables, and a notion has only one example (`P002`).
- [ ] A `:::tip`, with the pivot rule
  > The rule says how to compute, but the learner still does not see the states between the two tables.
- [ ] A `:::landmark`, with both tables
  > A landmark keeps something in view; it does not show what happens between the two tables.

:::hint
What does the learner miss: the rule, or the states between the two tables?
:::

:::solution
**A `::::walkthrough`.** It shows each intermediate state in a `:::stage` of its own, with the
move that leads to it, and `:mark` colours what changes: the pivot, what leaves, what enters. The
learner can go back to the state before to compare.
:::
::::

## Files for your editor {#projects}

**What if the exercise happens away from Boussole?** A model to complete, a program to fix, the
data of a lab: the learner works in their own editor. Put the starting files in a folder of
`cursus/projects/`, and point to it with `::project`:

```
cursus/projects/atelier/
├── atelier.mod
└── atelier.dat
```

```markdown
::project[The workshop, to complete and run]{folder=atelier}
```

The step shows the label and a command to copy, `boussole project <track> atelier`. Typed in a
terminal, it copies the folder for the learner, once, and says where it is. Boussole opens
nothing: the learner opens the folder in their editor. Run again, the command keeps their copy,
and their changes with it. The correction stays in the session, in a `:::solution`.

:::example[A track to repair]
This track gives you a small track on git, whose MCQ has no right answer ticked:

::project[A track to repair in your editor]{folder=premier-parcours}

1. Copy the command and type it in a terminal: it shows the folder and its files.
2. Open `cursus/01-git/s1-creating-a-repository.md` in your editor.
3. In that folder, `boussole validate .` reports `F022`: tick the right answer with `[x]`, and
   run it again until `no problem`.
:::

::::mcq{#f5-a10}
An exercise asks to fix a Python program in the learner's editor. Where does the starting program go?

- [x] In a folder of `cursus/projects/`, given with `::project`
- [ ] In `sources/`, with the documents of the course
  > `sources/` holds the learner's documents, which Boussole never changes; the files of an exercise are written by the agent.
- [ ] In a code block of the session, to copy by hand
  > Fine for a few lines; for several files, `::project` gives them at once, with no copying mistake.
- [ ] In the `:::solution`, so that it shows after the answer
  > The solution shows the correction; the starting program is needed before.

:::hint
Look again at where the folder tree above keeps the files of a project.
:::

:::solution
**In `cursus/projects/<folder>/`**, with `::project[…]{folder=<folder>}` in the session.
`boussole project` copies that folder for the learner; the correction stays in the session.
:::
::::

:::::checkpoint
::::exercise{#f5-c1 type=match}
Match each need with its directive.

:::answer
Show a whole solved case => example
Show each state of a computation, one at a time => walkthrough
Open a page of the book => pdf
Cite a web page => link
Give files to open in one's own editor => project
Draw a small network => graph
Write an algorithm in pseudo-code => algorithm
:::

:::hint
Directive names are plain English words.
:::

:::solution
`example` for a solved case, `walkthrough` for the states of a computation one at a time, `pdf` for a document of `sources/`, `link` for a web page, `project` for files to open in one's editor, `graph`
for a diagram of a few nodes, `algorithm` for pseudo-code.
:::
::::
:::::
