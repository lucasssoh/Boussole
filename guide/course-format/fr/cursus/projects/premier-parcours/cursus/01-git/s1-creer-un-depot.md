---
id: s1
objectives:
  - Créer un dépôt git dans un dossier.
written_by:
  - model: claude-opus-5-5
    tool: Claude Code
    date: 2026-11-29
---

## Créer un dépôt {#init}

`git init` transforme le dossier courant en dépôt : il y crée le dossier caché `.git`.

:::example[Un dépôt pour le mémoire]
```bash
cd memoire
git init
```

`memoire` est maintenant un dépôt, vide.
:::

<!-- À toi : ce QCM n'a pas de bonne réponse cochée. Coche-la avec [x], puis lance
     boussole validate . dans ce dossier : il ne doit plus rien signaler. -->

::::mcq{#s1-a1}
Que crée `git init` ?

- [ ] Le dossier caché `.git`
- [ ] Un premier commit
  > `git init` ne fait aucun commit : le dépôt est vide.
- [ ] Une copie du dossier sur un serveur
  > Rien ne quitte ta machine : c'est `git push` qui envoie.

:::hint
Relis la première phrase de la notion.
:::

:::solution
**Le dossier caché `.git`**, où git range l'historique du dépôt.
:::
::::
