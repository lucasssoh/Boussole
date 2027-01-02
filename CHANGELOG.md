# Changelog

Versions follow `MAJOR.MINOR.PATCH`, and each release is a git tag (`v1.0.0`). Major releases
also get a code name, minor ones their date; patch releases have neither. Until `1.0.0`, a
minor release may break things and says so.

## 1.3.0 (January 2 2027)

### Added
- **The questions you missed come back:** *To review*, on the home page, asks you again 8 questions a day that you did not get right, from all your tracks. A question returns every 7 days, and leaves once you found it 3 times. *I no longer know* shows the answer at once, and *See the explanation* opens the step of the lesson that explains it. The answers give blue stars and no points: the score of your sessions stays as it is. Questions of more than 5 minutes are left out, and *Tracks to review* lets you untick a track. Done for today, *More questions* gives you 8 more.
- **A table that stays beside its steps:** when the stages of a step by step all fill the same table, it stays in view on the right and shows the state of the stage you are reading, its number above it. On a narrow screen, or beside an open panel, each stage keeps its own table under its text.

### Changed
- **One button in relief:** only what comes next sinks under your finger: *Resume*, *Check*, *Next*. The other buttons, the choices of a question and the steps already done in the Trail are flat.
- **Boussole answers faster:** *Next*, *Check* and *Resume* no longer make you wait for the end of an animation. The steps, the stars and the correction arrive with the same movements, in a third of the time, and the page glides to the correction at once. The map of a track and the settings open faster too, and an answer is corrected without going through the whole track again.

## 1.2.0 (December 29 2026)

### Added
- **A lesson as one page:** a lesson now reads from top to bottom. *Next* adds the next step under the one you just did, questions included, and everything before stays above. A step by step shows all its stages, one under the other. A finished lesson shows whole, and *Show the questions* hides them. The *One page* button in the bar brings back one step at a time.

### Changed
- **A softer lesson:** the lines beside the text are gone. An example reads as part of the lesson; a recall, a nudge or a landmark lies on a light ground; only *Watch out* has an outline. *Right!*, *Almost!* and *Not this time* share one shape, each in its colour. In an exercise to put in order, only the numbers are coloured. The bar of a session blends into the page: its title on one line, and a fine thread in the colour of the track for the steps.

### Fixed
- **The background of a page:** the soft green light stays at the top of the window. It no longer repeats in bands while a page loads, nor stretches down a long page.

## 1.1.0 (December 24 2026)

### Added
- **One bar during a session:** the track and the session, the time, small, in the middle, then the Aside and the documents. Under it, a stroke per step shows where you are, by part; hover it for the number of the step. The **⋯** menu opens the search and the settings, and copies the ID of the step. Each step starts at the top, with its part and its place: *Warm-up · question 3 of 3*. The keys of the buttons show once you type a key and hide when you take the mouse (*With the keyboard*, in the settings); those of the choices sit inside them, on the right.
- **A first step that says how the session goes:** the objectives, numbered, and the sessions it builds on, each marked *Finished* or *To do*; beside them, each part with what it holds and its minutes, and the time left. Back to a session you started, *Resume at step N* takes you past your last answer. Who wrote it fits in one line you can open.
- **A home page that starts with what you do now:** the session to resume stays on top, even while the Heading plans, with how many of its questions you answered, and *Up next* gives the next session of two other tracks. Each track then takes one line: its next session, a ribbon of its chapters filled as far as you went, the sessions finished, when you last studied it. *By domain* groups your tracks by field, each with your rank in it; *By progress* shows those in progress, not started, and without a session yet. The Heading stands beside them, and Boussole's own tracks sit in a quiet row below.
- **A colour of its own for each track:** seven colours told apart side by side, colour-blind eyes included, with shades of their own for Nuit. A track gets its colour the first time Boussole lists it and keeps it: a new track never repaints another, and two tracks of a domain never share one while there are seven or fewer. Choose another on the page of the track, under *About this track*. Its chapters wear that colour too, so they never look like another track.
- **How long each step takes:** an explanation now shows its reading time above it (*3 min read*), and an example beside its title, as a question does, so you can plan a step. A walkthrough counts each of its stages; formulas, tables and code count more than prose.
- **The time of an example or a walkthrough, in the format:** `:::example[…]{minutes=4}` and `::::walkthrough[…]{minutes=6}` say how long they take at a normal pace, as an exercise or an MCQ already could; a value that is not a whole number of minutes from 1 to 240 is reported (`F027`). An exercise without `minutes` that Boussole estimates at 10 minutes or more is reported too (`P018`): do it, then write its time. Agents now give a realistic `minutes` to every exercise, example and walkthrough they write (a hand simulation 1 to 2 minutes per step of the algorithm, a proof on paper 5 to 15), and the track *Writing a track by hand* teaches it.
- **Find a session:** the magnifier in the header, or **/** and **Ctrl + K** anywhere, finds a session in all your tracks: type its ID (`s111`, `x151`), or its beginning (`s11` lists s11, then s110, s111…), or words of its title, accents or not (`elagage` finds « élagage »). Each session found shows its ID, its title and its track; the arrows pick one, **Enter** opens it, **Escape** closes.
- **The keyboard, from the step to the panel:** **Alt + Shift + L** gives the keyboard to the side panel (the Aside, the documents, the landmarks), opening the Aside if nothing is open; **Alt + Shift + H** gives it back to the step. **AltGr** or the arrows work too, even from the Aside's field. A frame in the track's colour shows the side in focus, and the keys of the buttons and the scrolling go to it. A panel you open takes the keyboard; the landmarks leave it where it was.
- **Fair practice questions in the Aside:** the choices of a practice question all look alike, a value next to values, and none carries its reason: the right answer is no longer the only one that explains itself.
- **Points, regions and lines on two axes:** a session can now draw a plane, `:::plane[Les états du sac]{x=0..7 y=0..10}`, with the same unit on both axes: points (`A "(3, 4)" @ 3,4`), arrows and segments between them, filled rectangles and polygons, and lines such as `line y = 1.4x`, `!` making one stand out. The validator reports a line it cannot read (`F055`) and a point beyond the axes (`P017`); the track *Writing a track by hand* teaches it, and the Aside draws one when a picture on two axes helps.
- **Images in the Aside:** ask the Aside for an image, an intuition, or why a notion is written the way it is, and it answers with a figure first, then two or three sentences: a graph Boussole draws, a table whose cells are coloured, or a step by step.
- **The Heading:** give the date of your exams and the Heading lays out your sessions, day by day, until them. The home page shows tonight's sessions and *Start* opens the first; *The Heading* in the header shows the days at a glance, then each day in detail. The sessions the exam needs come first, never before a session they need, at your own pace, measured on your lessons. Set your free time for each day of the week or for one day, your confidence in each track, and what the exam asks of each chapter. What does not fit waits in *Later*, with the time to add that keeps an essential session. After a day without a session, the Heading says what moved.
- **What the exam asks, in the plan:** a chapter or a session of `syllabus.yaml` can now say `exam: key` (the exam cannot do without it), `useful` (the default) or `none` (the exam does not ask it). A session takes the value of its chapter unless it has its own; any other value is reported (`F001`). Agents that plan a track now fill it in from the past exams, and the track *Writing a track by hand* teaches it.
- **Roles in code:** a code block can give each part of a program a colour of its own, as in a design pattern: ` ```java {roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"} `. Every name a role lists takes its colour in the code, a legend above the code names the roles, and `:role[Etat]` names one in its colour in the text. The colours stay when the track shows its code in black and white. The validator reports `roles` it cannot read (`F053`) and a listed name found nowhere (`F054`); the track *Writing a track by hand* teaches it.

### Changed
- **The page of a track starts with your next session:** its chapter, its title, how far you went, and one large *Resume* button. Your points fit in one line. The description, the colour and the credits fold under *About this track*.
- **A map that shows where you are:** the chapter to go on with is the only one filled with colour, the finished ones step back with a check, and only a chapter you started has a bar. Point at a chapter to light those it needs and those it opens.
- **A quiet header:** one bar, with the time in small and your level without its glow. The points left before your next division are on your profile, and your streak shows from its first day.
- **A session reads like a page:** the text of the course takes letters close to those of its formulas, on lines of about 70 characters, over a plain ground. Examples, reminders and hints keep a line in their colour instead of a tinted box, and a step by step shows its table beside the sentences where there is room. *How a step shows* and *Width of a step*, in the settings, still apply.
- **One strong button at a time:** on a question, *Check* stands out and *Skip* stays quiet beside it; *Next* takes its place once you have answered.
- **The Trail, when you want it:** a session opens with the Trail folded, and the *Trail* button of the bar opens and folds it. A Trail you open stays open in this browser. A step seen takes the colour of the track: green now only means a right answer.
- **Your stars, in the ribbon and question by question:** the stroke of an answered question lights by a third for each star, gold or blue. The stars stay on the Trail, and the wrap-up shows those of each question instead of a mean per part.
- **A truer time for an exercise without `minutes`:** its time now counts reading its statement, its answer by what it asks (each gap, each item to order, a free answer, longer on paper) and half the reading of its solution, which shows the work the question asks. A fill that unrolls a hand simulation no longer shows 3 minutes. Quick reviews and mock exams are sized with the same times, so the validator may now report one whose questions exceed its time (`P008`).
- **A step side by side:** in the settings, *How a step shows* offers *Side by side*: the text of a step on the left, and on the right the formula, table or figure it announces, on the same line; on a phone, one under the other. A step by step scrolls sideways, two stages in view: *Before* and *After* move it by one stage, the titles above lead to any stage, and *Keep stage* leaves one on the left to compare it with the next. *As written* shows the step, and its step by step, one stage at a time. What the session says does not change.
- **What changed, lit:** in a step by step, the cells of a table that changed since the stage before are lit, without the session marking them.
- **Symbols explained on hover:** a symbol the lexicon writes as a formula (`$OPT$`, `$M_2$`) shows its definition when you point at it, even inside a larger formula.
- **The sheet of the session:** the **Σ** button in the bar of a session opens every formula of the session, in order, with the steps that show it: a click takes you there.
- **Formulas that come back:** a display formula found on several steps stays written on each, and below the step, *Formulas that come back* links to the others.
- **The width of a step, in the settings:** the gear now offers *Narrow*, *Wide* (as before) or *Whole screen*, where a step takes all the room beside the Trail and the panel, so long tables, step by steps and chains show whole.
- **A calculation is an answer:** where a number is expected, you may type the calculation that gives it, such as `(7*13)/10` or `1,3 × 7`: Boussole works it out before comparing.
- **The Aside follows your profile:** what the track's `learner.yaml` says of you (what you have studied, how much an explanation spells out, your notes) now comes with every question to the Aside, so it answers the way you learn.
- **Whole words in the sessions:** agents that write a session now spell out abbreviations of convenience (« programmation dynamique », not « PD »). The names everyone uses, such as `TCP` or `UML`, and the names of algorithms stay.
- **A softer light:** the page glows faintly green from the top, with a warm touch in the bottom right corner, by day and by night. The Heading sits on a card in that light.
- **Step by step, the table last:** in each stage, a table now comes below the sentences that explain the move: you read the move, then check it in the cells. Graphs and planes stay above the sentences.
- **A panel as wide as you need:** drag the grip on the left edge of the right panel (documents, landmarks, the Aside) to widen or narrow it; the arrows do it too once the grip has the focus, and a double click gives back its usual width. Boussole keeps the width in this browser, and the step always keeps room enough beside it.
- **The Aside as a bubble:** the Aside floats beside the step, away from the edges of the window, with rounded corners and no line. Your question goes on one line, with *Step by step* and the send button beside it; the button stays grey while the field is empty. The model that answers shows in a short name under the field, its full name on hover. On a phone, the bubble comes up from below.
- **Asking the Aside:** when you send a question, it rises to the top of the conversation and the answer starts just below it, its first lines in view however long it gets.

### Fixed
- **The colour of a track, from the first instant:** a page opened directly no longer shows the colour of another track while Boussole loads. It wears the one of your last visit, or a grey the first time.
- **Copy, beside the code and not over it:** the *Copy* button of a code block has its own line above the code, always in view. It no longer covers the end of the first line.
- **The choices of a gap in code, whole:** in a code block with gaps to choose, the list now opens above the page. The block no longer cuts it, nor scrolls the code out of sight. On a phone, code wider than the screen scrolls, so every gap can be reached.
- **Maths in the Aside, however the model writes it:** a formula the model puts in code, such as `K[i][c] = max(K[i-1][c], v_i)` or `(i, c)`, now shows as maths, and so does maths written between `\(` `\)` or `\[` `\]`. A formula followed by a letter (*$n$ième*), a range such as *1..i-1* and a bar inside a table cell show as maths too. Real code stays code: a name of more than one letter, quotes, or `==` keep it as code.
- **Playbooks: every value says what it is:** agents give the data of an exercise as a table with a named column for each quantity, and name each item, instead of bare pairs such as (3, 4).
- **Playbooks: a step by step you can follow alone:** each stage of a walkthrough written by an agent now shows every value it reads (the data beside the table it fills) and writes each computation with its names before its numbers, never a sum whose terms are on another stage.
- **The last day before an exam goes to that exam:** on the last day with free time before an exam, the Heading places the sessions that exam needs first, even for a track you are sure of, before those of a later exam.
- **The Heading in the header from the start:** *The Heading* shows in the header even before you give a date, so you can find where to give it.
- **The numbers on the map:** each session on the map of a track shows the number of its name and its file (*61* for session `s61`, *151* for `x151`), no longer its place in the track; a chapter shows the numbers of its first and last sessions (*61–69*).
- **Labels of a graph in full:** a long label on an arrow, such as *TCP, JSON/ligne*, is no longer cut short under the boxes beside it: the boxes move apart to make room for it.
- **« The model wrote no text »:** a model that thinks before it answers, such as Nemotron, could spend all its tokens thinking and answer nothing. An answer now has room for 4 000 tokens, thinking included, and a model that still writes nothing is asked once more, told to think briefly.
- **Wide tables in the Aside:** a table or a formula wider than the panel no longer makes the whole conversation scroll sideways. A table narrows first, its cells wrapping at the width of the panel; only what still cannot fit, a long formula or a table too wide, scrolls by itself.
- **Formulas followed by text:** a formula on its own display line followed by text on the same line (`$$…$$ et comme…`) no longer turns the rest of the paragraph into red code: the text goes on below the formula. This was most visible in the answers of the Aside.
- **Blanks named as you see them:** the Aside now speaks of « blank 4 » (« le trou 4 »), never of `[[4]]`, the mark the course file uses for a blank; and it never gives the value of a blank you have not filled yet, even one it works out itself.

## 1.0.0 « Aparté »

### Added
- **The Aside sees your answers:** ask why an answer is wrong and the Aside starts from what you picked or wrote on the questions of the session, and names what you seem to have mixed up. An answer you have not checked yet still gets only a nudge, never the solution.
- **The Aside keeps its conversation:** reloading the page finds it as you left it; coming back to the session later starts a new one. In its field, type **/clear** to start a new conversation, **/resume** to pick up one of the earlier ones, **/help** to list the commands.
- **The Aside:** press **Q** in a session to ask a question about the step on your screen without leaving it. A model of your choice answers, knowing that session only: it keeps to the step, gives the intuitive idea first, and never gives away a question you have not answered yet, only a nudge. Its answers use the blocks of a session (text, maths, code, step by step) and may end with a practice question that earns no points: get it wrong and it says what you seem to have mixed up, explains it again and asks a new one until you get it; get it right and *Check me* asks one more from another angle. *Keep at it until I get it* turns that loop off when time is short. The Aside opens in the side panel, never at the same time as the documents or the landmarks.
- **The Aside at work:** while it answers, the Aside shows what it is doing (reading the step, writing the answer, checking it, fixing it), the seconds gone by and the tokens written so far; the answer then fades in, block after block.
- **Who answers the Aside:** the first time, and later behind the gear in its bar, pick OpenRouter, OpenCode Zen (Big Pickle), a model on your computer (Ollama, LM Studio) or any OpenAI-compatible address, the models for quick questions and for steps by step, and a daily limit of tokens (100 000 by default); the same page shows the tokens spent today and *Keep at it until I get it*.

### Fixed
- **The Aside after a reload:** reloading the page while the Aside writes no longer leaves your question without an answer: *Try again* asks it again, as you asked it.
- **A symmetrical emblem:** the fine inner line of your tier's emblem now sits inside its hexagon, no longer shifted to the right and down past its edge; in the header, the emblem and its numeral sit in the middle of their ring.
- **Stars in a list of choices:** a choice such as `a*b(a+b+c)*` now shows its stars, in the list and in the correction, instead of turning part of it into italics.
- **Replay after a reload:** reloading the page during a Replay no longer sends you back to its start: you find it at the step you were on, with the answers you gave in it; and a question no longer shows your first answer of the normal session instead of starting afresh.
- **Maths in every title:** the caption of a graph, a video, a document, a web page or a project, and the title of the side panel, now show their maths like the titles of examples and algorithms already did; a `]` inside the maths of a title (`$[0, 1]$`) no longer cuts it short. Agents are now told to write maths in a title between dollars, never `a^n` left bare.

### Changed
- **Step by step, the table last:** in each stage, a table now comes below the sentences that explain the move: you read the move, then check it in the cells. Graphs and planes stay above the sentences.
- **A chapter waits only for what it needs:** in guided mode, a chapter now opens as soon as one of its first sessions has its prerequisites finished, no longer once the whole chapter before is finished: a review or a side branch left for later no longer closes the rest of the track. The map still draws the chapters in the order their sessions need.
- **Numbers on the map:** each session of the map of a track shows its number in the track before its title, and each chapter the numbers of its sessions (*1–7*), to find a session from a list or a file at a glance.
- **The loading compass:** while a page loads, the compass now turns in the middle of the screen, and in the middle of the side panel when a document opens there.
- **Keys in a step by step:** what took the key **Q** inside a step by step now takes **P**, since **Q** opens the Aside.
- **Questions that stand alone:** agents are now told never to send you back to « the example », « this diagram » or « the table above » in a question: a question comes back alone in a quick review, so it carries the table, the definition or the description it needs.

## 0.9.0 (December 6 2026)

### Added
- **The time in full screen:** the header now shows the time of day, as a small digital clock with the day and the date, on the left beside the links, so that you can keep an eye on it without leaving full screen.
- **Files for your editor:** when an exercise starts from files, such as a model to complete or a program to fix, its step now shows a *Files for your editor* frame with a command to copy, `boussole project <track> <project>`. Typed in a terminal, it copies the files into a folder of yours and says where it is; open them in your own editor. Your copy is never replaced: run the command again to find it. Boussole opens nothing for you. Agents give the files with a new block, `::project[…]{folder=…}`, and keep them in `cursus/projects/`; the validator checks the folder is there (`F052`).
- **A session from the keyboard:** in a step, every button, link, choice and answer field shows its key; type it to press the button, open the list or write in the field, and go through a session without the mouse. The keys never change from one step to the next: **N** Next and **Shift N** Previous, **C** Check, **U** a nudge, **A** After and **Shift A** Before in a step by step (with several on a step, **W** frames the next one, and its keys stay the same), **D** the documents, **M** the landmarks, **R** Replay, **T** back to the track, and **1**, **2**, **3**… the choices, gaps and lists of a question in order. As in vim, **J** and **K** scroll down and up, the side panel when it is open, and **H** and **L** move the step left and right; held down, they keep going. The header and the Trail have none. While you type an answer, the keys go to your answer; **Esc** leaves the field. *Keys on buttons*, in the settings, hides them; **F** then shows them once.

### Changed
- **Step by step, the table last:** in each stage, a table now comes below the sentences that explain the move: you read the move, then check it in the cells. Graphs and planes stay above the sentences.
- **Calmer frames in a session:** reminders, nudges, notes, tips, warnings, landmarks and algorithms sit on a ground of their colour, without a line around them, and their kind is a small word in colour instead of capitals; *Beyond the course* keeps a fine dashed edge, and the step by step keeps its frame.
- **Calmer examples:** an example now sits on a ground of its colour, barely tinted, without a line around it, and an algorithm in it on a light ground of its own instead of a second frame; the titles of examples and algorithms read as a sentence, the kind small and in colour, the title in bold, no longer in capitals; the comments of an algorithm make a column just after the code; a document cited in a sentence is a dotted link of the text's size, no longer a button; a table in an example stands in its middle.
- **One number per stage:** in a step by step, a stage whose title began with its own number (« ② », « 2. », « Pas 2 : ») no longer shows it twice: Boussole keeps the number beside the title and leaves out the one written in it. Agents now write stage titles without a number.
- **A session where the step comes first:** in a session, the header always steps back, half lit even under the pointer, without the links, the name, or the word *Level* on your rank; the bar of the step puts the title of the part in the middle, the documents and the landmarks as an icon with their number, and the progress as a thin thread along its bottom; the rubric of a free exercise is a list of plain rows with its total above (*2 of 3 points*) and steps back once confirmed; the correction you grade yourself loses its frame and *Why* its capitals; *Previous* is a quiet link, so that *Next* is the one strong colour; the keys on the buttons are paler; and the middle of the step stands out, lit at night and with its edges a little darker by day; by day the clock of a session has a light face. The step by step keeps its colours: they show what changes.
- **Your rank, level and division apart:** in the header, a ring around the emblem of your tier fills with each level, and the gauge beside it now leads to the next division, a notch per level, with the points left before it (*209 to II*).
- **The Trail folds by its edge:** a grip on the edge of the Trail folds it away and opens it again; the bar with the way back to the track, the documents and the progress now runs above both the Trail and the step.
- **No more minutes counted:** the head of the Trail keeps the estimated time of the session and no longer counts the minutes spent.
- **Agents stop cleanly at a usage limit:** the instructions `boussole init` gives agents now say to finish one session at a time, checked by the validator before the next, and, when the limit is close, to finish the session in hand and report where to resume, so that a limit never leaves a track half-written or costs a re-reading.
- **Step by step in a correction:** the correction of an exercise can now unroll its resolution in a *Step by step* frame, one move per stage: an algorithm run to its end, a proof written line by line. Replay it and stop at the move you missed. Agents put the `::::walkthrough` in the `:::solution`.
- **Wider steps, whole tables:** on a computer, a step now takes more of the room beside the Trail, and a table in a frame, a correction or a document shows every column at once, its text wrapped, instead of scrolling sideways. On a phone, a table too wide still scrolls.
- **Move the whole step, as in a drawing program:** when something is still wider than the window, hold the middle button of the mouse and drag to move the step in any direction, or swipe sideways with two fingers on a trackpad, from anywhere on the page. The wheel still scrolls up and down.
- **Closing the Trail never leaves the session:** the button that folds the Trail is now alone at its top right, and the link back to the track has left the Trail: it opens the bar above the step, where it stays when the Trail is folded or on a phone.
- **The head of the Trail, a block of its own:** the title of the session and its time now sit above the Trail, behind a line; the Trail scrolls under that line and never slides beneath them, a long title takes three lines at most, and on a phone the Trail scrolls inside its drawer.
- **Step by step, lighter:** *Before* and *After* are now at the top of the frame, and the list of moves is gone: a column of points beside the stage shows where you are, and a click on a point goes straight to that stage. The title of the stage says which move it shows.
- **Step by step, the figure first:** in each stage, the drawing now comes above the sentences that explain it: you look at the state, then read the move.
- **Step by step, the figure stays put:** from one stage to the next, the nodes of a drawing stay where they were in the first stage; only the arrows and the colours change, so you see what moved.

## 0.8.1 (November 29 2026)

### Changed
- **Step by step, the table last:** in each stage, a table now comes below the sentences that explain the move: you read the move, then check it in the cells. Graphs and planes stay above the sentences.
- **A wrong answer, calmer:** a wrong choice is now only edged in red, its explanation in plain text, and the correction under the question sits on a plain ground with a red edge, under the heading *What to do*. Your eye goes to the right choice, in green, and to what you had to do, rather than to a block of red.

## 0.8.0 (November 29 2026)

### Added
- **Step by step:** when an explanation goes from one state to another, such as a table before and after a pivot, a *Step by step* frame now shows each state one after the other, with the move that leads to it named above. *After* goes forward, *Before* goes back to compare, and the numbered moves at the top go straight to one. Agents write it with a new block, `::::walkthrough`, one `:::stage` per move.
- **Colours that say what changes:** in a lesson, the pivot is framed in yellow, what leaves or is struck out is crossed in red, what enters is green, and where to look is blue; a table cell takes the colour whole. Agents mark them with `:mark[…]{as=pivot}`, `as=out`, `as=in` and `as=focus`.
- **No more jumps in explanations:** the playbooks now ask agents to show every intermediate state of a computation, one move per stage, with the whole table each time, row operations set out in columns, and the link to the rule of the course.

### Fixed
- **Wide tables at night:** the bar that scrolls a wide table now takes the colours of the theme, instead of a white band under the table in the Night theme.

## 0.7.0 (November 29 2026)

### Added
- **Questions that hold their own data:** the validator now warns (`P016`) when the statement of a question sends you to another session or another exercise for its data, such as « le tableau final de l'exercice s24-p1 », which you no longer have in view. The playbooks ask agents to copy the program, the table and the values into the statement itself.

## 0.6.0 (November 29 2026)

### Added
- **Night theme:** a very dark theme for reading at night, near black with soft grey text and dimmed colours, so that nothing glares. Choose *Day*, *Night* or *System* in the settings (the gear); *System* follows your computer or phone. Pictures of a lesson are dimmed too.
- **Fold the Trail:** on a wide screen, the button at the top of the Trail folds it away, so the step takes all the room; the *Trail* button above the step brings it back. Boussole remembers your choice in this browser.

### Fixed
- **Maths in drop-down lists:** the options of a list, in a fill-in-the-blank or a matching question, now show their formulas drawn, as the statement does, instead of `T_r^j` written out. The units of a gap and the answer shown under a wrong gap draw their maths too, as does the chapter name on the first step. The playbooks now ask agents to write these options between dollars, like any other formula.

## 0.5.0 (November 27 2026)

### Added
- **Landmarks:** what a track keeps coming back to, such as the program of the running example, now stays in view in a *Landmarks* panel on the right, beside the steps, in every session that uses it; on a phone, the *Landmarks* button opens it over the step. You can pin anything else there yourself: every example, graph, algorithm, formula set apart and table has a pin, and what you pin stays in every session of the track until you take it away. Agents mark these with a new block, `:::landmark`.
- **Choices that do not give the answer away:** the validator now warns (`P015`) when the right choice of a multiple-choice question stands out, because it is the only one to give a reason or it is much longer than the others. The playbooks ask agents to give every choice the same form, and the built-in tracks were rewritten that way: you have to understand to pick, not spot the odd one out.

### Fixed
- **Solutions rewritten since you answered:** a question you answered in an earlier sitting shows its solution as the track writes it now, instead of the one it had when you answered.
- **Notes cited in a sentence:** a Markdown note the lesson cites in the middle of a sentence now opens beside the text as a page, as it does from the list of documents, instead of asking your browser to download it as a text file.
- **Solutions you can follow:** the playbooks now ask agents to open the solution of a calculation with its formula, to say where each value comes from, to write every product out one step per line, to state the rule behind a verdict (optimal, feasible…) and to name the likely mistake. A solution such as `2/3 + 10/3 = 4` no longer hides the step you missed.

## 0.4.0 (November 21 2026)

### Added
- **Coloured code:** a code block with its language (Java, Python, C, SQL, Bash, OCaml…) now shows in colour, with a button that copies the code into your editor. It may number its lines, and mark the lines the text talks about. A track whose exam prints code in black and white may keep its code in black and white (`code_colors: false` in `subject.yaml`).
- **Algorithms:** pseudo-code has a block of its own (`:::algorithm`), with numbered lines, a guide for each level of indentation, the words that give the structure in bold and in colour (pour, si, tant que, retourner…), maths, and comments set apart on the right. A question may point to « la ligne 3 ».
- **Marking schemes for free exercises:** a free exercise may come with a marking scheme, the points an exam corrector would check, each with its weight. Once you have read the solution, tick each point your answer has: the stars follow from the weight ticked. A free exercise may also be answered on paper or in your own editor, as at the exam: it then shows no text area, only its time and the way to the solution.
- **Word and PowerPoint documents in the viewer:** a `.doc`, `.docx`, `.odt`, `.ppt`, `.pptx` or `.odp` the course cites now opens beside the text as a PDF, at its page, instead of being downloaded. It needs LibreOffice on the computer that runs Boussole; without it, the viewer offers to download the document.
- **Selected text in yellow:** the text you select to follow your reading, in a lesson or a document, shows as yellow pills, one per line, instead of the blue rectangles of the system. In code, drawings and answer fields, it is plain yellow.

### Fixed
- **Tables in a frame:** a table inside an example, a reminder or a callout stays inside its frame, its text wrapped, instead of spilling over both sides.
- **Graphs:** a node linked to all the others is drawn in the middle of them, and nodes with long names no longer touch: each column is as wide as the widest node.
- **Lighter server:** the server that `boussole open` starts in the background now uses less than half the memory it did, about 290 MB instead of 650, at the same speed.
- **The choice you pick is the one sent:** on a multiple-choice question, an arrow key pressed after a click (to scroll, or to go to the next step) moved your pick to the choice next to it, and the answer checked was not the one you had chosen. The arrow keys now leave your pick where it is: left and right change step, as anywhere else, and Tab then Space picks a choice from the keyboard.
- **Maths set out on their own lines:** the playbooks now ask agents to write a linear program, a system, a matrix or a computation in steps on lines of its own, one constraint or step per line, instead of running it into a sentence. A question gives its context, then its data set out, then its questions as a list, one box each.
- **Algorithms:** a structure word is set in bold only where it opens a line, or closes it for *alors* and *faire*: « pour tout $i$ » in the middle of a step stays plain text.
- **Prerequisites of added chapters and of exams:** the playbooks now ask agents to give prerequisites to a chapter taken in from documents that arrived later, and to every review and mock exam. Without them, such a chapter showed at the top of the Trail, open at once, and an exam could be opened before its lessons.

## 0.3.1

- **Full screen:** a task that ends in the background no longer wipes a message shown since, such as the error of a folder without `subject.yaml`.
- **Packages:** the archives of 0.3.0 could not be built; this release brings them, with every change of 0.3.0.

## 0.3.0 (November 8 2026)

### Added
- **Replay (Partie +):** play a finished session again, from its first step or its wrap-up. Every question starts fresh, nudges included, and no answer earns points; your first answers and your stars stay those of the first time. Stars earned above those of the first time show dotted.
- **Lock a track:** once every document is in, `L` on the Tracks screen of `boussole`, or `boussole lock .`, locks the track. Documents added later are left out (`F046`), and the final mock exam, the last session of the plan, is written then, on the whole track. Unlocking stays possible, with a warning: a document taken in after the final mock exam means building it again, and the screen says about how many tokens that costs.
- **Agents that work freely in the track:** the agent of `r`, and Claude Code opened in a track, run any command in the sandbox of Claude Code, which writes only in the track and has no network. A loop or a variable is no longer refused, and writing files outside the track is. The agent of `r` may search the web too. Needs `bubblewrap` and `socat` on Linux.
- **What an agent costs:** the Tracks screen counts its tokens at input price, as they are billed (a reread from the cache costs a tenth of an input token, an output token five), with the raw count beside it.
- **Documents that arrive later:** on the Tracks screen of `boussole`, `r` on a track with new, changed or gone documents lists them: tick the ones to take in (Space, or `a` for all), and Enter starts an agent that takes in only those; the others wait. `w` writes the sessions left without them. The agent starts from a summary of where the track stands (`boussole brief`) and reads only the new documents, instead of the whole track again: continuing a track costs much less.
- **`boussole` alone (beta):** the server, the devices and your tracks, full screen in the terminal. Start, stop or restart the server and turn network access on or off; accept a device's request or show a code and its QR code; see each track's problems and new documents (Space, Shift+Space or the wheel scroll them; the arrows or h, j, k, l move from track to track and from screen to screen), read the plan an agent proposed and approve it, start an agent that writes the sessions of an approved plan and follow it in the plan (what is under way moves; each agent it starts, with its ID, its chapter and what it does; each chapter's progress; the session being written; the tokens it spends; the commands it was refused; the usage limit, and when it resets), with a notification of the desktop when it ends; any agent that works on a track shows there too, the one you open yourself included: Claude Code by itself, the others through `boussole bus`, and a session file that changes shows as being written whatever writes it, see the folders next to your tracks that hold a plan, add a folder or take one off the list.
- **Prerequisites in the plan:** the plan says what each session needs first (`prerequisites` in `syllabus.yaml`), so the agent that writes a session later starts from it; the session repeats the same list, or the validator says so (`F045`).
- **Other devices:** with `network: true` in `config.yaml`, a phone, a tablet or a TV on the same network can open Boussole once paired: `boussole devices pair` shows a QR code and a code, or the device shows a code to accept with `boussole devices accept`. Without pairing, the network gets nothing. A device may be read-only; `boussole devices remove` takes one away.
- **Stars:** each answer now shows up to 3 stars for how much of it was right: in the correction, under its step on the Trail, in the wrap-up and on each session card. A question met before (a warmup, a quick review) shows blue stars that do not count in the total; a free exercise shows your own estimate, outlined.

### Changed
- **Step by step, the table last:** in each stage, a table now comes below the sentences that explain the move: you read the move, then check it in the cells. Graphs and planes stay above the sentences.
- **The Trail:** a partly right answer is now a full grey dot, between the green of a right answer and the red of a wrong one.
- **A lighter page:** the background is now the same white as the top bar, with no line between them.
- **Achievements:** each one is now a figure of its own, a real photo in the metal of its level: bronze, silver, gold, sapphire, then amethyst; an achievement of a single level is in emerald. The last level glows, and the achievements still to reach show in grey on your profile. Hover an achievement to see what it asks and how far you are.
- **Your level in the top bar:** a gauge under the level now fills as you earn points, and says how many are left before the next level ("227 points to go"). Your streak sits beside it, apart.
- **Clearer questions:** the playbooks ask agents for statements in whole sentences that set the context first, give the whole setup, end with the question and label each blank with what goes there: no more guessing which situation a question means, in a quick review too. The vocabulary of the course stays as the teacher writes it.

### Fixed
- **On a phone:** the Trail opens over the step with a ground of its own, below the top bar; Previous and Next sit in a bar of their own; the part's name leaves the bar above the step, the Trail shows it; the profile's gauge sits above its words.
- **Free exercises:** self-grading no longer awards points, and the answer is labelled as a proposed correction.
- **Fill-in exercises:** typing a number no longer closes the field after each digit.
- **Drop-down lists in a statement:** a list near the edge of the window now moves to stay whole, long choices go to the next line, and a list with no room below opens above.

## 0.2.1

### Fixed
- **Fill-in exercises:** long correct answers now wrap instead of running past the edge of the page.

## 0.2.0 (October 26 2026)

### Added
- **Documents:** Markdown files open rendered beside the lesson instead of downloading.

### Fixed
- **Tables:** wide tables in lessons scroll when needed; in solutions, they stay inside their card and scroll there. After your answer, an off-screen solution is brought into view.

## 0.1.1

### Fixed
- **macOS release:** application archives can now be built for versions before 1.0.0.

## 0.1.0 (October 26 2026)
### Added
- **The documents of a session, in one place:** the **Documents** button, above the step, lists every page of your documents, site and video the session cites, and marks those of the step you are on. A click opens it on the right; there, the arrow goes back to the list, the title switches to another document, and **Close** (or Escape) closes the panel.
- **The points you earn, as you earn them:** after a right answer, a « +3 » rises beside your tier, at the top right, and fades.

### Fixed
- **A session that stayed blank,** its steps never showing and the needle turning for good: it opens again.
- **I have finished this session** no longer comes back on a session you have already finished: its last step says you have.

### Changed
- **Step by step, the table last:** in each stage, a table now comes below the sentences that explain the move: you read the move, then check it in the cells. Graphs and planes stay above the sentences.
- **Licence of the contents:** the built-in tracks, the playbooks, the course format and the research notes are shared under CC BY-NC-SA 4.0; the software keeps its licence.
- **Your tier, at the top right,** shows your points and the next mark (`180 / 240`) rather than the bounds of the division (`0 → 240`).
- **Tables** take the width they need, beyond the column of text when the screen has room, centred, and never cut a formula in two; only a screen too narrow for them scrolls them.
- **Definitions of the lexicon** show above everything, tables and frames included, and stay inside the window.
- **Drop-down lists** in exercises (pairing, and choices in a sentence to fill) open in the colours and the font of Boussole, rather than in those of the browser or of the system (a black list on a dark desktop).

## 0.0.2

### Added
- **Boussole ready to run:** each release comes as an archive for Linux, macOS and Windows, with its own Java inside: extract it and run `boussole`, nothing else to install.

### Fixed
- **The version of Boussole** shown by the interface is the version you run, rather than « dev ».

## 0.0.1 (October 25 2026)

The starting point: what Boussole does in its first release.

### Tracks from your documents
- **`boussole init <folder>`** turns a folder of course documents into a track ready for an AI agent (Claude Code, Codex, Gemini CLI…), with playbooks that guide it from the plan, which you approve, to each session, its exercises, its lexicon and its videos. Running it again updates the playbooks and never touches your course or your documents.
- **Your way of learning:** before anything else, the agent asks you a few questions (a quick quiz after each point? try before the example? how long a session?), and every session is built that way. Your answers are kept for your other tracks.
- **`boussole new <name> [--goal …]`** starts a track without documents of your own: the agent asks what you want to be able to do, finds open sources (official documentation, university courses, open textbooks), records each with its address and licence, shows you the list, then makes the plan.
- **Documents that arrive during the year:** the document tracking records what the track did with each document. `boussole sources <folder>` lists those that are new, changed or gone, and the agent takes them in without rewriting what is written.
- **The validator,** `boussole validate <folder>`, checks a track against the course format and lists each problem with its file, line and what to write instead; the agent runs it until it passes. `--check-videos` also asks YouTube whether each video exists.
- **`boussole index <folder>`** lists every question of a track with how often it is asked again elsewhere, so that the agent varies warmups and reviews.
- **Tracks in several languages:** the `track-translate` playbook writes a version of a track in another language, translating only the text; the validator compares the versions.

### The course format
- **A track** is a plan (chapters and sessions), sessions in Markdown, a lexicon and its sources. `subject.yaml` says how demanding it is (discovery to research) and its field (from the UNESCO classification), or critical thinking, a field of Boussole's own.
- **Sessions** have a goal, objectives, notions, worked examples, reminders and callouts, maths, `:::graph` diagrams, Mermaid diagrams, PDF pages, videos (YouTube or your own recordings) and web pages opened beside the text.
- **Questions:** MCQs with one or several right answers, values, fill-ins (typed, numbers or drop-down choices, so that a proof or an algorithm is filled step by step without typing a formula), ordering, matching and free exercises, each with nudges, a feedback per wrong choice and an explained solution.
- **Warmups and reviews:** a warmup asks again questions of earlier sessions, and may ask a hook question, a guess before the lesson. Quick reviews close each chapter, mock exams last as long as the real ones.
- **Prerequisites:** a session can name the sessions it really needs; a prerequisite in another chapter makes the whole chapter wait for that chapter.
- **Sources and credits:** each notion cites where it comes from, and `:::beyond` sets apart what does not come from the documents. Each session says who wrote it (a person, or an AI model and its tool, with the date); a track credits its authors and contributors.

### Studying
- **`boussole open <folder>`** opens a track in the browser; `--resume` opens the session to resume, for a reminder in your calendar.
- **A session, one step at a time:** its goal, then each explanation, example and question, then a wrap-up. The Trail on the left shows each part and each step, green, orange or red as you answer.
- **First try:** in a lesson, your first answer is final, and right after it comes the explained correction. Nudges come one at a time before you answer; an MCQ with several right answers asks for a final check. In guided mode, *Next* waits for your answer.
- **Quick reviews and mock exams** are timed; a mock exam keeps its corrections for the end.
- **MCQ choices** are shuffled the same way each time, so that the place of the right one never gives it away.
- **Ordering** by dragging with the mouse or a finger, or with arrows; each line keeps its colour.

### Tracks and their map
- **Home:** the session to resume first, then your tracks, and the tracks built into Boussole on two shelves: *How to Boussole* and *Discover*.
- **The page of a track:** what it is, how demanding, its score (earned, missed, still to play), *Start* or *Resume*, its credits and lexicon, beside its map.
- **The map:** chapters as blocks linked by what comes before what, each in its colour; a click zooms into a chapter, its sessions linked the same way. Finished blocks are checked, the one to go on with stands out, those not open yet are locked. It fits beside the track, on graph paper; a track of one chapter opens on it.
- **Several languages:** the versions of a track show as one; pick the language on its page or switch in a session, at the same place. Progress is the same in every language.

### Points and ranks
- **Points:** only what is right earns, multiplied by how demanding the track is; a question asked again earns half, a session without a mistake a tenth more.
- **Two ladders:** the culture, from Curious to Sage in divisions V to I, then Grand Sage without end, 70 levels a tier; and a rank in each field, from Novice to Luminary. Sage asks for three fields at Specialist, Grand Sage for five and critical thinking.
- **Emblems:** each tier has its own, a gem around an instrument of navigation, ornamented and lit more as you rise; each field rank a medallion in a more noble metal.
- **Your pill,** in the header: your emblem, your level and the bounds of your division, filling up as you go, in a frame of your tier. A new division or a new tier is shown once the session is over: the numeral changes, or the emblem comes apart and is put together again.
- **Your profile:** your emblem, your records, the route of the divisions, your fields as pills, and 19 achievements with their levels. **The tiers page:** the eight tiers on one line, and what Sage and Grand Sage ask, with where you stand.
- **Your streak** of days in a row.

### Built into Boussole
- **Getting started with Boussole,** the track a new Boussole opens on: what Boussole does, preparing a track with an agent, studying a session, documents that arrive later.
- **Writing a track by hand:** the course format step by step, with one example built across the sessions.
- **Rights and credits:** who owns a course document, reading a licence, citing, the credits Boussole shows, sharing a track. General information, not legal advice.

### The interface
- **One theme, Brume:** a soft light ground for reading, the green of Boussole for what you do, the night kept for the high tiers.
- **English or French,** usable on a phone; pages fade into one another, a page that waits shows the needle of Boussole turning, and nothing moves when your system asks for less motion.
- **The server** runs on your machine only: `boussole open` starts it when needed, `boussole stop` stops it, `boussole serve` runs it in a terminal.
