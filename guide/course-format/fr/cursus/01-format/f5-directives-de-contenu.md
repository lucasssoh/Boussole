---
id: f5
objectives:
  - Choisir entre exemple, rappel, encadré et terme pour expliquer une notion.
  - Ouvrir un document, une vidéo ou une page web à côté du texte.
  - Dessiner un schéma avec `graph` ou `mermaid`, et écrire des maths.
  - Placer des points, une zone et des droites sur deux axes avec `plane`.
  - Montrer du code coloré et un algorithme aux lignes numérotées.
  - Colorer les rôles d'un programme, comme dans un patron de conception, avec `roles`.
  - Garder en vue avec un repère ce à quoi tout le parcours revient.
  - Montrer chaque état d'un calcul avec un pas à pas, et colorer ce qui change.
  - Donner à l'apprenant des fichiers à ouvrir dans son éditeur, avec `project`.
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

## Exemples, rappels et encadrés {#callouts}

**Comment faire ressortir ce qui compte dans une explication ?** Avec quatre
:term[directives]{id=directive} :

| Directive | Rôle | Combien |
|---|---|---|
| `:::example[titre]` | un :term[exemple résolu]{id=worked-example} : un cas traité pas à pas, solution visible | un par notion |
| `:::recall` | un rappel d'un terme ou d'un prérequis, juste avant d'en avoir besoin | à volonté |
| `:::note`, `:::tip`, `:::warning` | une remarque, une astuce, une erreur à éviter | à volonté |
| `:::beyond` | ce qui ne vient pas des documents, et d'où ça vient | à volonté |
| `:term[texte]{id=…}` | un mot dont la définition, tirée du :term[lexique]{id=lexicon}, s'affiche au survol | à volonté |

Pour `:term`, `{id=…}` est facultatif quand le texte est exactement le terme ou l'un de ses
alias. Chaque terme cité se déclare aussi dans `terms`, dans l'en-tête (`P005` sinon).

:::example[La notion « Créer un dépôt » de s1]
````markdown
## Créer un dépôt {#init}

:::recall
Un :term[dépôt]{id=depot} est le dossier où Git range tout l'historique d'un projet.
:::

Dans le dossier du projet, `git init` crée un dossier caché, `.git` : c'est le dépôt.

:::example[Un dépôt pour ton site]
```
cd ~/site
git init
```
Git répond `Initialized empty Git repository in /home/lea/site/.git/`.
:::

:::warning
Ne lance pas `git init` dans ton dossier personnel : Git suivrait tous tes fichiers.
:::
````

Le rappel vient avant l'explication, l'exemple après, l'avertissement à la fin. Puis vient la
question de la notion.
:::

::::exercise{#f5-a1 type=match}
Associe chaque directive à son rôle.

:::answer
`:::example` => un cas traité pas à pas, solution visible
`:::recall` => un terme ou un prérequis, juste avant d'en avoir besoin
`:::warning` => une erreur à éviter
`:term` => une définition au survol
:::

:::hint
`recall` veut dire « rappeler » ; `warning`, « avertissement ».
:::

:::hint
Une seule de ces directives s'écrit dans une phrase.
:::

:::solution
`example` montre un cas résolu, `recall` rappelle ce qu'il faut savoir, `warning` met en garde, et
`term` affiche une définition du lexique au survol.
:::
::::

::::mcq{#f5-a2}
Ta notion a déjà un `:::example`. Tu veux montrer un deuxième cas. Que fais-tu ?

- [x] Tu en fais une question, juste après l'exemple
- [ ] Tu ajoutes un second `:::example`, juste après le premier
  > Une notion n'a qu'un exemple (`P002`) : l'apprenant comprend en essayant le cas suivant.
- [ ] Tu le mets dans un `:::recall`, avant l'exemple
  > Un rappel remet en mémoire ce qui est déjà connu ; il ne montre pas un cas nouveau.

:::hint
Que fait l'apprenant juste après l'exemple d'une notion ?
:::

:::solution
**Une question.** Un seul exemple par notion ; le cas suivant, l'apprenant le résout lui-même, et
la solution de la question lui montre la méthode.
:::
::::

::::mcq{#f5-a6}
Ton parcours est construit sur les transparents de ton prof. Tu veux ajouter une analogie à toi,
que les transparents ne donnent pas. Où va-t-elle ?

- [x] Dans un `:::beyond`, qui dit qu'elle ne vient pas des transparents
- [ ] Dans l'explication, avec le reste
  > L'apprenant la prendrait pour ce que le prof a dit : ce qui vient d'ailleurs est mis à part.
- [ ] Nulle part : un parcours ne peut que répéter ses documents
  > Une analogie peut aider ; elle est simplement montrée pour ce qu'elle est.

:::hint
L'apprenant doit toujours savoir ce que le prof a dit et ce qui a été ajouté.
:::

:::solution
Chaque notion renvoie à la page sur laquelle elle s'appuie (`:pdf`) ; ce qui vient d'ailleurs, une
analogie, un fait de culture générale, une source web, va dans un `:::beyond` qui dit d'où ça vient.
:::
::::

## Documents, vidéos et liens {#media}

**Comment renvoyer vers une page du manuel, une vidéo ou une page web ?** Trois directives les
ouvrent à côté du texte. L'étiquette est la légende, ou les mots de la phrase.

| Directive | Forme | Attributs |
|---|---|---|
| `pdf` | ligne ou en ligne | `src=` un fichier de `sources/` (obligatoire), `page=N` |
| `video` | ligne | `youtube=` l'identifiant de 11 caractères **ou** `src=` un fichier vidéo de `sources/` ; `start` et `end` en secondes, `m:ss` ou `h:mm:ss` |
| `link` | ligne ou en ligne | `url=` une adresse complète, `https://…` (obligatoire) |

Une page web s'affiche dans Boussole quand son site le permet, et sinon dans une fenêtre à part.

:::example[Trois renvois dans s1]
```markdown
Le manuel le montre :pdf[à la page 32]{src=progit.pdf page=32}.

::video[Git en 100 secondes]{youtube=hwP7WQkmECE start=0:15}

::link[La documentation de git init]{url=https://git-scm.com/docs/git-init}
```

- `:pdf` est en ligne : il tient dans la phrase.
- `::video` est une ligne seule ; il commence à 15 secondes.
- `::link` est une ligne seule : une référence à lire en entier.
:::

::::mcq{#f5-a3}
Quelle ligne est valide ?

- [x] `::video[Git en 100 secondes]{youtube=hwP7WQkmECE start=0:15}`
- [ ] `:::video[Git en 100 secondes]{youtube=hwP7WQkmECE}`
  > `video` est une ligne seule : deux deux-points, pas trois.
- [ ] `::video[Git]{youtube=hwP7WQkmECE src=git.mp4}`
  > Une vidéo vient de YouTube ou d'un fichier, jamais des deux.
- [ ] `::link[La doc]{url=git-scm.com/docs}`
  > L'adresse doit être complète : `https://git-scm.com/docs`.

:::hint
Vérifie le nombre de deux-points, puis chaque attribut.
:::

:::solution
**`::video[…]{youtube=hwP7WQkmECE start=0:15}`** : une ligne, un identifiant YouTube, un début à
15 secondes.
:::
::::

::::exercise{#f5-a4 type=fill}
Complète.

Une vidéo de YouTube se donne avec l'attribut [[1]], un fichier du dossier `sources/` avec
[[2]]. Pour commencer à 2 minutes 10, on écrit `start=` suivi de [[3]].

:::answer
1: choice *youtube | url | src
2: choice *src | file | url
3: choice *2:10 | 210 | 2h10
:::

:::hint
Relis la ligne `video` du tableau.
:::

:::hint
`start` accepte des secondes, `m:ss` ou `h:mm:ss`.
:::

:::solution
`youtube=…` ou `src=…`, et `start=2:10` (ou `start=130`, en secondes). `210` voudrait dire 210
secondes, soit 3 minutes 30.
:::
::::

## Schémas et maths {#diagrams}

**Comment dessiner un schéma sans fichier image ?** Deux moyens :

- `:::graph` : des nœuds et des flèches, une ligne chacun ; Boussole le dessine et le vérifie ;
- un bloc de code `mermaid` : un organigramme ou une séquence.

| Ligne de `graph` | Sens |
|---|---|
| `a -> b` | une flèche de `a` vers `b` |
| `a -- b` | un lien sans sens |
| `a -> b : 3` | une flèche avec une étiquette |
| `a "Mon nœud"` | le nœud `a` affiché avec ce texte |
| `… !` | à la fin d'une ligne : cet élément ressort |

Le placement se choisit avec `{layout=circle}` (par défaut), `row` ou `layers` ; en cercle, un nœud relié à tous les autres se place au milieu d'eux. Au-delà de 12
nœuds, le validateur prévient (`P011`).

Les maths s'écrivent `$…$` dans une phrase et `$$…$$` sur leurs propres lignes : Git peut
nommer $2^{160}$ commits différents. Les images, en Markdown : `![légende](../assets/branches.png)`.

::::example[L'historique de s2, en graphe]
Tu écris :

```markdown
:::graph[Trois commits, du plus ancien au plus récent]{layout=row}
c1 "Ajoute README"
c2 "Ajoute index.html"
c3 "Corrige le titre" !
c1 -> c2
c2 -> c3
:::
```

Boussole dessine :

:::graph[Trois commits, du plus ancien au plus récent]{layout=row}
c1 "Ajoute README"
c2 "Ajoute index.html"
c3 "Corrige le titre" !
c1 -> c2
c2 -> c3
:::

Le `!` fait ressortir le dernier commit.
::::

::::mcq{#f5-a5}
Quelle ligne de `graph` le validateur accepte-t-il ?

- [x] `a -> b : 3`
- [ ] `a -> a`
  > Une flèche d'un nœud vers lui-même n'est pas dessinée : le validateur la refuse.
- [ ] `a => b`
  > Une flèche s'écrit `->`, un lien sans sens `--`.

:::hint
Relis le tableau des lignes de `graph`.
:::

:::solution
**`a -> b : 3`** : une flèche de `a` vers `b`, avec l'étiquette `3`.
:::
::::

## Un plan à deux axes {#planes}

**Comment montrer des états, une zone ou une droite sur deux axes ?** Avec `:::plane`. Ses deux
axes ont la même unité : un carré y reste carré, une pente de 1 monte à 45 degrés. `x=0..5` et
`y=0..5` disent ce que montre chaque axe (de 0 à 10 sinon) ; `xlabel` et `ylabel` les nomment.

| Ligne de `plane` | Sens |
|---|---|
| `A "(1, 2)" @ 1,2` | le point `A` en $x = 1$, $y = 2$, affiché avec ce texte |
| `A -> B : prendre` | une flèche de `A` vers `B`, avec une étiquette ; `A -- B` trace un segment |
| `rect 0,0 4,3 "zone"` | un rectangle plein, donné par deux coins opposés |
| `polygon 0,0 4,0 A` | un polygone plein, donné par ses coins dans l'ordre : des places ou des points |
| `line y = 1.4x + 2` | une droite ; aussi `line y = 3` ou `line x = 3` |
| `… !` | à la fin d'une ligne : cet élément ressort |

Les étiquettes sont du texte simple : écris `x₁` ou `≤` en Unicode. Un point hors des axes est
coupé du dessin, et le validateur prévient (`P017`).

::::example[Les points où $x + y \le 4$]
Tu écris :

```markdown
:::plane[Les points où $x + y \le 4$]{x=0..5 y=0..5 xlabel="x" ylabel="y"}
polygon 0,0 4,0 0,4 "x + y ≤ 4"
line y = 4 - x !
A "A (1, 2)" @ 1,2
B "B (3, 3)" @ 3,3
:::
```

Boussole dessine :

:::plane[Les points où $x + y \le 4$]{x=0..5 y=0..5 xlabel="x" ylabel="y"}
polygon 0,0 4,0 0,4 "x + y ≤ 4"
line y = 4 - x !
A "A (1, 2)" @ 1,2
B "B (3, 3)" @ 3,3
:::

Le point `A` est dans la zone, `B` au-delà de la droite qui la borde.
::::

::::mcq{#f5-a12}
Quelle ligne de `plane` le validateur accepte-t-il ?

- [x] `line y = 2x + 1`
- [ ] `A @ (1, 2)`
  > Une place s'écrit sans parenthèses : `A @ 1,2`.
- [ ] `rect 0,0 "zone"`
  > Un rectangle prend deux coins opposés : `rect 0,0 4,3`.
- [ ] `line y = x^2`
  > Une ligne de `plane` est droite : `y = a·x + b`, `y = 3` ou `x = 3`.

:::hint
Relis le tableau des lignes de `plane`.
:::

:::solution
**`line y = 2x + 1`** : la droite de pente 2 qui coupe l'axe des $y$ en 1.
:::
::::

## Code et algorithmes {#code}

**Comment montrer du code ou un algorithme ?** Deux blocs, deux usages :

- du **code** : un bloc de code avec son langage (` ```java `, ` ```python `…). Boussole le
  colore et met un bouton pour copier le code dans ton éditeur. `{numbers}` numérote les
  lignes ; `{3,5-6}` les numérote et marque les lignes 3, 5 et 6 ;
- un **algorithme** en pseudo-code : `:::algorithm[titre]`, une étape par ligne, décalée sous
  la boucle ou le test qui la contient. Boussole numérote les lignes, met en gras les mots de
  structure (*pour*, *si*, *tant que*, *retourner*…) et place à droite les commentaires écrits
  après `//`. Les maths s'écrivent `$…$`.

Si l'examen imprime le code en noir et blanc, `code_colors: false` dans `subject.yaml` retire
les couleurs du code. Les algorithmes gardent les leurs.

::::example[Un algorithme de s1]
Tu écris :

~~~markdown
:::algorithm[Publier une modification]
pour chaque fichier modifié faire
    si le fichier doit partir dans le commit alors
        git add le fichier   // il entre dans l'index
git commit -m "message"
:::
~~~

Boussole affiche :

:::algorithm[Publier une modification]
pour chaque fichier modifié faire
    si le fichier doit partir dans le commit alors
        git add le fichier   // il entre dans l'index
git commit -m "message"
:::

Une question peut alors parler de « la ligne 3 » : c'est celle du `git add`.
::::

::::mcq{#f5-a7}
Un cours décrit l'algorithme de tri par insertion, étape par étape, et une question doit
pouvoir renvoyer à l'une de ses lignes. Comment l'écrire dans une séance ?

- [x] Dans un `:::algorithm`, une étape par ligne, décalée sous sa boucle
- [ ] Dans un bloc de code ` ```python `
  > Un bloc de code sert au code d'un vrai langage. Le pseudo-code va dans `algorithm`, qui met en gras les mots de structure.
- [ ] Dans un paragraphe, les étapes séparées par des virgules
  > Un paragraphe n'a pas de lignes numérotées : la question ne pourrait renvoyer à aucune étape.

:::hint
Lequel des trois numérote les lignes et lit les mots « pour », « si », « retourner » ?
:::

:::solution
**Un `:::algorithm`** : une étape par ligne, l'indentation montre ce que la boucle contient, et
les lignes sont numérotées.
:::
::::

## Des rôles dans le code {#roles}

**Comment montrer qui fait quoi dans un programme ?** Dans un patron de conception, chaque
partie joue un rôle : le contexte, l'état, les états concrets. `roles` donne une couleur à
chaque rôle :

- après le langage, `{roles="…"}`, la valeur entre guillemets droits ;
- les rôles séparés par `;`, chacun `Nom du rôle=Identifiant, Autre` ;
- chaque rôle prend une couleur, dans l'ordre, et une légende au-dessus du code le nomme.

Chaque identifiant listé prend la couleur de son rôle : classe, interface, variable ou méthode.
Les chaînes et les commentaires restent tels quels. Dans le texte, `:role[Etat]` écrit `Etat`
dans sa couleur. Les couleurs restent avec `code_colors: false` : elles servent à apprendre la
structure.

::::example[Le patron État]
Tu écris :

~~~markdown
```java {roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"}
class Porte {
    private Etat etat = new Fermee();
    void pousser() { etat = etat.suivant(); }
}
interface Etat { Etat suivant(); }
class Ouverte implements Etat { public Etat suivant() { return new Fermee(); } }
class Fermee implements Etat { public Etat suivant() { return new Ouverte(); } }
```
~~~

Boussole affiche :

```java {roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"}
class Porte {
    private Etat etat = new Fermee();
    void pousser() { etat = etat.suivant(); }
}
interface Etat { Etat suivant(); }
class Ouverte implements Etat { public Etat suivant() { return new Fermee(); } }
class Fermee implements Etat { public Etat suivant() { return new Ouverte(); } }
```

La :role[Porte] ne teste jamais l'état où elle est : elle confie le travail à son :role[Etat].
::::

::::mcq{#f5-a11}
Un bloc de code a `roles="Contexte=Porte; État=Etat, Ouverte"`. Quelle couleur prend `Ouverte`
dans le code ?

- [x] La couleur du rôle État, la deuxième
- [ ] La couleur du rôle Contexte, la première
  > `Ouverte` vient après le `;` : il fait partie du groupe d'État.
- [ ] Une couleur à lui, la troisième
  > Une couleur va à un rôle, pas à un identifiant : `Etat` et `Ouverte` partagent la leur.

:::hint
Le `;` sépare les rôles ; la virgule sépare les identifiants d'un même rôle.
:::

:::solution
**La couleur d'État** : `Etat, Ouverte` forment un groupe, donc les deux prennent la deuxième
couleur.
:::
::::

## Repères {#landmarks}

**Et si tout le parcours revient sans cesse à la même chose ?** Un exemple fil rouge, le
programme d'un cours, un tableau de valeurs : l'apprenant ne devrait pas remonter pour le
retrouver. Écris-le une fois dans un `:::landmark`, avec un identifiant et un titre :

~~~markdown
:::landmark[Les commandes de s1]{#commands-s1}
| Commande | Ce qu'elle fait |
|---|---|
| `git init` | crée le dépôt |
| `git add` | met un changement dans l'index |
| `git commit` | enregistre l'index |
:::
~~~

Boussole le montre là où il est écrit, puis le garde en vue dans le panneau *Repères*, à côté des
étapes. Une séance suivante qui s'en sert le liste dans son en-tête, `landmarks: [commands-s1]`,
et ses questions n'ont plus à le recopier. Un ou deux par parcours : seulement ce à quoi
l'apprenant revient sans cesse.

L'apprenant peut épingler tout le reste lui-même : chaque exemple, schéma, algorithme, formule
mise à part et tableau a un bouton qui le garde en vue dans toutes les séances du parcours.

:::landmark[Les commandes de s1]{#commands-s1}
| Commande | Ce qu'elle fait |
|---|---|
| `git init` | crée le dépôt |
| `git add` | met un changement dans l'index |
| `git commit` | enregistre l'index |
:::

::::mcq{#f5-a8}
Dans un parcours de recherche opérationnelle, presque toutes les questions du chapitre 2
travaillent sur le même programme linéaire. Comment éviter à l'apprenant de remonter pour le
retrouver ?

- [x] Un `:::landmark` là où il apparaît d'abord, puis `landmarks:` dans les séances suivantes
- [ ] Un `:::recall` qui contient le programme, au début de chaque notion suivante
  > Un rappel se lit une fois, puis défile avec le texte : le programme n'est plus en vue pendant les questions.
- [ ] Un second `:::example` qui contient le programme, dans chaque notion qui s'en sert
  > Une notion n'a qu'un exemple (`P002`), et le programme défilerait quand même avec le texte.
- [ ] Le programme recopié dans l'énoncé de chaque question qui en a besoin
  > Ça marche, mais l'apprenant lit vingt fois le même programme ; un repère reste en vue une fois pour toutes.

:::hint
Lequel des quatre reste en vue pendant que l'apprenant passe d'une étape à l'autre ?
:::

:::solution
**Un `:::landmark`**, écrit une fois là où le programme apparaît d'abord. Chaque séance suivante
le liste dans `landmarks:`, et Boussole le garde en vue à côté des étapes : les questions ne le
recopient plus.
:::
::::

## Pas à pas {#walkthroughs}

**Et si l'explication passe d'un état à un autre ?** Un tableau avant et après un pivot, un
fichier qui passe du répertoire de travail à l'index puis au dépôt : si le texte ne montre que le
premier et le dernier état, l'apprenant doit deviner ce qui s'est passé entre les deux. Un
`::::walkthrough` montre chaque état dans son propre `:::stage`, dont le titre nomme le geste qui
y mène. L'apprenant voit la liste des gestes, avance avec *Après* et revient avec *Avant* pour
comparer.

Le titre d'une étape nomme le geste, sans numéro : Boussole numérote les étapes lui-même.

Un pas à pas se met aussi dans la `:::solution` d'un exercice : la correction déroule la
résolution geste par geste (un algorithme jusqu'au bout, une preuve ligne par ligne), et
l'apprenant s'arrête au geste qu'il a manqué.

Pour montrer ce qui change, colore-le avec `:mark`, le plus souvent dans une case de tableau :

| Marque | Pour | Couleur |
|---|---|---|
| `:mark[2]{as=pivot}` | le pivot | :mark[encadré]{as=pivot} |
| `:mark[T^y]{as=out}` | ce qui sort ou ce qu'on barre | :mark[barré]{as=out} |
| `:mark[x_1]{as=in}` | ce qui entre ou ce qui est nouveau | :mark[vert]{as=in} |
| `:mark[t]{as=focus}` | là où regarder | :mark[bleu]{as=focus} |

~~~markdown
::::walkthrough[Enregistrer un changement avec git]
:::stage[Le fichier est modifié]
| Fichier | Répertoire de travail | Index | Dernier commit |
|---|---|---|---|
| `notes.md` | :mark[nouveau]{as=focus} | ancien | ancien |
:::

:::stage[git add notes.md]
`git add` copie la version du répertoire de travail dans l'index.

| Fichier | Répertoire de travail | Index | Dernier commit |
|---|---|---|---|
| `notes.md` | nouveau | :mark[nouveau]{as=in} | ancien |
:::
::::
~~~

Un `:::stage` par geste, jamais deux gestes d'un coup, et l'état entier à chaque fois : le
tableau complet, pas seulement les cases qui changent. Un graphe ou un plan de l'étape s'affiche
toujours en premier, au-dessus de ses phrases, où qu'il soit écrit, et les nœuds d'un graphe
restent où le premier graphe les a placés. Un tableau s'affiche toujours en dernier, sous les
phrases : on lit le geste, puis on le vérifie dans les cases. Voici ce que voit l'apprenant :

::::walkthrough[Enregistrer un changement avec git]
:::stage[Le fichier est modifié]
| Fichier | Répertoire de travail | Index | Dernier commit |
|---|---|---|---|
| `notes.md` | :mark[nouveau]{as=focus} | ancien | ancien |
:::

:::stage[git add notes.md]
`git add` copie la version du répertoire de travail dans l'index.

| Fichier | Répertoire de travail | Index | Dernier commit |
|---|---|---|---|
| `notes.md` | nouveau | :mark[nouveau]{as=in} | ancien |
:::

:::stage[git commit]
`git commit` enregistre l'index : le dernier commit reçoit la nouvelle version.

| Fichier | Répertoire de travail | Index | Dernier commit |
|---|---|---|---|
| `notes.md` | nouveau | nouveau | :mark[nouveau]{as=in} |
:::
::::

::::mcq{#f5-a9}
Ton explication d'un pivot du simplexe montre le tableau avant, puis le tableau après, avec
« on obtient ». L'apprenant ne voit pas comment on passe de l'un à l'autre. Que changes-tu ?

- [x] Un `::::walkthrough`, avec un `:::stage` par geste
- [ ] Un second `:::example`, avec un autre pivot
  > Un autre exemple aurait le même trou entre ses deux tableaux, et une notion n'a qu'un exemple (`P002`).
- [ ] Un `:::tip`, avec la règle du pivot
  > La règle dit comment calculer, mais l'apprenant ne voit toujours pas les états entre les deux tableaux.
- [ ] Un `:::landmark`, avec les deux tableaux
  > Un repère garde un contenu en vue ; il ne montre pas ce qui se passe entre les deux tableaux.

:::hint
Qu'est-ce qui manque à l'apprenant : la règle, ou les états entre les deux tableaux ?
:::

:::solution
**Un `::::walkthrough`.** Il montre chaque état intermédiaire dans son propre `:::stage`, avec le
geste qui y mène, et `:mark` colore ce qui change : le pivot, ce qui sort, ce qui entre.
L'apprenant peut revenir à l'état d'avant pour comparer.
:::
::::

## Des fichiers pour ton éditeur {#projects}

**Et si l'exercice se fait hors de Boussole ?** Un modèle à compléter, un programme à corriger,
les données d'un TP : l'apprenant travaille dans son propre éditeur. Mets les fichiers de départ
dans un dossier de `cursus/projects/`, et pointe vers lui avec `::project` :

```
cursus/projects/atelier/
├── atelier.mod
└── atelier.dat
```

```markdown
::project[L'atelier, à compléter puis à lancer]{folder=atelier}
```

L'étape affiche l'étiquette et une commande à copier, `boussole project <parcours> atelier`.
Tapée dans un terminal, elle copie le dossier chez l'apprenant, une seule fois, et dit où il
est. Boussole n'ouvre rien : l'apprenant ouvre le dossier dans son éditeur. Relancée, la commande
garde sa copie, et ses changements avec. La correction reste dans la séance, dans une
`:::solution`.

:::example[Un parcours à réparer]
Ce parcours te donne un petit parcours sur git, dont le QCM n'a pas de bonne réponse cochée :

::project[Un parcours à réparer dans ton éditeur]{folder=premier-parcours}

1. Copie la commande et tape-la dans un terminal : elle affiche le dossier et ses fichiers.
2. Ouvre `cursus/01-git/s1-creer-un-depot.md` dans ton éditeur.
3. Dans ce dossier, `boussole validate .` signale `F022` : coche la bonne réponse avec `[x]`, et
   relance-le jusqu'à `no problem`.
:::

::::mcq{#f5-a10}
Un exercice demande de corriger un programme Python dans l'éditeur de l'apprenant. Où va le programme de départ ?

- [x] Dans un dossier de `cursus/projects/`, donné avec `::project`
- [ ] Dans `sources/`, avec les documents du cours
  > `sources/` garde les documents de l'apprenant, que Boussole ne modifie jamais ; les fichiers d'un exercice sont écrits par l'agent.
- [ ] Dans un bloc de code de la séance, à recopier à la main
  > Possible pour quelques lignes ; pour plusieurs fichiers, `::project` les donne d'un coup, sans faute de recopie.
- [ ] Dans la `:::solution`, pour qu'il apparaisse après la réponse
  > La solution montre la correction ; le programme de départ, il le faut avant.

:::hint
Relis où l'arbre du dossier ci-dessus range les fichiers d'un projet.
:::

:::solution
**Dans `cursus/projects/<dossier>/`**, avec `::project[…]{folder=<dossier>}` dans la séance.
`boussole project` copie ce dossier chez l'apprenant ; la correction reste dans la séance.
:::
::::

:::::checkpoint
::::exercise{#f5-c1 type=match}
Associe chaque besoin à sa directive.

:::answer
Montrer un cas résolu en entier => example
Montrer chaque état d'un calcul, un à la fois => walkthrough
Ouvrir une page du manuel => pdf
Citer une page web => link
Donner des fichiers à ouvrir dans son éditeur => project
Dessiner un petit réseau => graph
Écrire un algorithme en pseudo-code => algorithm
:::

:::hint
Les noms de directives sont des mots anglais : « exemple », « lien », « graphe »…
:::

:::solution
`example` pour un cas résolu, `walkthrough` pour les états d'un calcul un à un, `pdf` pour un document de `sources/`, `link` pour une page web, `project` pour des fichiers à ouvrir dans son éditeur,
`graph` pour un schéma de quelques nœuds, `algorithm` pour du pseudo-code.
:::
::::
:::::
