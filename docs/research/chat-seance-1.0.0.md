# Chat dans la séance : prévu pour 1.0.0

**État : en cours d'implémentation (7 décembre 2026).** Le serveur d'une première version réduite
est fait (voir *Ce qui est construit*) ; l'interface se construit en parallèle contre le même
contrat d'API. Ce qui est marqué *Décidé* a été validé par le mainteneur ; les *Questions
ouvertes* restent à trancher. Un agent qui reprend ce sujet lit cette note et `ARCHITECTURE.md`
(§2 *The Aside*, §6, §8), résume où on en est, et demande avant d'aller plus loin.

## Ce qui est construit (version 1.0 réduite)

Le nom : *Aparté* en français, *Aside* en anglais.

- **Cœur** (`boussole-core`, `learn.assistant`) : `AskAssistant`, `ReadAssistant`,
  `ChangeAssistantSettings` ; les ports `LanguageModel` et `AssistantSettingsRepository`.
  - Contexte, partie stable d'abord (pour le cache des fournisseurs) : consignes de conduite,
    sous-ensemble du format, la séance (but, une ligne par étape, chaque question avec la
    première réponse de l'apprenant ou « pas encore répondue »), puis l'étape à l'écran en entier.
    Environ 1 000 à 3 000 tokens sur une séance d'exemple, bien sous la cible de 12 000.
  - `SessionScreens` découpe la séance en étapes exactement comme le lecteur
    (`session-screens.ts`) : l'index envoyé par l'interface (0 = le but) désigne l'étape vue.
  - Pas de spoiler : une question non répondue dans cette séance arrive sans réponse, sans le
    retour des choix ni la solution, avec seulement les coups de pouce déjà montrés. Dans un
    examen blanc non terminé, aucune question ne compte comme répondue.
  - Sortie : texte (maths, code), pas à pas (`walkthrough`), et au plus un QCM de renforcement,
    écrit comme un `::::mcq{#practice}` du format (le même parser le lit, il porte sa solution).
    Lue par `SessionBodyParser` ; sur une erreur, les messages sont renvoyés une fois au modèle ;
    encore fausse, la réponse est montrée comme texte brut. Le validateur de cours entier ne
    sert pas : il demande une piste entière (identifiants uniques, lexique), le parser suffit.
  - Boucle de renforcement : après une réponse fausse à un QCM de renforcement, le modèle nomme
    la confusion en une phrase (« Tu sembles avoir confondu … avec … »), réexplique ce point
    seulement, puis pose un nouveau QCM sur le même point, jusqu'à la bonne réponse ; après une
    bonne réponse et une demande de vérification, il pose une seule question sous un autre angle.
    Une réponse qui oublie le QCM attendu repasse par la correction.
  - Historique : les 8 derniers échanges ; chaque réponse revient comme le texte brut du modèle,
    son QCM compris.
  - Limites : `max_output_tokens` (4 000, raisonnement compris) par réponse, `daily_token_limit` (100 000) par jour,
    tous les parcours ensemble ; une fois atteinte, le modèle n'est pas appelé. Seuls les tokens
    du jour sont gardés (table `assistant_usage`, migration V6) : ni questions, ni réponses, ni
    QCM. Un pas à pas demande `strong_model` quand il est réglé.
- **Adaptateurs** : un seul client, compatible OpenAI (`POST {baseUrl}/chat/completions`,
  streamé, 60 s de silence au plus), avec les fournisseurs `openrouter`, `opencode-zen`, `ollama`, `lmstudio` et
  `custom`. Réglages dans la section `assistant:` de `config.yaml`, que l'interface réécrit (elle
  seule) ; la clé dans `assistant-key` (600) à côté, ou `BOUSSOLE_ASSISTANT_KEY` qui l'emporte.
- **Serveur** : `GET /api/assistant`, `PUT /api/assistant/settings`,
  `POST /api/subjects/{subject}/sessions/{session}/assistant` ; 409 `not_configured`, 502
  `provider`. La clé ne part jamais vers le navigateur (`hasKey`).
- **Streaming (fait)** : le même `POST` avec `Accept: text/event-stream` répond en événements
  (`phase` lecture, rédaction, vérification, correction ; `progress` avec les tokens écrits ; puis
  `answer`, le même JSON, ou `error`). Le client demande `"stream": true` et l'usage en fin de
  flux ; sans usage, les tokens sont estimés (4 caractères par token). Un fournisseur qui répond
  d'un bloc est lu d'un bloc ; un refus (400, 422) est redemandé sans streaming. L'interface
  anime l'attente (glyphe, verbe de la phase, secondes, tokens) et fait apparaître la réponse en
  fondu ; le texte n'est pas affiché mot à mot, puisqu'il doit d'abord passer le validateur.

## Ce qui reste

- L'OAuth PKCE d'OpenRouter (« Connecter », sans clé à copier).
- Un client Anthropic natif, pour que le cache de prompt marche vraiment avec Claude.
- Les outils à la demande (`read_step`, `read_session`, `search_track`) : aujourd'hui le reste de
  la séance n'est qu'un plan d'une ligne par étape.
- Le routage vers le modèle fort ne se fait que sur la demande explicite d'un pas à pas ; un
  choix automatique (selon la question) reste à décider.
- Les réponses exactes de l'apprenant ne sont pas connues du serveur (seuls le verdict et les
  étoiles sont gardés) : le modèle voit l'issue de chaque question, pas ce qui a été répondu.
- Le guide `getting-started` (en et fr) et le `README.md`, une fois l'interface faite.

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

- L'historique du chat : effacé à chaque étape, gardé pour la séance, ou gardé et réduit ? (En 1.0,
  c'est l'interface qui le garde ; le serveur n'en lit que les 8 derniers échanges.)
- L'afficheur de tokens : par question, par séance, par jour ? Une limite que l'apprenant fixe
  lui-même (en tokens ou en argent) qui bloque le chat une fois atteinte ? (En 1.0 : par réponse
  et par jour, une limite en tokens par jour que l'apprenant règle.)
- Les QCM de renforcement : gardés quelque part (pour une révision express plus tard) ou jetés ?
  (En 1.0 : jetés, rien n'est gardé.)
- Un serveur MCP (`boussole mcp`) qui expose les mêmes outils à un agent externe (Claude Code
  avec un abonnement, OpenCode…) : proposé en plus, pas retenu comme voie principale ; à garder
  ou non ?
- Le nom dans l'interface (en / fr) et sa place dans le vocabulaire produit. (Retenu : *Aside* /
  *Aparté* ; à ajouter au tableau du vocabulaire d'`AGENTS.md`.)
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
