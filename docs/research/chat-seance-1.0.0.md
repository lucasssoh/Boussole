# Chat dans la séance : prévu pour 1.0.0

**État : brainstorming terminé le 7 décembre 2026. Rien n'est codé.** Ce qui est marqué *Décidé*
a été validé par le mainteneur ; les *Questions ouvertes* restent à trancher avant ou pendant
l'implémentation. Un agent qui reprend ce sujet lit cette note, résume où on en est, et demande
s'il faut commencer l'implémentation : il ne la commence pas de lui-même.

## Le problème

Pendant une séance, pour poser une question rapide sur l'étape en cours, l'apprenant ouvre un
autre onglet (ou un terminal) et fait des captures d'écran pour donner le contexte à un agent.
Ça casse le mode focus et ça coûte du temps à chaque question.

## Décidé

- **Le chat est dans la séance**, pas dans un autre onglet ni dans un terminal : c'est tout
  l'intérêt, pousser le mode focus jusqu'au bout.
- **Le chat et le panneau de droite (documents, repères) ne sont jamais ouverts en même temps.**
  Ouvrir l'un ferme l'autre.
- **Il connaît le contexte de la séance, sans plus** : l'étape affichée, les réponses données,
  le reste de la séance à la demande. Pas tout le parcours d'office.
- **Un très bon harnais, comme le reste** : c'est lui qui fait la précision, plus que le modèle.
- **Jamais de digression** : le chat ne digresse pas et ne fait pas digresser la séance. Chaque
  réponse sert l'étape en cours ; une question hors sujet est ramenée à la séance en une phrase,
  sans s'y étendre.
- **Extrêmement pédagogue, intuitif par défaut** : il rend ce que l'apprenant réclame, sous la
  forme la plus intuitive (une image mentale, un exemple concret, un petit pas à pas) avant le
  formalisme, avec le vocabulaire du cours.
- **Il peut écrire des blocs dans le chat** : texte, maths, code, petits pas à pas, avec les
  composants de bloc existants.
- **Il peut poser des QCM de renforcement sans points** : ils ne comptent ni dans les points, ni
  dans les étoiles, ni dans la progression (voir la règle « seules les bonnes réponses comptent »).
- **N'importe quel modèle** : gratuit (Big Pickle via OpenCode Zen, modèles `:free` d'OpenRouter),
  local (Ollama, LM Studio) ou payant (Claude Sonnet, etc.) pour qui veut y mettre ses tokens.
- **Configuration classique** : par clé d'API ou par OAuth2.
- **Un afficheur de limite et de consommation des tokens** dans le chat.
- **Les textes de l'interface suivent la fiche `~/code/ai-skills/redaction/microcopie`** (pas de
  justification ni de tuyauterie à l'écran, pas d'abréviations). Maquette validée le 7 décembre :
  https://claude.ai/artifact/R5WXFhmsAVYFpZ72x8aQEm (nom proposé : *Aparté*, touche **Q**).

## Le harnais proposé

0. **Les consignes de conduite, rappelées à chaque appel** (dans le préfixe en cache, donc sans
   surcoût) : ne jamais digresser ni faire digresser la séance ; être extrêmement pédagogue ;
   rendre d'abord ce que l'apprenant demande, de la façon la plus intuitive, puis le formalisme
   s'il le faut ; garder le vocabulaire du cours ; répondre court, l'apprenant est en séance.
1. **Contexte serré, mis en cache** (environ 5 000 à 12 000 tokens) : texte entier de l'étape
   affichée, réponses de l'apprenant et leurs corrections, plan du reste de la séance. Le reste
   par outils à la demande : `read_step`, `read_session`, `search_track`. Le préfixe stable
   (consignes, sous-ensemble du format, séance) se met en cache : les questions suivantes coûtent
   surtout de la lecture de cache.
2. **Pas de spoiler** : tant qu'une question de la séance n'a pas de réponse, sa solution est
   retirée du contexte ; le chat ne peut donner qu'un coup de pouce. Sans ça, le « du premier
   coup » ne veut plus rien dire.
3. **Sortie dans le format de Boussole** : le modèle écrit un sous-ensemble du format (texte,
   maths, code, pas à pas, QCM). Le serveur passe la réponse dans le parser et le validateur
   existants ; sur un diagnostic, le message (qui dit déjà quoi écrire à la place) est renvoyé
   une fois au modèle pour qu'il corrige.
4. **Limites** : taille maximale d'une réponse, historique limité à l'étape (à confirmer, voir
   plus bas), budget de tokens affiché.
5. **L'étape affichée** : l'interface signale au serveur l'étape à l'écran à chaque changement ;
   c'est la seule information qui manque aujourd'hui.

## Fournisseurs et configuration proposés

- **Deux clients** : un client compatible OpenAI (OpenRouter, OpenCode Zen, Ollama, LM Studio,
  Mistral, Groq…) et un client Anthropic natif (pour que le cache de prompt marche vraiment).
- **Le serveur appelle le modèle, jamais le navigateur** : la clé ne quitte pas la machine, ce
  qui compte pour l'accès depuis un téléphone (clés d'appareil).
- **Clé** : fournisseur et modèle dans `config.yaml` ; la clé dans un fichier à part (droits 600)
  ou une variable d'environnement, jamais en clair dans `config.yaml`.
- **OAuth2** : OpenRouter propose un OAuth PKCE (l'apprenant clique « Connecter », paie sur son
  compte, a accès aux modèles gratuits) : l'option la plus simple pour un débutant.
  L'abonnement Claude (Pro/Max) par OAuth dans une application tierce : à ma connaissance
  interdit par les conditions d'Anthropic, **à revérifier** ; Claude dans Boussole passerait
  alors par une clé d'API.
- **Données** : les modèles gratuits gardent souvent les prompts, parfois pour l'entraînement ;
  le cours et les réponses de l'apprenant sortent de la machine. Le dire une fois, clairement, au
  choix du fournisseur. Ollama en local : seule option gratuite et privée.
- **Précision** : le validateur garantit la forme, pas la justesse. Un petit modèle suffit pour
  « que veut dire ce symbole ? », pas forcément pour un pas à pas sur une preuve. Piste : un
  modèle rapide par défaut et un modèle fort pour les pas à pas.

## Questions ouvertes

- L'historique du chat : effacé à chaque étape, gardé pour la séance, ou gardé et réduit ?
- L'afficheur de tokens : par question, par séance, par jour ? Une limite que l'apprenant fixe
  lui-même (en tokens ou en argent) qui bloque le chat une fois atteinte ?
- Les QCM de renforcement : gardés quelque part (pour une révision express plus tard) ou jetés ?
- Un serveur MCP (`boussole mcp`) qui expose les mêmes outils à un agent externe (Claude Code
  avec un abonnement, OpenCode…) : proposé en plus, pas retenu comme voie principale ; à garder
  ou non ?
- Le nom dans l'interface (en / fr) et sa place dans le vocabulaire produit.
- Le raccourci clavier pour ouvrir le chat (la lettre ne doit pas déjà servir dans une étape).

## Ce que l'implémentation touchera (recettes d'`AGENTS.md`)

- `boussole-core` : cas d'usage du chat (contexte de l'étape, règle anti-spoiler, QCM sans
  points), port vers le fournisseur de modèle ; `LearningConfiguration`.
- `boussole-adapters` : les deux clients (streaming), la lecture de la clé, l'OAuth OpenRouter ;
  `BoussoleConfig` et `ARCHITECTURE.md` §8 pour les nouvelles clés de `config.yaml`.
- `boussole-server` : le contrôleur du chat (streaming), l'étape affichée, la consommation.
- `web/` : le panneau du chat (exclusif avec le panneau de droite), l'afficheur de tokens, les
  textes dans `en.ts` et `fr.ts`, Jour et Nuit, largeur téléphone ; `core/api.ts`.
- Tests à chaque couche (`LearningTest`, `ServerApiTest`, Vitest), `ARCHITECTURE.md` §6,
  diagrammes `50-core-learn`, `60-adapters`, `70-server`, `80-web` (puis `render.sh`).
- Le guide `getting-started` (en et fr), `README.md`, `CHANGELOG.md`.
