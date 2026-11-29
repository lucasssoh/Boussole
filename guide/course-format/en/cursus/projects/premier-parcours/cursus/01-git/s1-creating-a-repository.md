---
id: s1
objectives:
  - Create a git repository in a folder.
written_by:
  - model: claude-opus-5-5
    tool: Claude Code
    date: 2026-11-29
---

## Creating a repository {#init}

`git init` turns the current folder into a repository: it creates the hidden folder `.git` in it.

:::example[A repository for the thesis]
```bash
cd thesis
git init
```

`thesis` is now a repository, empty.
:::

<!-- Your turn: this MCQ has no right answer ticked. Tick it with [x], then run
     boussole validate . in this folder: it should report nothing. -->

::::mcq{#s1-a1}
What does `git init` create?

- [ ] The hidden folder `.git`
- [ ] A first commit
  > `git init` makes no commit: the repository is empty.
- [ ] A copy of the folder on a server
  > Nothing leaves your machine: `git push` is what sends.

:::hint
Read the first sentence of the notion again.
:::

:::solution
**The hidden folder `.git`**, where git keeps the history of the repository.
:::
::::
