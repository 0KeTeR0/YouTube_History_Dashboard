# CLAUDE.md — consignes pour les sessions Claude Code

## Projet

**YouTube History Dashboard** (YT-HD, surnom **YoHiDa**) : un tableau de bord **local**, sous Windows et dans
Chrome, pour explorer mon historique YouTube : chiffres clés, le temps (calendrier, timeline, heures), les
chaînes et ma relation avec elles (badges, histoires), les vidéos, une rétrospective par année, les thèmes et
les langues.

La source est la **sauvegarde quotidienne de mon extension YT-Historian** (`*.yth-backup.json.gz` dans
`Téléchargements\YT-Historian\`), lue telle quelle et jamais modifiée. Une préparation en Node en tire
`data/dataset.json`, que l'interface charge et explore. La YouTube Data API complète ce qui manque (vues,
abonnés, catégories), avec un cache disque.

Ce dépôt (`0KeTeR0/YouTube_History_Dashboard`, **public**) a d'abord porté un prototype React abandonné, étiqueté
`v0-prototype` : rien n'en est repris.

**Avant de coder, lire** :

1. `docs/01-ARCHITECTURE.md` : intention, architecture, couche de requêtes, **vocabulaire** (§3), **journal des
   décisions** (§4), garde-fous (§5), contrats (§6).
2. `docs/02-PHASES.md` : ta phase, son contenu, ses critères d'acceptation ; et sa consigne dans `docs/prompts/`.
3. La fin de `docs/03-JOURNAL.md` : ce que les sessions précédentes ont fait, rencontré, laissé ouvert.
4. `docs/04-SOURCES.md` (la sauvegarde, ses limites, le code à recopier de YT-Historian) et, pour les figures,
   la section concernée de `docs/05-CATALOGUE.md`.

Ne pas remettre en cause une décision consignée sans me la proposer explicitement.

`CADRAGE.md`, `FONCTIONNALITES.md`, `analyses/` et `briefs/`, à la racine, sont mes notes de cadrage locales :
elles contiennent mes chiffres et des noms de chaînes, et restent **hors de git** (D-25). `docs/` fait foi ; ne
recopie rien de ces notes dans le dépôt.

## Stack

Node.js 26 (préparation des données, outils) · npm · TypeScript 7 `strict` · Vite 8 · Preact 11 ·
`@preact/signals` 2 · Apache ECharts 6 · CSS natif (Chrome seulement) · zod 4 · Vitest 5 · Biome 2.
Dépendances d'exécution : `preact`, `@preact/signals`, `echarts`, `zod`, et rien d'autre sans décision (D-05).
Toute nouvelle dépendance, même de développement, se justifie par une décision du journal (01 §4).

## Commandes

Tenir cette liste à jour.

```
npm install
npm start              prépare data/dataset.json si une source a changé, build l'interface si ses sources ont
                       changé, sert dist/ et le dataset sur localhost:4173 et ouvre Chrome (-- --backup <f>,
                       -- --force, -- --no-api, -- --no-open, -- --port <n>)
npm run ingest         prépare data/dataset.json depuis la dernière sauvegarde ; avec une clé dans .env,
                       demande d'abord à la Data API les vidéos et chaînes absentes du cache (budget du jour) ;
                       rien n'est réécrit si rien n'a changé (-- --backup <fichier>, -- --force, -- --no-api :
                       aucun appel, le rapport dit ce qui reste à demander)
npm run verify         recalcul indépendant des chiffres clés depuis la sauvegarde brute : « écart nul »
                       attendu (-- --details pour les chiffres, -- --backup <fichier>)
npm run dev            serveur de développement de l'interface (localhost seulement, sert aussi le dataset)
npm run build          build de l'interface dans dist/ (sans aucune donnée, D-20)
npm run preview        sert dist/ et le dataset sur localhost
npm test               npm run typecheck      npm run lint   (npm run lint:fix : corrige et formate)
```

## Règles

- **Windows d'abord** : chemins via `node:path` (dossier de la sauvegarde : `os.homedir()` + `Downloads`, que
  l'Explorateur affiche « Téléchargements »), scripts npm multiplateformes (pas de `rm -rf`, `cp`, `VAR=x cmd` ;
  écrire un script Node), fins de ligne LF (`.gitattributes`), sauf `.cmd`/`.ps1` en CRLF.
- **Dépôt public, données personnelles** (01 §5.1, D-25) : ne jamais commiter `data/`, `private/`, une
  sauvegarde, un export Takeout, `.env`, ni mes notes de cadrage. Ni dans le code, ni dans les tests, ni dans
  `docs/`, ni dans un message de commit : **aucun chiffre de mon historique, aucun titre, nom de chaîne ou
  identifiant réel**. Le journal écrit « écart nul », pas les comptes. Mesures et constats chiffrés sur mes
  données : dans `private/` (ignoré par git). Fixtures de test **synthétiques**.
- **Sources en lecture seule** (01 §5.4) : le dossier des sauvegardes, le dépôt YT-Historian
  (`%USERPROFILE%\Desktop\Vrac_\YT-Historian_v2`), mon extension quotidienne
  (`%USERPROFILE%\Desktop\Vrac_\YT-Historian-extension`) et l'ancien clone
  (`%USERPROFILE%\Desktop\YouTube_History_Dashboard`) : on les lit, on n'y écrit jamais. On **recopie** le code
  utile de YT-Historian, on ne l'importe pas (D-26).
- **Clé de la YouTube Data API** (01 §5.2, D-29) : dans `.env` (`YOUTUBE_API_KEY`), lue par Node seulement,
  jamais préfixée `VITE_` (elle n'arrive jamais dans le navigateur). Jamais dans un commit, le dataset, le
  cache, un journal, un message d'erreur ni la conversation. Lecture seule (pas d'OAuth). **Une session ne lance
  aucun appel qui dépense du quota sans mon accord** (01 §5.3, D-78) : elle lance toujours `npm start -- --no-api`
  et `npm run ingest -- --no-api` (le serveur de dev, `npm run dev`, n'appelle jamais l'API), et ne lit ni
  n'affiche `.env` ; les tests n'appellent jamais l'API.
- **Qualité** : pas de `any` non justifié ; **validation zod à chaque frontière** (sauvegarde lue, dataset écrit
  et chargé, réglages du `localStorage`, réponses et cache de l'API, export Takeout) ; toute logique métier a des
  tests ; pas d'analyse de date dans les boucles de calcul de l'interface (champs précalculés, D-19).
- **Contrats** (sauvegarde consommée, dataset, réglages, cache de l'API) : ne changent qu'avec la mise à jour
  de 01 §6 dans le même commit ; le format du dataset est versionné.
- **Code exécuté par Node** (`src/core`, `src/ingest`, `src/serve`, `tools/`) : imports relatifs avec l'extension `.ts`,
  syntaxe TypeScript effaçable seulement (ni `enum`, ni propriétés de paramètre) : Node 26 l'exécute sans
  compilation (D-27).
- **Git** : une branche par phase (`feat/p0-donnees`, `fix/…`) ; commits Conventional Commits en anglais ;
  fusion dans `main` en fin de phase quand `npm test`, `npm run typecheck`, `npm run lint` et `npm run build`
  sont verts. Jamais de réécriture de l'historique de `main` ni de `push --force`. **Pousser sur GitHub
  seulement avec mon accord** (dépôt public, D-32).
- Pas de sous-agents ni de revue multi-agents sans mon accord explicite.
- En cas de doute sur un choix produit, ou d'hypothèse invalidée : **s'arrêter et me demander**.

## Documentation : obligatoire avant de terminer une session

Toujours sans donnée personnelle (règle ci-dessus).

1. **`docs/03-JOURNAL.md`** : une entrée datée (phase, branche, commits) avec : ce qui a été fait ; les
   **problèmes rencontrés** et comment ils ont été résolus ou contournés ; les **décisions prises** (renvoi aux
   D-xx) ; ce qui n'a **pas été vérifié en réel** ; les points ouverts pour la suite.
2. **`docs/01-ARCHITECTURE.md`** : chaque décision structurante au journal (§4, numérotée à la suite) ;
   architecture (§2), vocabulaire (§3) et contrats (§6) à jour.
3. **`docs/02-PHASES.md`** : critères d'acceptation cochés, statut de la phase.
4. **`README.md`** si l'usage change (installation, utilisation, dépannage) ; la liste des commandes ci-dessus.
5. Un court bilan pour moi : fait, pas fait, à décider.

## Langues

Docs et textes d'interface en français ; code, identifiants, commentaires et messages de commit en anglais.
