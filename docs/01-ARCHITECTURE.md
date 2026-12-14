# 01 — Architecture de YouTube History Dashboard

> Décisions prises le 07/12/2026 en session d'orchestration, à partir du cadrage du 04 au 07/12 (notes locales
> hors de git). Ce document est la référence : intention (§1), architecture et couche de requêtes (§2),
> vocabulaire (§3), journal des décisions (§4), garde-fous (§5), contrats (§6), organisation (§7). En cas d'écart
> avec le code, le code fait foi, puis le journal des décisions ; corriger l'écart dans la même session.
> **Dépôt public** : rien ici ne décrit mes données en chiffres ni en noms (D-25).

## 1. Intention

YouTube ne montre son historique que comme une longue liste. YT-Historian, mon extension, le collecte déjà
chaque jour, propre et enrichi, et en fait une sauvegarde. **YT-HD en fait un tableau de bord** : voir d'un coup
d'œil ce que je regarde, quand, combien de temps, et ma relation avec chaque chaîne.

| Partie | Contenu (sections de `05-CATALOGUE.md`) |
|---|---|
| Barre latérale | Réglages et filtres globaux, visibles en permanence avec une pastille par filtre actif (§1) |
| Navigation commune | Clic pour détailler sur tout élément d'une figure, listes triables et filtrables, fiches chaîne et vidéo, recherche, liens vers YouTube (§2) |
| Vue d'ensemble | Nuage des logos, chiffres clés, moyennes, jour le plus actif (§3) |
| Le temps | Calendrier, timeline zoomable, heures et jours, séances, séries, course des chaînes (§4) |
| Les chaînes | Listes, classements, découvertes, rétention, concentration (§5) |
| Ma relation avec les chaînes | Badges, histoires, fidélité, ères, durée de vie, chemins de découverte (§6) |
| Les vidéos | Plus revues, extrêmes, durées, âge au visionnage, complétion (§7) |
| Mon année YouTube | Une rétrospective par année (§8) |
| Thèmes et langues | Catégories, sujets, langues, par la Data API (§9) |

Le prototype de ce dépôt (React 19, Recharts, Tailwind, shadcn ; commit `bef840f`, étiquette `v0-prototype`) est
abandonné : il lisait le Takeout et son onglet Timeline mettait 2 à 3 s à chaque filtre (dates reformatées dans
chacun des calculs de la page, milliers d'éléments SVG). Rien n'en est porté ; seule sa liste d'idées a nourri le
catalogue.

Hors périmètre : Shorts (D-02), posts et publicités (D-03), historique des recherches (D-10), autres navigateurs
que Chrome, mobile, hébergement en ligne, toute écriture sur mon compte YouTube, toute modification de la
sauvegarde ou de YT-Historian (D-08).

## 2. Architecture

```mermaid
flowchart LR
  BK["Téléchargements\YT-Historian\<br/>*.yth-backup.json.gz<br/>(sauvegarde quotidienne)"]
  API["YouTube Data API v3<br/>(clé .env, lecture seule, P7)"]
  subgraph NODE["Préparation : Node 26 (src/ingest, tools/)"]
    ING["ingest : lecture zod,<br/>normalisation, contrôles"]
    CACHE[("data/api-cache/")]
  end
  DS[("data/dataset.json")]
  subgraph UI["Interface : Chrome (Vite + Preact)"]
    LOAD["chargement<br/>+ validation zod"]
    Q["couche de requêtes<br/>filtres + tranche"]
    VIEWS["pages, figures ECharts,<br/>listes, fiches"]
  end
  BK --> ING
  ING <--> CACHE
  CACHE <-.-> API
  ING --> DS
  DS -- "servi par Vite sur localhost (D-20)" --> LOAD
  LOAD --> Q --> VIEWS
  VIEWS -- "réglages, filtres, clic" --> Q
```

| Partie | Rôle |
|---|---|
| **Préparation** (Node 26, `npm run ingest`, lancée aussi par `npm start`) | Trouve la dernière sauvegarde, la valide avec les schémas recopiés de YT-Historian, la normalise en vidéos, chaînes et **visionnages** (§3) avec tous les champs de date précalculés, applique la barre au visionnage qu'elle suit (D-17), compte les anomalies (doublons, vidéos disparues, visionnages sans heure), puis écrit `data/dataset.json`. Avec une clé, elle demande à la Data API les seules vidéos et chaînes absentes du cache disque, dans le budget du jour, et en tire les champs `api` (P7) ; P8 y ajoutera l'heure tirée d'un Takeout |
| **`data/dataset.json`** | Contrat entre les deux mondes (§6.2) : versionné, validé à l'écriture et au chargement, jamais commité, jamais dans `dist/` |
| **Interface** (Chrome, Vite + Preact + `@preact/signals` + ECharts + CSS natif) | Charge le dataset, garde réglages et filtres dans des signaux, calcule chaque figure par la couche de requêtes, en mémoire (D-19). Aucun serveur applicatif : Vite ne fait que servir les fichiers et le dataset sur localhost |
| **Recalcul indépendant** (`npm run verify`, `tools/verify.ts`, P0) | Refait les chiffres clés directement depuis la sauvegarde brute, par des boucles simples, sans le code de la préparation ni de la couche de requêtes ; l'écart doit être nul (méthode de `backup-report.ts` de YT-Historian, D-40) |

Code (✓ : créé ; le reste arrive avec les phases) :

| Dossier | Contenu |
|---|---|
| `src/core/` | Logique pure, partagée par Node et le navigateur : schémas recopiés de la sauvegarde ✓ (`backup/` : `model.ts`, `backup.ts`, `watch-days.ts`), contrat du dataset ✓ (`dataset.ts`, avec `DATASET_URL`), dates et fuseau ✓ (`time.ts`), temps regardé ✓ (`watch-time.ts`), réglages ✓ (`settings.ts` : sections `watchTime`, `filters`, `ui`, `retention`, `badges` et leur enveloppe du `localStorage`, §6.3), couche de requêtes ✓ (`query/` : `prepare.ts`, `select.ts`, `slice.ts`, `key-figures.ts`, `lists.ts` (lignes des listes et des fiches, complétion D-42, série mensuelle), `days.ts` (calcul des jours sans `Date`, jours de la période, série quotidienne, jours records, moyennes, vidéos disparues, D-50), `calendar.ts` (fenêtres et jours du calendrier, niveaux, chaînes en tête), `timeline.ts` (pas jour, semaine ISO, mois), `streaks.ts` (suites et pauses), `race.ts` (course des chaînes), `cloud.ts` (rayons et placement du nuage, D-52), `hours.ts` (heures et séances, P3), `rank.ts` (règle commune des égalités, classements en une passe, D-63), `channels.ts` (figures des chaînes, D-61, D-62), `classes.ts` (classes de durée, d'âge et de barre, répartitions, médianes, D-64), `videos.ts` (plus revues, extrêmes, D-65), `badges.ts` (faits de la relation et badges des chaînes, D-66 à D-68, D-71), `relationship.ts` (figures de « Ma relation », chemins de découverte, D-69 à D-71), `year.ts` (années de l'historique, mêmes jours, faits d'une année, mouvements du top, sommaire, D-74 à D-76), `api.ts` (couverture de l'API, catégories, langues, sujets, classements par vues, pépites, part du catalogue, D-82, D-83), `index.ts`) |
| `src/ingest/` | Node seulement : recherche et lecture de la sauvegarde ✓ (`backup-file.ts`), barre des visionnages ✓ (`bar.ts`), normalisation et contrôles ✓ (`normalize.ts`), empreinte du code ✓ (`builder.ts`), préparation ✓ (`ingest.ts`), écriture atomique ✓ (`files.ts`), rapport en français ✓ (`report-text.ts`) ; Data API ✓ (P7) : client (`data-api.ts`), clé et budget lus dans `.env` (`api-env.ts`), cache disque et quota (`api-cache.ts`), plan, budget et appels (`enrich.ts`), champs du dataset tirés du cache (`api-fields.ts`) ; P8 lecture du Takeout |
| `src/serve/` | Node seulement, pour `npm start` et les serveurs de Vite ✓ : intergiciel et plugin du dataset, liste des fichiers refusés (`dataset-plugin.ts`, D-48), empreinte des sources de l'interface (`build-fingerprint.ts`), ouverture de Chrome (`chrome.ts`), préparation avec repli (`prepare-data.ts`) (D-47) |
| `src/ui/` | Interface ✓ : `main.tsx` (démarrage, chargement), `App.tsx` (écrans, coquille), `state/` (état `app-state.ts`, chargement `load.ts`, routage `route.ts`, lien au navigateur `browser.ts`, contexte), `components/` (barre latérale, pastilles, contrôles, barre du haut, écrans de chargement), `lists/` (tableau virtualisé, listes des vidéos et des chaînes, tri, recherche, images et liens), `panel/` (panneau, fiches), `pages/` (dont `Overview.tsx`, la vue d'ensemble, `Time.tsx`, « Le temps », `Channels.tsx`, « Les chaînes », `Relationship.tsx`, « Ma relation », `Videos.tsx`, « Les vidéos », `Year.tsx`, « Mon année », et `Topics.tsx`, « Thèmes et langues »), `charts/` (composant ECharts commun, thèmes, options ; `html.ts` : gabarit des infobulles, qui échappe les textes insérés, D-73 ; `time-options.ts` : calendrier, timeline, course ; `hour-options.ts` : barres et cartes, reprises par P4 ; `channel-options.ts` : nuage de la rétention ; `relationship-options.ts` : frise d'une histoire, fidélité ou passade, amours, barres empilées ; `year-options.ts` : mois par mois), `figures/` (P2 : nuage des logos, calendrier d'activité, timeline, séries, course des chaînes, nombre qui monte, largeur observée ; P3 : `Hours.tsx`, heures et séances ; P4 : `Channels.tsx` et `Videos.tsx`, cartes des deux pages ; P5 : `Relationship.tsx`, cartes de « Ma relation » ; P6 : `Year.tsx`, barre d'année, chapitres de « Mon année » et cartes du sommaire ; P7 : `Api.tsx`, cartes de l'API des pages des vidéos et des chaînes, et `Topics.tsx`, catégories, sujets et langues), `components/ApiNote.tsx` (note « chiffres actuels » et couverture, D-83), `panel/ApiFacts.tsx` (chiffres de l'API des fiches), `badges.tsx` (noms, raisons et icônes des badges), `story.ts` (phrase de l'histoire d'une chaîne, affichée par `panel/Story.tsx`), `format.ts`, `labels.ts`, `styles.css` |
| `tools/` | Points d'entrée Node fins : `start.ts` ✓ (`npm start`), `ingest.ts` ✓, `verify.ts` ✓ (recalcul indépendant) |
| `test/` | Tests Vitest ; fixtures **synthétiques** dans `test/fixtures/` ✓ (`backup.ts` construit des sauvegardes, `dataset.ts` des datasets, `ui.tsx` un état chargé et un rendu, `echarts-fake.ts` un ECharts factice ; D-24, D-25) ; composants sous happy-dom (D-49) ; figures de P2 : `time-figures.test.ts` (calculs) et `figures-ui.test.tsx` (composants) ; P4 : `fixtures/p4.ts` (dataset synthétique de quatre chaînes), `channels-videos.test.ts` (calculs) et `p4-ui.test.tsx` (pages) ; P5 : `fixtures/p5.ts` (historique synthétique construit visionnage par visionnage), `badges.test.ts` (badges à leurs seuils, histoire), `relationship.test.ts` (figures, chemins, tranches) et `p5-ui.test.tsx` (page, badges, réglages) ; P6 : `fixtures/p6.ts` (historique de quatre années, la première partielle, la dernière en cours), `year.test.ts` (années, mêmes jours, faits égaux à ceux des autres pages, mouvements) et `year-ui.test.tsx` (sommaire, page, navigation, clics) ; échappement des infobulles : `tooltips-ui.test.tsx` (D-73) ; P7 : `fixtures/data-api.ts` (réponses synthétiques de l'API et faux `fetch`, jamais le réseau), `data-api.test.ts` (client, erreurs, `.env`, cache, budget, préparation), `fixtures/p7.ts` (dataset synthétique avec son cache), `api-figures.test.ts` (calculs, tranches, URL, libellés) et `p7-ui.test.tsx` (pages, fiches, chapitre 6) ; garde-fous de la clé dans `repo-guards.test.ts` |

### 2.1 Préparation des données (`npm run ingest`, `npm start`)

1. **Trouver la sauvegarde** : `*.yth-backup.json.gz` dans `%USERPROFILE%\Downloads\YT-Historian\`
   (« Téléchargements » dans l'Explorateur ; jamais `YT-Historian-dev\`, celui du build de dev de l'extension).
   Les noms tournent (`yt-historian-auto-1` à `-3`, D-31 de YT-Historian) : la plus récente est celle dont le
   `createdAt` interne est le plus récent, lu dans l'en-tête du fichier ; un fichier illisible est écarté et
   signalé (D-38). Option `--backup <fichier>` pour en désigner une.
2. **Valider** tout le fichier avec les schémas zod recopiés (§6.1). Une version de format inconnue est refusée
   avec un message clair (« YT-Historian a changé son format : mettre à jour la copie des schémas »).
3. **Normaliser** selon le vocabulaire (§3) : un visionnage par vidéo et par jour local ; heure de la première
   ouverture exacte ; barre du visionnage (D-17) ; jour, numéro de jour, heure, jour de semaine, année, mois
   précalculés (D-19).
4. **Contrôler** et compter : doublons (D-30), vidéos disparues, visionnages sans heure, durées au-delà du
   plafond, références orphelines. Le rapport s'affiche en console et va dans le dataset (`report`).
5. **Compléter** (P7) par la Data API, au travers du cache disque (§6.4) : avec une clé dans `.env` et sans
   `--no-api`, les vidéos (hors disparues, D-80) et chaînes absentes du cache, puis les catégories nouvelles, par
   lots de 50, quatre appels à la fois, dans le budget du jour de quota (§5.3, D-78) ; le cache est écrit en
   chemin, si bien qu'un arrêt garde ce qui est reçu. Les champs `api` du dataset se tirent ensuite du cache
   seul (D-81). Sans clé, ou avec `--no-api`, le cache est lu et le rapport dit ce qui reste à demander, pour
   combien d'unités. L'heure des visionnages faits hors de Chrome vient de la sauvegarde elle-même : YT-Historian
   la tire de « Mon activité » de Google (P8, D-85).
6. **Écrire** `data/dataset.json` (fichier temporaire puis renommage) avec l'empreinte de ses sources : la
   sauvegarde, le cache et le code de préparation (SHA-256 de `src/core` hors `query/` et de
   `src/ingest`). Si rien n'a changé et que rien ne reste à demander, rien n'est réécrit, sans aucun appel ;
   `--force` refait tout (D-38).
7. `npm start` (`tools/start.ts`, D-47) enchaîne : préparation par `ingest()` si besoin, avec son rapport (et
   un message quand elle refait le dataset, environ 2 s) ; si elle échoue, l'ancien dataset s'il existe, en le
   disant, sinon arrêt sur le message ; build de l'interface par l'API de Vite si l'empreinte de ses sources a
   changé (gardée dans `node_modules/.cache/yohida/`) ; service de `dist/` et du dataset par `vite preview` sur
   `localhost:4173` (le port suivant s'il est pris) ; ouverture de la page dans Chrome.

### 2.2 Interface

- Une page, Chrome récent seulement (pas de polyfill ni de préfixe), CSS natif (imbrication, variables,
  `color-scheme`, `light-dark()`, thème clair et sombre), police du système, accent rouge de YouTube (D-41).
- Mise en page (D-41) : **barre latérale** = réglages et filtres globaux (sauvegarde lue, pastilles, filtres,
  temps regardé, « Réglages avancés » repliés : rétention des chaînes, D-62, et seuils des badges, D-66 ; thème) ; **barre du haut** = navigation entre les pages de §1 et recherche ; **panneau à
  droite**, par-dessus la page sans la bloquer : liste « détailler » d'une tranche, résultats de recherche et
  fiches, empilés (retour, Échap ferme).
- Chargement : `fetch` de `/data/dataset.json`, `decodeDataset`, `prepareDataset` une fois, index de recherche ;
  un écran par échec (dataset absent, serveur injoignable, code de `DatasetError`) ; durées en console.
- État (D-22, D-46) : signaux `watchTime`, `filters`, `ui`, `retention`, `badgeSettings`, `load`, `route`, `today` ;
  `watched` (temps regardé de chaque visionnage) et `selection` (visionnages retenus) sont deux `computed` ;
  `badges` (faits et badges de toutes les chaînes) en est un troisième, calculé une fois par dataset, temps
  regardé et seuils, jamais par un filtre (D-66) ; `range` (jours de la période), `paths` et `wholePaths`
  (chemins de découverte dans la sélection et sur tout l'historique) ne se calculent que si une figure les lit.
  Chaque figure, liste ou fiche en dérive ses données. Réglages et filtres persistés dans le `localStorage`
  (§6.3) ; page et pile du panneau dans le fragment de l'URL (`#/<page>?detail=…&channel=…&video=…&search=…`,
  tranches en `sorte:valeur`).
- Figures : un composant Preact commun autour d'ECharts (import par modules, rendu canvas : création, thème,
  redimensionnement, destruction, clic → tranche) (D-23). Chaque nouvelle option est fusionnée dans la
  précédente, création et mise à jour dans un effet de mise en page (dessin dans la même image que le rendu) ;
  dates des axes en français, axes du temps en UTC ; mouvement réduit si le système le demande (D-54). Le
  nuage « Fidélité ou passade » (des milliers de points) est dessiné en mode « large » d'ECharts (D-72). Le HTML
  des infobulles ne se construit que par le gabarit `html`, qui échappe les noms de chaînes et de vidéos (D-73). Listes
  longues virtualisées sans dépendance : lignes de hauteur fixe, seules les visibles sont rendues.
- Pages de P2 : la vue d'ensemble (`Overview.tsx` : chiffres clés, moyennes, jours records, vidéos disparues,
  nuage des logos, par année) et « Le temps », partie calendrier (`Time.tsx` : jours de la période et série
  quotidienne calculés une fois pour la page, puis calendrier, timeline, séries, course). Chaque figure est un
  composant de `figures/` qui mémorise ses agrégats sur la sélection.
- Pages de P4 (D-61 à D-65) : « Les chaînes » (`Channels.tsx`) et « Les vidéos » (`Videos.tsx`) calculent une
  fois pour la page les lignes des chaînes (et par année) ou des vidéos de la sélection, partagées par les
  figures et par la liste complète, en bas de page, qu'elles remplacent. Un clic sur une ligne du nombre de
  chaînes règle le filtre « au moins n » de cette liste et la fait venir à l'écran.
- Page de P5 (D-66 à D-72) : « Ma relation » (`Relationship.tsx`) calcule une fois les lignes des chaînes de la
  sélection ; les figures de toute la relation (badges, mur, fidélité, durée de vie) ne gardent que l'ensemble
  des chaînes montrées, et ne sont ni recalculées ni redessinées quand un filtre le laisse inchangé. Les
  badges s'affichent partout où une chaîne apparaît (listes, nuage des logos, boutons de chaîne, fiches, listes
  de la rétention), chacun avec son infobulle qui dit pourquoi ; la liste des chaînes filtre par badge ; la
  fiche d'une chaîne s'ouvre sur son histoire (D-70).
- Page de P6 (D-74 à D-76) : « Mon année » (`pages/Year.tsx`) montre l'année de la période quand c'est une année
  civile de l'historique, sinon le sommaire (une carte par année, calculée sur la sélection sans la période) ;
  choisir une année règle la période (`setFilters`, donc mesuré comme tout filtre) et ramène en haut. La page
  calcule les faits de l'année sur la sélection, et ceux des mêmes jours de l'année précédente sur une sélection
  de cette année-là avec les mêmes autres filtres ; la barre d'année reste en haut pendant le défilement.
- Page et cartes de P7 (D-82 à D-84) : « Thèmes et langues » (`pages/Topics.tsx`) calcule une fois sur la
  sélection la répartition par catégorie et par langue (au total et année par année) et par sujet ; « Les vidéos »
  et « Les chaînes » gagnent leurs cartes de l'API, calculées sur les lignes déjà partagées de la page ; « Mon
  année » gagne un chapitre 6. Chaque figure de l'API porte la note « chiffres actuels » avec sa couverture
  (`ApiNote`) ; sans aucune réponse de l'API, une seule note dit comment en obtenir, à la place des figures.
- Images : miniatures (`i.ytimg.com`) et logos (`avatarUrl` de la sauvegarde, `yt3.ggpht.com`) chargés depuis
  les serveurs d'images de YouTube, sans référent (`no-referrer` sur chaque image et, pour les logos qu'ECharts
  charge lui-même, dans `index.html`, D-54) ; liens vers youtube.com ouverts par moi. Aucune autre requête vers
  l'extérieur : la politique de sécurité du contenu de `index.html` le garantit (D-48).

### 2.3 Couche de requêtes

Toute figure, liste ou fiche passe par la même chaîne de fonctions pures (`src/core/query/`), testées en Node :

```text
dataset ─▶ temps regardé de chaque visionnage selon les réglages (méthode, sans barre, plafond : §3)
        ─▶ filtres globaux (période, temps regardé minimal, durée des vidéos, vidéos disparues)
             ─▶ visionnages retenus  ─────────────────────────────▶ agrégats d'une figure
        ─▶ + tranche cliquée (jour, semaine, mois, année, chaîne, vidéo, heure × jour, badge…)
             ─▶ sous-ensemble  ─▶ liste des vidéos ou des chaînes (tri, filtre « exactement / au moins / au
                                  plus n vidéos vues »)
```

- **Fonctions** (P0, D-39) : `prepareDataset` (colonnes typées, une fois par dataset), `select` (temps regardé
  de chaque visionnage par `computeWatched`, puis `selectViewings` ; `today`, jour local, est donné par
  l'appelant), `applySlices`, `keyFigures` et `keyFiguresByYear` (`selectionKeyFigures` donne les deux).
- **Fonctions de P2** (D-50 à D-55), sur des numéros de jour seulement (D-19) : `prepareDataset` donne aussi
  l'**historique** (§3) ; `periodRange` (jours de la période dans l'historique), `dailySeries` (visionnages et
  temps regardé jour par jour, jours actifs, totaux), `busiestDays`, `averages`, `goneVideos` ; `calendarWindows`,
  `calendarDays`, `levelThresholds`, `topChannels`, `channelDays` ; `timelineBuckets` et `defaultGranularity` ;
  `streaks` ; `channelRace` ; `cloudRadii` et `packCircles`. Calcul du calendrier sans `Date`
  (`civilOfDayNum`, `dayNumOfCivil`, `isoWeekOf`, algorithmes de H. Hinnant).
- **Fonctions de P3** (D-56 à D-60), sans analyser de date dans leurs boucles : `prepareDataset` donne aussi, par
  visionnage, le jour de la semaine, l'heure et la minute de la première ouverture (−1 sans heure) et son instant
  en millisecondes (`atMs`, `at` lu une fois par dataset) ; `hourCoverage`, `hourProfile` (par heure, par jour de
  la semaine, heure × jour de la journée), `weekdayCounts`, `activityRanges`, `sessions`, `sessionStats`,
  `longestSessions` ; `journeeDay`, `journeeHour`, `journeeWeekday`, `journeeClock` (`query/hours.ts`).
- **Fonctions de P4** (D-61 à D-65) : `prepareDataset` donne aussi le jour de publication de chaque vidéo
  (`videoPublished`, NaN inconnu) et la découverte de chaque chaîne sur tout le dataset (`channelDiscovery`) ;
  `compareChannels`, `compareVideos`, `compareVideosBy`, `topBy` (les k premiers en une passe, sans tri
  complet) et `topWithTies` (`query/rank.ts`) ; `channelsWithAtLeast`, `yearRuns`, `channelRowsByYear`,
  `topChannelByYear`, `discoveries`, `followedLongest`, `retention`, `retentionClass`, `concentration`
  (`query/channels.ts`) ; `DURATION_CLASSES`, `AGE_CLASSES`, `BAR_CLASSES`, `distribution` (par classe et par
  année × classe, en une passe), `medianOf` (par sélection rapide) (`query/classes.ts`) ; `mostWatchedAgain`,
  `extremes` (`query/videos.ts`).
- **Fonctions de P5** (D-66 à D-72), sur toute la relation et des numéros de jour : `channelFacts` (faits de
  chaque chaîne sur tous les visionnages, en une passe par chaîne), `channelBadges` (les 11 badges, ❤ par la
  règle des égalités, une fois par dataset et réglages), `badgesOf`, `hasBadge`, `isCrush`, `viewingsByChannel`
  (`query/badges.ts`) ; `crushWall` et `crushCurve`, `storyMonths`, `channelStory`, `fidelity`, `lifespans` et
  `LIFESPAN_CLASSES`, `eras`, `loves`, `discoveryPaths` et `discoveryFigure` (`query/relationship.ts`) ;
  `sessionLinks` (séance de chaque visionnage et visionnage précédent dans la séance, les séances de P3).
- **Fonctions de P6** (D-74 à D-76), en composant celles des autres pages : `historyYears`, `yearSpan` (jours d'une
  année dans l'historique, première année, année en cours), `sameDays` (mêmes jours de deux années, 29 février
  compris), `viewingsWithin` (visionnages d'une plage de jours, par deux recherches dichotomiques), `yearFacts`
  (chiffres clés, moyennes, lignes des chaînes, série quotidienne, jours records, découvertes, concentration),
  `yearTop`, `rankedChannels`, `ranksOf`, `topMoves` (nouvelle, de retour, rang de l'année d'avant), `topExits`,
  `leadingChannel`, `bestStart`, `monthsOf` (les mois de la timeline), `yearSummaries` (`query/year.ts`).
- **Fonctions de P7** (D-82, D-83) : `prepareDataset` donne aussi, une fois par dataset, l'état de l'API de
  chaque vidéo et chaîne (`videoApi`, `channelApi` : pas demandée, inconnue, trouvée), les vues, j'aime,
  catégorie, langue et sujets des vidéos (`videoViews`, `videoLikes`, `videoCategory`, `videoLanguage`,
  `videoTopicStart` et `videoTopics`), les abonnés et le catalogue des chaînes (`channelSubscribers`,
  `channelHidden`, `channelVideoCount`) ; `apiCoverage` et `channelCoverage` (visionnages de vidéos ou de
  chaînes trouvées, inconnues, pas encore demandées, disparues), `labelDistribution` (catégories ou langues, au
  total et année × étiquette, en une passe), `rankedLabels`, `topicDistribution`, `viewRanking`, `gems`,
  `finishedVideos`, `catalogue`, `mostExplored`, `channelsBySubscribers`, `apiDays` (`query/api.ts`) ;
  `VIEW_CLASSES`, `SUBSCRIBER_CLASSES` (dont `HIDDEN_SUBSCRIBERS`), `viewClass`, `subscriberClass` et
  `classSlice`, `distribution` gagnant les dimensions `views` et `subscribers` (`query/classes.ts`).
- **Tranche** : un descripteur sérialisable, validé par `SliceSchema` : `{ kind: 'day', day: '2024-03-12' }`,
  `{ kind: 'week', monday }`, `{ kind: 'month', year, month }`, `{ kind: 'year', year }`,
  `{ kind: 'days', from, to }` (plage de jours, bornes incluses, D-51),
  `{ kind: 'channel', channelId }`, `{ kind: 'video', videoId }` (identifiants YouTube, pas d'indice : une tranche
  survit à une reconstruction du dataset), `{ kind: 'hour', hour }` (heure de l'horloge, visionnages à l'heure
  connue), `{ kind: 'weekday', weekday }` (0 = lundi, tous les visionnages), `{ kind: 'session', from, to }`
  (instants des premières ouvertures du premier et du dernier visionnage, D-60), `{ kind: 'duration', min, max }`
  (durée de la vidéo en secondes, min exclu, max inclus), `{ kind: 'age', min, max }` (âge au visionnage en
  jours, bornes incluses), `{ kind: 'bar', min, max }` (barre du visionnage, min exclu, max inclus),
  `{ kind: 'discovered', from, to }` (chaînes découvertes entre deux jours, bornes incluses) (D-64), chaque borne
  numérique `null` possible ; `{ kind: 'badge', badge }` (les chaînes qui ont ce badge, D-66),
  `{ kind: 'lifespan', min, max }` (chaînes dont la relation a duré de `min` à `max` jours, bornes incluses,
  D-71), `{ kind: 'path', how }` (chaînes découvertes de cette façon dans les séances de la sélection, D-69) ;
  par la Data API (P7, D-82) : `{ kind: 'category', category }` (identifiant de la catégorie),
  `{ kind: 'topic', topic }` (article de Wikipédia), `{ kind: 'language', language }` (langue principale,
  `zxx` sans paroles), `{ kind: 'views', min, max }` (vues actuelles de la vidéo, bornes incluses),
  `{ kind: 'subscribers', min, max }` (abonnés actuels de la chaîne, bornes incluses) et
  `{ kind: 'hidden', what: 'subscribers' }` (chaînes aux abonnés masqués) : une vidéo ou une chaîne que l'API ne
  décrit pas n'y entre jamais. Les tranches `badge`, `lifespan` et `path` :
  ces trois-là désignent tous les visionnages retenus des chaînes concernées et lisent les badges ou les
  chemins de l'état (`SliceContext` d'`applySlices`) ; sans eux, elles ne retiennent rien ; plusieurs se
  combinent (toutes doivent correspondre : une case de la carte heure × jour est `weekday` + `hour`). Produit
  par le clic sur une figure et consommé par la liste « détailler » ; le même descripteur peut décrire une
  figure pré-filtrée (fiche d'une chaîne).
- Les visionnages retenus se calculent **une fois** par changement de réglages ou de filtres ; chaque figure
  mémorise ses agrégats sur cette sélection.
- Chaque figure dit quels filtres globaux elle suit (par défaut : tous) ; une exception est écrite à côté de la
  figure et dans 02. Depuis P2, **aucune figure n'ignore la période** : le calendrier dessine une année entière
  mais grise les jours hors période ; seul le nombre de vidéos disparues ne suit que la période, les autres
  filtres les écartant toutes par construction (D-50). La rétrospective (P6) est la période : seule sa comparaison
  lit l'année précédente, sur les mêmes jours (D-74, D-75). Les figures de la Data API (P7) suivent tous les
  filtres : ce qui est actuel, ce sont les chiffres de chaque vidéo ou chaîne, pas la sélection (D-83).
- **Cible de performance** : un changement de filtre recalcule et redessine la page affichée en **moins de
  200 ms** sur mon PC (mesure notée au journal par P1, puis tenue par chaque phase).

## 3. Vocabulaire

| Terme | Définition |
|---|---|
| **Vidéo** | Une vidéo de la sauvegarde (jamais un Short, D-02) : identifiant, titre, chaîne, durée, date de publication, sorte (`video`, `live`, `music`, `unknown`) |
| **Vidéo disparue** | Vidéo sans chaîne ni durée : supprimée ou privée avant d'avoir été enrichie (de l'ordre de 10 % des vidéos ; dans la sauvegarde, ce sont les vidéos `unavailable`, D-34). Ses visionnages comptent, mais pour un temps regardé nul ; un filtre global les inclut ou non |
| **Chaîne** | Une chaîne de la sauvegarde, avec son nom et son logo (`avatarUrl`). Le dataset ne garde que les vidéos vues au moins une fois et leurs chaînes (D-34) |
| **Ouverture** | Un instant exact de la sauvegarde (Takeout, suivi de lecture de YT-Historian, « Mon activité » lue par YT-Historian, D-85). Le Takeout note chaque ouverture d'une vidéo, plusieurs le même jour. Deux ouvertures de sources différentes à moins d'une heure d'écart sont la même, vue deux fois (D-35) |
| **Visionnage** | **Une vidéo × un jour local** (fuseau Europe/Paris, D-16, D-28), quelle que soit la source : les ouvertures et l'entrée « jour » de la synchro d'une même vidéo le même jour local n'en font qu'un |
| **Heure connue** | Le visionnage a au moins une ouverture exacte ; son heure est celle de sa **première ouverture** du jour. Sinon il n'a que le jour (synchro de l'historique) |
| **Couverture de l'heure** | Part des visionnages retenus qui ont l'heure. Toute figure qui dépend de l'heure n'utilise que ceux-là et **affiche sa couverture** (« heure connue pour x % des visionnages de la période », D-13) ; en dessous de 90 %, un avertissement (D-59) |
| **Journée** | Pour les figures de l'heure seulement : de **5 h à 5 h**, heure locale ; un visionnage avant 5 h appartient à la journée de la veille. Elle sert à la plage d'activité, au jour et au début des séances et aux lignes de la carte heure × jour ; le jour d'un visionnage (`day`), la répartition par heure (heures de l'horloge) et les autres pages ne changent pas (D-56) |
| **Fin estimée** d'un visionnage | Sa première ouverture plus son temps regardé selon les réglages : le dataset ne garde ni la durée réelle ni la fin d'une ouverture (D-57) |
| **Séance** | Une suite maximale de visionnages à l'heure connue, pris dans l'ordre de leur première ouverture, chacun ouvert **moins de 30 min** après la fin estimée la plus tardive de la séance jusque-là (écart en temps réel, juste aux changements d'heure). Durée : de la première ouverture à la fin estimée la plus tardive ; un visionnage isolé est une séance d'un seul visionnage. Une séance appartient à la journée de son début ; son **heure de début typique** est la médiane des débuts sur la journée (D-57) |
| **Plage d'activité** d'une journée | Pour une journée qui a au moins un visionnage à l'heure connue : de sa première ouverture à sa fin estimée la plus tardive. **Part de la plage regardée** : temps regardé moyen d'une journée ÷ plage moyenne, sur les visionnages à l'heure connue ; une journée dépasse 100 % quand des vidéos se chevauchent, chacune comptée en entier (D-58) |
| **Relevé** | Une lecture de la barre d'une vidéo par YT-Historian. Chaque ligne de `progressObservations` en donne deux, de même valeur : à sa première vue (`observedAt`) et à sa dernière (`confirmedAt`) (D-33) |
| **Barre** | La progression rouge relevée par YouTube, de 10 à 100 (« 10 % » veut dire « entre 0 et 10 % ») ; pour le suivi de lecture, position / durée × 100. Elle décrit la dernière reprise d'une vidéo : une barre relevée vaut pour le **dernier visionnage de la vidéo qui précède le relevé**, par jour local (un relevé du jour d'un visionnage est à lui, quelle que soit l'heure) ; s'il y en a plusieurs, le plus récent ; un visionnage sans relevé avant le visionnage suivant de la même vidéo, ou dont le dernier relevé dit « pas de barre », est **sans barre** (D-17, D-33). La **dernière barre** d'une vidéo (`lastBar`) est la valeur de son relevé le plus récent |
| **Complétion** d'une chaîne | Moyenne des **barres de ses visionnages** retenus qui en ont une (D-17), affichée avec leur nombre (« 74 % sur 288 barres ») ; les visionnages sans barre n'y comptent pas, quel que soit le réglage « sans barre » (D-42) |
| **Progression** d'une vidéo | Barre de son dernier visionnage retenu qui en a une ; sa fiche montre aussi la barre de chaque visionnage (D-42). `lastBar` reste dans le dataset sans servir |
| **Temps regardé** d'un visionnage | Méthode « durée des vidéos » : `min(durée, plafond)`. Méthode « effectivement regardé » : `min(durée × barre / 100, plafond)` ; sans barre : la durée entière (défaut) ou 0, selon le réglage (D-04, D-09, D-18). Durée inconnue (vidéo disparue) : 0. Arrondi à la seconde (D-36) |
| **Plafond** | Temps regardé maximal compté pour un visionnage, 3 h par défaut, réglable : il neutralise les directs et flux continus dont la durée connue est absurde (D-09) |
| **Découverte** d'une chaîne | Le jour de son premier visionnage **sur tout l'historique**, quels que soient les filtres : les filtres choisissent les chaînes montrées (celles de la sélection), jamais le jour de leur découverte. « Suivie depuis » : de la découverte à la dernière vue retenue dans la période (D-61) |
| **Rétention** | Pour les chaînes qui ont au moins **10 barres** retenues (réglable) : **finie** si sa complétion, arrondie au pour cent comme les listes l'affichent, est d'au moins **90 %**, **abandonnée** si elle est d'au plus **35 %** (réglables, section avancée des réglages) ; la complétion moyenne est celle de toutes les barres retenues (D-62) |
| **Règle des égalités** | Un classement range par sa mesure, puis par l'autre mesure (chaînes : vidéos ↔ temps regardé ; vidéos : visionnages ↔ temps regardé), puis par la première vue la plus ancienne ; la figure dit quelle mesure départage et, quand sa coupe tombe dans une égalité, combien de lignes de même valeur elle laisse (« + 3 autres à égalité ») (D-63). La course des chaînes garde sa règle (D-55) |
| **Classes** de durée, d'âge, de barre | Les intervalles des répartitions de « Les vidéos » : durée de 1 min ou moins à plus de 3 h, âge au visionnage d'« avant la publication » à 5 ans et plus, barre par dizaines ; un clic ouvre la tranche de la classe (D-64) |
| **Badge** d'une chaîne | Un fait de **toute ma relation** avec elle : tous les visionnages du dataset, quels que soient les filtres, 💔 jugée au jour de la sauvegarde ; les filtres choisissent les chaînes montrées, jamais leurs badges. Onze badges aux seuils réglables (catalogue §6.1) ; chacun dit pourquoi dans son infobulle ; 🎯 et 👋 sont les chaînes finies et abandonnées de la rétention, sur tout l'historique (D-66 à D-68, D-71) |
| **Départ** d'une chaîne | Ses vidéos distinctes vues dans les 30 jours à partir de sa découverte, ce jour compris (réglable). **Coup de foudre** (⚡) : un départ d'au moins 10 vidéos qui fait au moins 40 % de toutes ses vidéos vues ; **coup de foudre durable** (⚡❤️) : un départ d'au moins 10 vidéos, puis une chaîne vue sur au moins 3 années civiles, quelle que soit la part du départ (D-71) |
| **Retour de flamme** | Au moins 5 vidéos distinctes vues, puis au moins 1 an sans rien, puis au moins 5 vidéos dans les 30 jours du retour ; le plus récent est celui que la fiche raconte (D-68) |
| **Ère** | Pour chaque trimestre de la période : la chaîne en tête (temps regardé ou vidéos, règle des égalités) et celles qui atteignent 80 % de sa valeur, trois au plus ; des trimestres de suite avec la même chaîne en tête font une ère (D-71) |
| **Durée de vie** d'une relation | De la découverte au dernier visionnage du dataset, en jours ; **en cours** quand le dernier visionnage date de moins que le seuil de 💔 (1 an) avant la sauvegarde (D-71) |
| **Chemin de découverte** | Comment une chaîne a été découverte : son premier visionnage du dataset, placé dans les séances de la sélection, est seul dans sa séance, en début de séance, juste après une chaîne déjà connue, en cascade (juste après une autre chaîne découverte dans la même séance) ou juste après une vidéo disparue ; sinon il n'a pas d'heure, ou les filtres l'écartent, et la figure le dit (D-69) |
| **Période** | Filtre global sur le jour des visionnages : tout, une année, les 12 derniers mois (du lendemain du même jour un an plus tôt à aujourd'hui inclus), une plage libre (bornes incluses) (D-39) |
| **Rétrospective** d'une année | La page « Mon année » : une année civile de l'historique, celle de la période ; ses chiffres sont ceux des autres pages pour cette période. **Première année** : celle du premier visionnage, sans année précédente ; **année en cours** : celle de la sauvegarde, jusqu'à son jour (D-74) |
| **Mêmes jours** de deux années | Les jours de l'année (mois et jour) que l'historique couvre dans une année et dans la précédente : les années entières, du 1er janvier au jour de la sauvegarde pour l'année en cours, depuis le premier visionnage pour l'année qui suit une première année partielle ; un 29 février absent devient le 1er mars en début, le 28 février en fin. La rétrospective compare sur eux (D-75) |
| **Historique** | Les jours couverts par le dataset : du jour du premier visionnage au jour local de la sauvegarde (son `createdAt`). Les jours entre le dernier visionnage et la sauvegarde sont des jours sans visionnage, pas des jours inconnus ; rien ne se compte avant le premier visionnage (D-50) |
| **Jours de la période** | La période coupée à l'historique : la base des moyennes et des séries, et le dénominateur de la part des jours actifs (D-50) |
| **Moyennes** | Par jour : total ÷ jours de la période ; par jour actif : total ÷ jours actifs ; par mois et par an : la moyenne par jour × 365,25 / 12 et × 365,25. Temps regardé et « vidéos » (des visionnages : une vidéo revue un autre jour compte de nouveau). Les filtres autres que la période ne changent pas la base (D-50) |
| **Suite** / **Pause** | Une suite : des jours consécutifs avec au moins un visionnage retenu ; une pause : des jours consécutifs sans aucun, dans les jours de la période. Coupée par une borne de la période, seule sa partie dedans compte (et la figure le dit) ; une pause qui dure jusqu'au jour de la sauvegarde est « en cours » (D-50) |
| **Semaine ISO** | Du lundi au dimanche ; elle appartient à l'année de son jeudi et porte le numéro ISO 8601 (semaine 1 : celle du premier jeudi de l'année). Pas « semaine » de la timeline et tranche `week` (par son lundi) |
| **Chiffres clés** | D'un ensemble de visionnages : vidéos vues (distinctes), visionnages, temps regardé, chaînes distinctes, période couverte (premier et dernier jour, étendue en jours, jours actifs : jours avec au moins un visionnage) ; au total et par année (D-39) |
| **Filtres globaux** | Période, temps regardé minimal par visionnage, durée des vidéos (min–max ; un filtre actif écarte les vidéos de durée inconnue), vidéos disparues incluses ou non : s'appliquent à toutes les pages |
| **Chiffres actuels** | Ce que la YouTube Data API dit d'une vidéo ou d'une chaîne le jour du relevé (vues, j'aime, abonnés, catalogue, catégorie, sujets, langue) : pas ce qu'ils étaient à l'époque des visionnages. Chaque figure qui en montre le dit, avec le jour du relevé (D-83) |
| **Couverture de l'API** | Part des visionnages retenus dont la vidéo (ou la chaîne) est décrite par l'API ; le reste se dit : **inconnue de YouTube** (supprimée ou privée depuis, gardée telle dans le cache et jamais redemandée), **pas encore demandée** (budget atteint, ou sans clé), **disparue** (jamais demandée, D-80). Affichée quand elle n'est pas complète, en couleur sous 90 % |
| **Catégorie** | La catégorie YouTube d'une vidéo (`categoryId`, une par vidéo, choisie par le créateur), nommée en français par l'API (D-82) |
| **Sujets**, **grands thèmes** | Les articles de Wikipédia que YouTube associe à une vidéo ou une chaîne (`topicCategories`), libellés en français ; sept sont des **grands thèmes** (Musique, Jeux vidéo, Sport, Divertissement, Mode de vie, Société, Savoir), les autres des **sujets précis**. Un visionnage compte pour chacun des sujets de sa vidéo : les parts ne s'additionnent pas (D-82) |
| **Langue** d'une vidéo | La langue parlée déclarée ou reconnue (`defaultAudioLanguage`), sinon celle du titre (`defaultLanguage`), réduite à la langue principale (`fr-CA` → `fr`) ; `zxx` : sans paroles (D-82) |
| **Classes** de vues et d'abonnés | Par puissances de dix : vues de moins de 1 k à 100 M et plus, abonnés de moins de 1 k à 10 M et plus ; les abonnés **masqués** par la chaîne sont une classe à part (D-82) |
| **Pépite** | Une vidéo de la sélection de moins de 10 000 vues aujourd'hui, vue au moins deux jours ou finie (barre ≥ 90 %) dans la sélection (D-83) |
| **Part du catalogue** | Vidéos distinctes d'une chaîne vues dans la sélection ÷ ses vidéos publiques d'aujourd'hui (Shorts et directs compris) ; plus de 100 % quand elle en a retiré depuis (D-83) |
| **Tranche** | Ce qu'un clic désigne dans une figure (un jour, une barre, une chaîne, une case, une heure, une séance) : §2.3 |

## 4. Journal des décisions

D-01 à D-13 reprennent les décisions C-01 à C-13 du cadrage (04 au 07/12/2026) ; D-14 à D-16 ses propositions
validées ; D-17 à D-32 viennent de la session d'orchestration ; à partir de D-33, des sessions de phase (la phase
entre parenthèses).

| # | Date | Décision | Raison |
|---|---|---|---|
| D-01 | Cadrage | **Source principale : la sauvegarde de YT-Historian**, la plus récente de `Téléchargements\YT-Historian\*.yth-backup.json.gz` (format versionné, §6.1), choisie par son `createdAt` interne (les noms des sauvegardes automatiques tournent) | Déjà nettoyée, enrichie (durées, logos), avec la progression ; mise à jour chaque jour par la synchro de l'extension (C-01) |
| D-02 | Cadrage | **Pas de Shorts** | Je ne m'en sers pas ; YT-Historian ne les collecte pas (C-02) |
| D-03 | Cadrage | **Posts et publicités ignorés** | Ils ne m'intéressent pas ; absents de la sauvegarde, écartés à la lecture d'un Takeout (C-03) |
| D-04 | Cadrage | **Temps regardé : deux méthodes au choix dans les réglages**, « durée des vidéos » (plafonnée) et « effectivement regardé » (barre rouge) | La durée brute est dominée par quelques directs aux durées absurdes ; la barre manque pour une partie de l'historique (C-04, 04-SOURCES) |
| D-05 | Cadrage | **Stack** : préparation en Node 26 + TypeScript ; interface Vite + TypeScript + Preact + `@preact/signals` + **Apache ECharts** + CSS natif (Chrome seulement) ; zod ; Vitest, Biome. Dépendances d'exécution : `preact`, `@preact/signals`, `echarts`, `zod` | Mêmes outils que YT-Historian ; ECharts dessine en canvas et fournit calendrier, course de barres, zoom et clic pour détailler (C-05) |
| D-06 | Cadrage | **Organisation de YT-Historian** : `CLAUDE.md`, `docs/01-ARCHITECTURE` (journal D-xx), `02-PHASES`, `03-JOURNAL`, `prompts/Px`, une session par phase, orchestration dans une session dédiée | Méthode éprouvée sur YT-Historian (C-06) |
| D-07 | Cadrage | **Dépôt GitHub existant** `0KeTeR0/YouTube_History_Dashboard` (public) : l'ancien code est étiqueté **`v0-prototype`** (commit `bef840f`), le nouveau arrive sur `main` par des commits normaux, sans réécrire l'historique | Garder le nom et l'historique (C-07) |
| D-08 | Cadrage | **Les anomalies de collecte se corrigent dans YT-Historian**, pas ici : le tableau de bord lit la sauvegarde telle quelle et se contente de signaler un doublon s'il en voit (D-30) | La base de YT-Historian est la source de vérité ; ses statistiques profitent aussi de la correction (C-08 ; correctif fait le 05/12 : D-76 et D-77 de YT-Historian) |
| D-09 | Cadrage | **Réglages du temps regardé** : un visionnage sans barre compte comme **vu en entier** par défaut, avec un réglage pour l'inverse (non regardé) ; le **plafond** par visionnage (3 h par défaut) se règle facilement | La barre manque pour toutes les vues anciennes ; le choix reste visible et réversible (C-09) |
| D-10 | Cadrage | **Historique des recherches hors périmètre** | Pas utile (C-10) |
| D-11 | Cadrage | **Dossier du projet : `%USERPROFILE%\Desktop\Vrac_\YT_HD`**, copie de travail du dépôt de D-07. L'ancien clone `Desktop\YouTube_History_Dashboard` ne sert plus et n'est jamais modifié | Dossier préparé pour le projet (C-11) |
| D-12 | Cadrage | **Catalogue des figures et données validé** ; sa version sans données personnelles est `docs/05-CATALOGUE.md`, qui fait foi pour les phases | La liste d'origine ne suffisait pas (C-12) |
| D-13 | Cadrage | **Heure des visionnages** : pas d'import Takeout dans YT-Historian. Les figures qui demandent l'heure (journée, carte heure × jour, séances, chemins de découverte) n'utilisent que les visionnages à l'heure connue et **affichent leur couverture**. L'import Takeout de YT-HD est une **phase facultative, après le cœur** (P8) : il ne fait que donner l'heure exacte aux visionnages « jour » (même vidéo, même jour, tolérance UTC de D-76 de YT-Historian), **sans en ajouter**. *Révisée le 14/12/2026 par D-85 : pas d'import Takeout dans YT-HD non plus ; l'heure vient de « Mon activité », lue par YT-Historian* | YT-Historian est continu, le Takeout ponctuel, et seul YT-HD a besoin de l'heure. Depuis que YT-Historian n'importe plus de Takeout, l'heure manque pour environ la moitié des visionnages récents, et ceux qui l'ont viennent tous de Chrome (biais) (C-13) |
| D-14 | Cadrage | **YouTube Data API** seulement pour ce qui manque à la sauvegarde : vues, likes, nombre total de vidéos et abonnés d'une chaîne, catégorie, sujets et langue des vidéos (quelques centaines d'unités, une fois). Clé dans `.env`, réponses gardées sur disque : le quota n'est jamais dépensé deux fois pour la même vidéo ou chaîne | Proposition validée au cadrage |
| D-15 | Cadrage | **Préparation hors du navigateur** : `npm start` lit la sauvegarde, prépare `data/dataset.json` (jamais commité) si une source a changé, puis lance l'interface | Proposition validée au cadrage ; l'interface ne parse jamais la sauvegarde |
| D-16 | Cadrage | **Un visionnage = une vidéo × un jour local** (Europe/Paris), quelle que soit la source | Le Takeout compte chaque ouverture, la synchro une entrée par jour : seule l'unité « jour » est commune (anomalie C, 04-SOURCES) |
| D-17 | 07/12/2026 | **Barre et visionnages multiples** : une barre relevée vaut pour le **dernier visionnage de la vidéo qui précède le relevé** ; les visionnages plus anciens de la vidéo, sans relevé avant le visionnage suivant, sont « sans barre » et suivent D-09. Les cas limites (relevé le jour même d'un visionnage, plusieurs relevés entre deux visionnages) sont fixés et testés par P0 | Mon choix : la barre ne décrit que la dernière reprise ; l'appliquer à tous les visionnages ferait compter pour 10 % une ancienne vue entière |
| D-18 | 07/12/2026 | **Formule du temps regardé** (§3) : `min(durée, plafond)` ou `min(durée × barre / 100, plafond)` ; le plafond borne le temps **compté** pour un visionnage ; durée inconnue = 0 | Lecture littérale du catalogue (« durée × barre rouge, plafonnée ») ; une vidéo sans durée ne peut pas donner de temps |
| D-19 | 07/12/2026 | **Partage du travail** : la préparation (Node) normalise et précalcule tous les champs de date (jour, numéro de jour, heure, jour de semaine, mois, année) ; l'interface calcule **tous les agrégats en mémoire**, à la demande, sans jamais analyser une date dans une boucle. Aucun agrégat n'est précalculé dans le dataset | Les agrégats dépendent des réglages et des filtres ; quelques dizaines de milliers de visionnages se parcourent en quelques millisecondes ; la lenteur du prototype venait des dates reformatées à chaque calcul |
| D-20 | 07/12/2026 | **Dataset servi par Vite** depuis `data/` (intergiciel du serveur de dev et de la prévisualisation), à une adresse fixe ; jamais copié dans `public/` ni dans `dist/`. Serveurs liés à `localhost` seulement | `dist/` reste sans donnée ; rien n'est exposé sur le réseau |
| D-21 | 07/12/2026 | **Couche de requêtes** pure dans `src/core/query/` (§2.3) : réglages → temps regardé, filtres globaux → visionnages retenus, tranche → sous-ensemble, puis agrégats ou listes ; cible de moins de 200 ms par changement de filtre | Une seule voie de calcul, testable en Node et réutilisable par le recalcul de contrôle |
| D-22 | 07/12/2026 | **État de l'interface** : signaux de `@preact/signals` ; réglages et filtres dans le `localStorage` (zod, lecture tolérante section par section, §6.3) ; page courante dans le fragment de l'URL, routage maison sans dépendance | D-05 limite les dépendances d'exécution à quatre |
| D-23 | 07/12/2026 | **ECharts importé par modules** (`echarts/core` et les seuls graphiques utilisés), rendu canvas, derrière un composant Preact commun ; listes longues virtualisées sans dépendance | Taille du bundle ; un seul endroit pour le thème, le redimensionnement et le clic |
| D-24 | 07/12/2026 | **Tests** : Vitest ; composants avec happy-dom et `@testing-library/preact` (dépendances de développement ajoutées par P1, versions de YT-Historian) ; fixtures **synthétiques**, construites par des fonctions de test, jamais tirées de mes données | Dépôt public (D-25) ; des cas limites écrits exprès (fuseau, changement d'heure, minuit UTC) |
| D-25 | 07/12/2026 | **Dépôt public** : aucune donnée personnelle dans le dépôt (code, tests, docs, commits) : ni chiffre de mon historique, ni titre, nom de chaîne ou identifiant réel. Mesures sur mes données dans `private/` (ignoré par git). Mes notes de cadrage (`CADRAGE.md`, `FONCTIONNALITES.md`, `analyses/`, `briefs/`) restent hors de git ; leur anonymisation éventuelle est repoussée | Le dépôt est public ; les phases ont besoin des règles, pas de mes chiffres |
| D-26 | 07/12/2026 | **Code de YT-Historian recopié**, pas importé : schémas de la sauvegarde, règles de jour, client Data API, méthode du recalcul indépendant ; l'en-tête de chaque fichier recopié cite le fichier et le commit d'origine ; adaptations notées (04-SOURCES §5) | Deux projets indépendants ; une évolution de YT-Historian se reporte consciemment (D-01 : une version de format inconnue est refusée) |
| D-27 | 07/12/2026 | **Node 26 exécute le TypeScript directement** (`node tools/x.ts`) : imports relatifs avec l'extension `.ts`, syntaxe effaçable seulement (`erasableSyntaxOnly`) | Comme D-34 de YT-Historian : pas d'étape de build pour la préparation |
| D-28 | 07/12/2026 | **Fuseau fixe Europe/Paris** pour le jour local, écrit dans le dataset (`timeZone`) ; pas celui du système | Le vocabulaire le fixe (D-16) ; le résultat ne dépend pas de la machine |
| D-29 | 07/12/2026 | **Clé de la Data API** dans `.env` (`YOUTUBE_API_KEY`), lue par Node seulement, jamais préfixée `VITE_` ; budget de quota (§5.3) ; une session n'appelle l'API qu'avec mon accord | La clé n'atteint jamais le navigateur ni le dépôt ; le quota est limité |
| D-30 | 07/12/2026 | **Doublons signalés, pas retirés** (D-08) : la préparation compte les jours de synchro qu'un visionnage du Takeout couvre (son jour local ou son jour UTC, règle de `watch-days.ts` de YT-Historian) ; le rapport et un bandeau de l'interface les signalent, sans les retirer | YT-Historian les retire depuis sa base version 3 ; une sauvegarde plus ancienne les contient encore, et le tableau de bord ne corrige pas la source |
| D-31 | 07/12/2026 | **Phases P0 à P8** (02-PHASES) : données et couche de requêtes ; coquille ; accueil et calendrier ; heures et séances ; chaînes et vidéos ; relation avec les chaînes ; rétrospective ; Data API ; Takeout facultatif | Découpage validé le 07/12 |
| D-32 | 07/12/2026 | **Git** : une branche par phase, fusion dans `main` en fin de phase verte ; **push seulement avec mon accord** ; CI GitHub Actions sous Windows (typecheck, lint, test, build), sans aucune donnée | Dépôt public : rien ne part sans que je l'aie vu |
| D-33 | 07/12/2026 (P0) | **Cas limites de la barre (D-17)** : chaque ligne de relevés donne deux relevés de même valeur, à `observedAt` et à `confirmedAt` ; un relevé appartient au visionnage de **son jour local** s'il y en a un, quelle que soit l'heure, sinon au dernier visionnage d'avant ; plusieurs relevés pour un visionnage : le plus récent (à égalité d'instant, la ligne la plus récente) ; un relevé `null` (YouTube n'affichait pas de barre) rend le visionnage « sans barre » ; une position du suivi de lecture sans `percent` donne position / durée × 100 (durée de la ligne, sinon de la vidéo), au plus 100, et sans aucune durée la ligne est ignorée et comptée ; un relevé antérieur au premier visionnage est ignoré et compté. `lastBar` d'une vidéo : la valeur de son relevé le plus récent | Un visionnage est une vidéo × un jour : sa première ouverture exacte peut suivre une vue sur téléphone du même matin. `confirmedAt` prouve que la même barre a été revue après un nouveau visionnage (vidéo revue en entier). Mesuré sur ma sauvegarde (chiffres dans `private/`) : les variantes (jour ou instant, avec ou sans `confirmedAt`) ne changent aucun total d'heures et de façon négligeable le nombre de visionnages avec barre, d'où un choix sans question |
| D-34 | 07/12/2026 (P0) | **Vidéo disparue = ni chaîne ni durée** ; les vidéos sans visionnage et les chaînes sans vidéo vue ne vont pas dans le dataset (comptées au rapport) | Définition littérale du §3 (dans la sauvegarde, ce sont exactement les vidéos `unavailable`) ; listes et chiffres ne portent que sur ce que j'ai regardé |
| D-35 | 07/12/2026 (P0) | **Ouvertures d'un visionnage** : deux ouvertures exactes de sources différentes à moins d'une heure d'écart sont une seule ouverture vue deux fois (règle 6 de YT-Historian) ; `opens` les compte après fusion ; l'heure du visionnage reste celle de sa première ouverture exacte | Le Takeout et le suivi de lecture peuvent voir la même ouverture ; `opens` ne change pas le nombre de visionnages |
| D-36 | 07/12/2026 (P0) | **Temps regardé arrondi à la seconde**, par visionnage, après le plafond | Totaux entiers, identiques quel que soit l'ordre des additions : l'écart nul du recalcul se vérifie exactement |
| D-37 | 07/12/2026 (P0) | **Contrat du dataset, version 1** (§6.2), fixé avec ces écarts à la forme proposée : pas de champ `api` (P7 l'ajoute, avec une nouvelle version si elle change le sens d'un champ) ; `publishedDayNum` ajouté ; `weekday` de 0 (lundi) à 6 ; `sources.builder` est une empreinte du code ; `report` détaillé ; visionnages triés par jour puis première ouverture. Schéma zod strict, le même à l'écriture et à la lecture, avec contrôle des indices, de l'ordre, de l'unicité vidéo × jour et de la cohérence heure / ouvertures | Ne pas figer la forme d'une Data API pas encore lue ; âge au visionnage sans analyse de date (D-19) ; une empreinte du code évite d'oublier un numéro de version |
| D-38 | 07/12/2026 (P0) | **Choix de la sauvegarde et réécriture** : `createdAt` lu dans l'en-tête de chaque fichier (quelques Ko décompressés ; le fichier entier si les champs n'y sont pas en premier) ; un fichier illisible est écarté et signalé, la plus récente des autres est prise ; la sauvegarde choisie est validée entière, et un défaut arrête tout sans rien écrire. Pas de réécriture si les empreintes sont inchangées (nom, `createdAt`, version et SHA-256 de la sauvegarde ; SHA-256 du code de préparation), sauf `--force` | Une sauvegarde automatique interrompue ne bloque pas le tableau de bord ; une sauvegarde lisible mais invalide signale un changement de YT-Historian, à voir. L'empreinte du code refait le dataset dès que la préparation change |
| D-39 | 07/12/2026 (P0) | **Couche de requêtes** (§2.3) : colonnes typées préparées une fois par dataset ; temps regardé de chaque visionnage, puis sélection par les filtres (jour local `today` donné par l'appelant) ; tranches jour, semaine, mois, année, chaîne, vidéo, par jours et identifiants YouTube ; chiffres clés au total et par année (§3). « 12 derniers mois » : du lendemain du même jour un an plus tôt à aujourd'hui ; un filtre de durée actif écarte les vidéos de durée inconnue | Une seule voie de calcul, pure et testée (D-21) ; sur mon dataset, sélection et chiffres clés prennent une dizaine de ms, loin des 200 ms |
| D-40 | 07/12/2026 (P0) | **Recalcul indépendant `npm run verify`** : relit la sauvegarde brute (node:zlib et JSON.parse, sans zod) et refait jour local, visionnages, barre et temps regardé par ses propres boucles, sans rien importer de `src/core` ni de `src/ingest` (seule la comparaison passe par la couche de requêtes) ; compare au total et par année cinq variantes : deux méthodes × deux règles « sans barre » au plafond par défaut, et sans les vidéos disparues ; refuse une sauvegarde dont l'empreinte n'est pas celle du dataset ; mesure la couche de requêtes | Méthode d'`independentStats` de YT-Historian (D-26) ; la règle de la barre, la plus fragile, est ainsi écrite deux fois |
| D-41 | 08/12/2026 (P1) | **Mise en page** (maquette validée) : barre latérale réservée aux réglages et filtres globaux (sauvegarde lue et sa date, pastilles, filtres, temps regardé, thème) ; barre du haut avec la navigation entre les pages de §1 (une page vide dit la phase qui la remplit) et la recherche ; panneau à droite, par-dessus la page sans la bloquer, pour « détailler », la recherche et les fiches, empilés et gardés dans le fragment de l'URL ; « Les chaînes » et « Les vidéos » portent les listes complètes dès P1 ; accueil provisoire : chiffres clés et temps regardé par année (figure et tableau). Style : CSS natif, police du système, **accent rouge de YouTube** (`#cc0000` / `#ff0000` en clair, `#ff4e45` en sombre), une série seule en rouge | Une barre latérale moins longue que si elle portait aussi la navigation ; le panneau garde la page en vue et les filtres utilisables ; le rouge : mon choix après la maquette (bleu proposé) |
| D-42 | 08/12/2026 (P1) | **Complétion par la barre de chaque visionnage** (D-17), pas par `lastBar` : complétion moyenne d'une chaîne = moyenne des barres de ses visionnages retenus qui en ont une ; progression d'une vidéo = barre de son dernier visionnage retenu qui en a une ; un visionnage sans barre ne compte pas, quel que soit le réglage « sans barre ». Reprise par P4 (rétention, répartition) et P5 (badges 🎯 et 👋) | Mesuré sur ma sauvegarde (chiffres dans `private/`) : sur tout l'historique les deux règles coïncident (écart médian nul, quelques points au plus, aucun badge changé) ; avec une période, `lastBar` attribue à une année la barre d'une revue plus tardive ; c'est la barre du temps « effectivement regardé » |
| D-43 | 08/12/2026 (P1) | **Pastilles** : une par filtre actif et une par réglage du temps regardé différent de son défaut (méthode ; « sans barre », seulement avec la méthode de la barre ; plafond) ; un clic la remet à son défaut ; « Tout retirer » dès deux pastilles (le thème n'est pas concerné) | Ces réglages changent aussi les chiffres : ils doivent se voir en permanence |
| D-44 | 08/12/2026 (P1) | **Les fiches et la recherche suivent les filtres globaux**, comme toute figure ; une fiche le rappelle quand un filtre est actif | La règle commune de 02 ; la fiche d'une chaîne ouverte depuis une année montre cette année |
| D-45 | 08/12/2026 (P1) | **Filtre « exactement / au moins / au plus n »** des listes : vidéos vues pour les chaînes, visionnages pour les vidéos | Lecture du catalogue §2 pour chaque liste |
| D-46 | 08/12/2026 (P1) | **État** : une fabrique `createAppState` (signaux, pas de globales : chaque test a le sien) ; temps regardé et sélection en deux `computed` (un filtre ne refait pas le temps regardé) ; `today` calculé à l'ouverture ; route `#/<page>?…` (identifiants de pages en anglais, tranches `sorte:valeur`, entrées invalides ignorées) ; la première synchronisation remplace l'entrée de l'historique | Mesuré : un changement de filtre recalcule et redessine la page en quelques dizaines de ms (sans séparer davantage `select`) |
| D-47 | 08/12/2026 (P1) | **`npm start`** (`tools/start.ts`, `src/serve/`) : `ingest()` de P0 (message quand il refait le dataset) ; s'il échoue, l'ancien dataset s'il existe, en le disant avec sa date, sinon arrêt ; build par l'API de Vite si l'empreinte des sources de l'interface a changé (`src/` hors `ingest/` et `serve/`, `index.html`, `vite.config.ts`, `tsconfig.json`, `package-lock.json`), gardée dans `node_modules/.cache/yohida/` ; `vite preview` sur `localhost:4173`, le port suivant s'il est pris ; Chrome cherché aux emplacements de Windows, sinon le navigateur par défaut ; options `--backup`, `--force`, `--no-open`, `--port` | Comme l'empreinte du code de préparation (D-38) : ni préparation ni build quand rien n'a changé ; `dist/` ne contient que ce que reçoit le navigateur |
| D-48 | 08/12/2026 (P1) | **Service du dataset** : un intergiciel (dev et preview) sert `GET`/`HEAD /data/dataset.json` (`no-store`) et répond 404 à tout autre chemin sous `/data`, quelle que soit sa casse ; le serveur de dev refuse aussi `data/`, `private/`, les notes de cadrage et les sauvegardes (`server.fs.deny`) ; pas de `public/` ; politique de sécurité du contenu dans `index.html` : images de `i.ytimg.com` et `yt3.ggpht.com` seulement, aucune autre origine | Le serveur de dev sert la racine du projet : il ne doit rien laisser voir de personnel, même sur localhost ; la politique rend la règle « aucune requête vers l'extérieur » vérifiable par le navigateur |
| D-49 | 08/12/2026 (P1) | **Tests de composants** : happy-dom 21.0.4 et `@testing-library/preact` 3.2.6 (versions de YT-Historian, D-24), environnement choisi par fichier (`// @vitest-environment happy-dom`), ECharts remplacé par un factice (happy-dom ne dessine pas de canvas) ; Biome : `noDescendingSpecificity` coupée pour le CSS (fausses alertes du CSS imbriqué) | Le composant ECharts se teste par ce qu'il demande à ECharts (thème, options, clic → tranche) ; le dessin se vérifie en réel |
| D-50 | 08/12/2026 (P2) | **Période et base des moyennes** (proposition validée) : **aucune figure n'ignore la période**. **Historique** : du premier visionnage du dataset au jour local de la sauvegarde ; **jours de la période** : la période coupée à l'historique (§3). Moyennes : par jour = total ÷ jours de la période, par jour actif = total ÷ jours actifs, par mois et par an = par jour × 365,25 / 12 et × 365,25 ; « vidéos » y compte les visionnages ; les autres filtres ne changent pas la base, écrite sous le tableau. Calendrier : une année entière, jours hors période grisés ; avec « 12 derniers mois », cette fenêtre est proposée d'abord, puis les années de la période. Vidéos disparues : la période seule (les autres filtres les écartent toutes par construction). Suites et pauses : coupées par une borne de la période, seule leur partie dedans compte ; rien avant le premier visionnage ; une pause jusqu'au jour de la sauvegarde est « en cours ». Course : cumul depuis le début de la période. Année du nuage : ne fait que réduire la période. Le tableau de chaque figure est dans 02 §P2 | Une figure qui ignorerait un filtre surprend et contredit les autres ; la même base pour toutes les échelles se dit en une phrase ; les jours sans visionnage jusqu'à la sauvegarde sont connus (la synchro est quotidienne), ceux d'avant le premier visionnage ne le sont pas |
| D-51 | 08/12/2026 (P2) | **Tranche `days`** : `{ kind: 'days', from, to }`, jours `AAAA-MM-JJ`, bornes incluses, `from ≤ to` ; `days:AAAA-MM-JJ..AAAA-MM-JJ` dans l'URL ; libellé « Du … au … » (« Le … » pour un jour). Ce qu'ouvre chaque clic : logo ou barre du nuage → la chaîne (et l'année du nuage) ; jour du calendrier ou jour record → le jour ; chaîne de l'année → la chaîne sur la fenêtre affichée (l'année, ou les 12 mois par `days`) ; barre de la timeline → son jour, sa semaine ou son mois ; suite → ses jours ; pause → ses jours avec le jour d'avant et celui d'après ; barre de la course → la chaîne, du début de la période à la fin du mois montré ; année → l'année | Une seule sorte pour toute plage, en jours (comme les autres tranches, elle survit à une reconstruction du dataset) ; une pause seule ouvrirait une liste vide, ses bords disent ce qui l'encadre ; la barre d'une course est un cumul |
| D-52 | 08/12/2026 (P2) | **Nuage des logos** : aire d'un logo proportionnelle à sa valeur (temps regardé ou vidéos vues), rayon minimal pour les plus petits ; placement « front-chain » (Wang et al., 2006, tel que `packSiblings` de d3-hierarchy, licence ISC, l'implémente), réécrit sans dépendance ; logos en éléments HTML par-dessus la carte (transitions CSS, survol, `no-referrer`), initiales sur une teinte tirée de l'identifiant pour une chaîne sans logo ; l'histogramme est un classement ECharts avec les logos dans les étiquettes ; forme, mesure, 50 / 100 et année sont des choix locaux de la figure, non gardés dans les réglages (§6.3 inchangé). Tous mes logos viennent de `yt3.ggpht.com` : pas de nouvelle origine (D-48) | Un rayon proportionnel exagère les grands ; le front-chain donne un nuage compact et stable en quelques ms ; une image HTML reste nette et garde sa politique de référent ; ne pas changer le contrat des réglages pour un choix de vue |
| D-53 | 08/12/2026 (P2) | **Calendrier** : quatre niveaux d'un seul rouge (du clair au foncé en thème clair, l'inverse en sombre), vérifiés par les contrôles ordinaux de la méthode dataviz (luminosité monotone, écarts visibles, contraste du premier niveau) ; seuils : quartiles des valeurs des jours actifs de la période (les mêmes pour chaque année affichée), une case vide pour 0, une teinte à part pour hors période ; couleur par temps regardé ou par vidéos (bascule) ; cases carrées, la hauteur suit la largeur de la carte. Chaîne la plus regardée de la fenêtre, selon la même mesure : son total qui monte, ses jours marqués un à un par des points sur le calendrier, les quatre suivantes à côté (survol : leurs jours). Mouvement réduit du système : aucune animation (ECharts et CSS) | Une échelle linéaire écraserait tout sous quelques jours records ; une seule teinte pour une grandeur ; des seuils communs rendent les années comparables ; l'animation intègre la chaîne au calendrier comme le catalogue le demande |
| D-54 | 08/12/2026 (P2) | **Usage d'ECharts** : chaque option est fusionnée dans la précédente (`setOption` sans `notMerge` ; une figure donne toujours les mêmes clés), création et `setOption` dans `useLayoutEffect` ; zoom de la timeline par la glissière seulement (ses poignées, ou y tracer une plage) ; axes du temps en UTC sur des jours à minuit UTC, dates en français par `registerLocale` ; modules ajoutés : carte de chaleur, nuage de points, calendrier, glissière de zoom, échelle de couleurs par morceaux ; `<meta name="referrer" content="no-referrer">` dans `index.html` pour les logos chargés par ECharts | La fusion anime les transitions au lieu de tout redessiner ; `useEffect` de Preact attend l'image suivante, le dessin arrivait une image en retard ; un zoom « inside » arrête la molette de la page quels que soient ses réglages (vu dans le code d'ECharts 6) ; l'heure de la machine ne doit pas décaler un jour ; les images de YouTube ne reçoivent pas l'adresse de la page |
| D-55 | 08/12/2026 (P2) | **Timeline et course** : la timeline montre temps regardé et vidéos en deux bandes qui partagent l'axe du temps et le zoom, sans second axe de valeurs ; pas jour, semaine ISO ou mois, choisi par défaut selon la longueur de la période (plus de 730 jours : mois ; plus de 120 : semaine ; sinon jour), modifiable ; chaque barre au milieu de son pas. Course : les 10 premières chaînes, un mois toutes les 450 ms, tri en continu d'ECharts (`realtimeSort`), glissière du mois, Lecture / Pause / Rejouer ; à égalité, la chaîne arrivée la première à sa valeur ; une chaîne encore à 0 n'est pas nommée | Jamais deux échelles sur un axe (méthode dataviz) ; le pas par défaut donne rarement plus d'une centaine de barres, lisibles, et le zoom affine ; un mois par demi-seconde fait lire une année en 6 s |
| D-56 | 08/12/2026 (P3) | **Journée de 5 h à 5 h** (proposition validée, mesurée sur mes données) : pour les figures de l'heure, un visionnage avant 5 h appartient à la journée de la veille : plage d'activité, jour et début des séances, lignes de la carte heure × jour (la nuit du vendredi au samedi est sur la ligne du vendredi). La répartition par heure garde les heures de l'horloge, son axe commence à 5 h ; la répartition par jour de la semaine garde le jour du calendrier. Le `day` du dataset et les autres pages ne changent pas | 5–6 h est le creux de ma journée ; une bonne part des visionnages d'après minuit continuent une séance de la soirée ; coupées à minuit ou à 2 h, beaucoup de journées auraient une plage de près de 24 h et des séances seraient coupées en deux, presque aucune à 5 h (mesures dans `private/`) |
| D-57 | 08/12/2026 (P3) | **Séance** (proposition validée) : suite maximale de visionnages à l'heure connue, dans l'ordre de leur première ouverture, chacun ouvert moins de 30 min (strictement) après la **fin estimée** la plus tardive de la séance jusque-là (ouverture + temps regardé selon les réglages) ; durée : de la première ouverture à la fin estimée la plus tardive ; un visionnage isolé est une séance d'un seul (la figure en donne la part) ; une séance appartient à la journée de son début ; début typique : médiane des débuts sur la journée, avec les quartiles. Écarts mesurés sur les instants, pas sur l'horloge (changements d'heure). **Pas de nouvelle version du dataset** pour les ouvertures suivantes d'un visionnage | Mesurer l'écart d'un début au suivant couperait toute vidéo de plus de 30 min ; avec la fin estimée, un seuil de 29 ou 31 min change à peine le nombre de séances ; les ouvertures suivantes perdues par le dataset ne touchent qu'une très petite part des visionnages et des séances (mesures dans `private/`) |
| D-58 | 08/12/2026 (P3) | **Plage d'activité et part de la journée** (proposition validée) : plage d'une journée qui a au moins un visionnage à l'heure connue = de sa première ouverture à sa fin estimée la plus tardive. Part de la plage regardée = somme des temps regardés ÷ somme des plages (temps regardé moyen d'une journée ÷ plage moyenne), sur les visionnages à l'heure connue ; la part des journées au-delà de 100 % (vidéos qui se chevauchent, comptées en entier) est dite sous la figure. Part de 24 h = moyennes de D-50 par jour et par jour actif ÷ 24 h, sur tous les visionnages ; une barre de 24 h montre une journée active moyenne (temps regardé, reste de la plage, reste des 24 h) | « Du premier au dernier visionnage » donnerait une plage nulle aux journées d'un seul visionnage ; le rapport des moyennes ne se laisse pas emporter par les journées courtes ; la part de 24 h reprend la base des moyennes de l'accueil |
| D-59 | 08/12/2026 (P3) | **Couverture de l'heure** (seuil validé) : chaque figure qui dépend de l'heure affiche « heure connue pour x % des visionnages de la période » (au dixième de pour cent, arrondi vers le bas, avec les comptes, selon tous les filtres) ; en dessous de **90 %**, un avertissement qui dit d'où viennent les visionnages sans heure. La répartition par jour de la semaine utilise tous les visionnages. *Avertissement reformulé par D-85 : les visionnages sans heure sont ceux que « Mon activité » n'a pas datés* | Les visionnages sans heure sont ceux faits hors de Chrome (connus par la seule synchro) : dès qu'il en manque un dixième, la répartition des heures penche vers les heures passées sur l'ordinateur ; arrondir vers le bas n'affiche jamais 90 % sous le seuil ; sur mes données, seules des périodes récentes passent sous le seuil |
| D-60 | 08/12/2026 (P3) | **Tranches et figures de l'heure** : tranches `{ kind: 'hour', hour }` (0–23, heure de l'horloge de la première ouverture, visionnages à l'heure connue), `{ kind: 'weekday', weekday }` (0 = lundi, jour du calendrier, tous les visionnages), `{ kind: 'session', from, to }` (instants ISO des premières ouvertures du premier et du dernier visionnage, bornes incluses, `from ≤ to`) ; dans l'URL `hour:1`, `weekday:5`, `session:<instant>..<instant>` ; libellés « De 1 h à 2 h », « Les samedis », « Séance du … à … ». Une case de la carte s'ouvre sur jour du calendrier + heure : la case « nuit du vendredi au samedi, 1 h » ouvre « Les samedis · De 1 h à 2 h ». Répartition par heure : part des visionnages ou du temps regardé à l'heure connue, le temps d'un visionnage compté dans son heure de début ; par jour de la semaine : moyenne par jour de ce type dans les jours de la période ; carte : moyenne par jour du type de sa ligne, les quatre niveaux du calendrier (D-53) aux quartiles des cases non vides ; une bascule « temps regardé / vidéos » par carte ; les dix plus longues séances ouvrent leurs vidéos. `prepareDataset` lit `at` une fois par dataset (`atMs`), jamais dans une boucle de calcul (D-19) | Les tranches reprennent ce que le dataset précalcule (heure et jour locaux) et survivent à une reconstruction ; une part, et des moyennes par jour de la semaine, restent justes sur une période courte ou peu couverte ; la même échelle que le calendrier se lit sans légende nouvelle ; les instants rendent les écarts des séances justes aux changements d'heure |
| D-61 | 08/12/2026 (P4) | **Découverte face aux filtres** (proposition validée, mesurée sur mes données) : la découverte d'une chaîne est le jour de son premier visionnage sur **tout le dataset**, quels que soient les filtres (colonne `channelDiscovery` de `prepareDataset`) ; les filtres ne décident que des chaînes montrées. « Découvertes » : les chaînes de la sélection découvertes dans les jours de la période, par année de découverte, et leurs moyennes par mois et par an sur les jours de la période (D-50) ; un clic sur une année ouvre la tranche `discovered`. « Suivies depuis le plus longtemps » : de la découverte à la dernière vue retenue dans la période, pour les chaînes vues dans la période | Recalculée sous un filtre, la découverte d'une chaîne changerait d'année avec un réglage de durée ou de temps minimal, ce qui n'a pas de sens pour un « premier jour » ; les écarts mesurés restent petits, sauf sous un filtre de durée, où ils deviendraient trompeurs (mesures dans `private/`) |
| D-62 | 08/12/2026 (P4) | **Rétention** (seuils validés, rendus réglables à ma demande) : complétion d'une chaîne (D-42) arrondie au pour cent, comme les listes l'affichent ; **finie** à partir de 90 %, **abandonnée** jusqu'à 35 %, parmi les chaînes d'au moins **10 barres** retenues. Nouvelle section `retention` des réglages (`finishedMin` 1–100, `abandonedMax` 0–99 et inférieur à `finishedMin`, `minBars` 1–1 000), réglée dans « Réglages avancés » de la barre latérale par paliers ; une valeur hors défaut affiche une pastille qui la remet aux défauts ; « Tout retirer » aussi. Version des réglages inchangée (section ajoutée, lecture tolérante). La carte montre la complétion moyenne des barres retenues, les chaînes comptées, finies et abandonnées, un nuage complétion × barres (échelle logarithmique, les chaînes sous le minimum en pâle) et les deux listes (finies : la plus haute d'abord ; abandonnées : la plus basse ; à égalité, plus de barres, puis la règle des vidéos) | La barre est très bimodale (vue jusqu'au bout ou juste ouverte) : sous une dizaine de barres, la complétion d'une chaîne est surtout du bruit d'échantillon ; arrondir évite qu'une chaîne affichée « 90 % » ne compte pas comme finie ; le seuil reste un choix, d'où le réglage (mesures dans `private/`) |
| D-63 | 08/12/2026 (P4) | **Règle commune des égalités** (point ouvert de P2, proposition validée) : un classement range par sa mesure, puis par l'autre mesure (chaînes : vidéos distinctes ↔ temps regardé ; vidéos : visionnages ↔ temps regardé), puis par la première vue la plus ancienne dans la sélection, puis par l'ordre du dataset (`compareChannels`, `compareVideos`, `query/rank.ts`) ; un classement sur une autre valeur (durée, date de publication, ancienneté du suivi, complétion) départage de même après elle. Le sous-titre de chaque figure dit ce qui départage ; quand la coupe d'un top tombe dans une égalité, la figure dit « + k autres à égalité (valeur) ». Les k premiers se choisissent en une passe (`topBy`), sans trier toutes les lignes. Exception : la course des chaînes garde D-55. Les chaînes en tête du calendrier (P2) suivent la même règle | Le n° 1 par temps et par vidéos d'une année diffèrent souvent, et les petites valeurs (visionnages, vidéos) s'égalisent souvent à la coupe d'un top : une règle annoncée rend le classement stable et lisible, et le compte des ex aequo évite de laisser croire qu'un seul mérite la dernière place |
| D-64 | 08/12/2026 (P4) | **Classes et nouvelles tranches** : durée en neuf classes (1 min ou moins, 1–4, 4–10, 10–15, 15–20, 20–30 min, 30 min–1 h, 1–3 h, plus de 3 h ; min exclu, max inclus) ; âge au visionnage en jours, en douze classes (avant la publication, le jour même, 1 j, 2 j, 3–7 j, 8–30 j, 1–3 mois, 3–6 mois, 6–12 mois, 1–2 ans, 2–5 ans, 5 ans et plus ; bornes incluses) ; barre par dizaines (« 10 % » = de 0 à 10 %). Répartition en part des visionnages ou du temps regardé (bascule ; la barre en visionnages seulement), carte années × classes aux quatre niveaux du calendrier (D-53) ; les visionnages sans valeur sont comptés à part et le texte le dit ; médianes de la durée et de l'âge. Tranches `duration`, `age`, `bar` (bornes numériques, `null` = ouverte) et `discovered` (jours) ; dans l'URL `duration:600..900`, `age:..-1`, `bar:..10`, `discovered:2021-01-01..2021-12-31` ; libellés « Vidéos de 10 à 15 min », « Vues avant leur date de publication », « Barre de 0 à 10 % », « Chaînes découvertes en 2021 » | Des classes à la mesure de ce que je regarde (la plupart entre 4 et 30 min) plutôt que des pas égaux ; un âge négatif existe (vidéo republiée, première diffusion) et garde sa classe ; une tranche par classe rend chaque barre et chaque case cliquable sans nouvelle notion |
| D-65 | 08/12/2026 (P4) | **Extrêmes et figures des vidéos** : la plus longue se cherche **sous le plafond** du temps regardé (D-09) ; le nombre de vidéos au-delà est affiché et ouvre leur liste (tranche `duration` au-delà du plafond) ; plus courte et plus ancienne (date de publication) parmi les vidéos de durée ou de date connue ; cinq par liste. « Les plus revues » : les dix vidéos vues le plus de jours différents (au moins deux), à égalité le temps regardé ; à côté, la première vidéo vue de la période. « Combien de chaînes ? » : au moins n et plus de n vidéos pour n = 1, 2, 5, 10, 20, 50, 100 ; une ligne règle le filtre « au moins n » de la liste complète. Concentration : part du temps regardé des 10 premières chaînes, sur la sélection et année par année | Les plus longues sans plafond ne sont que des directs aux durées absurdes, que la sorte de la vidéo ne repère pas (mesuré : aucune n'est `live`) ; le plafond est déjà le réglage qui les neutralise |
| D-66 | 08/12/2026 (P5) | **Badges face aux filtres** (proposition validée, mesurée sur mes données) : un badge est un fait de **toute la relation** avec une chaîne, jugé sur tous les visionnages du dataset quels que soient les filtres (comme la découverte, D-61) ; 💔 se juge au jour de la sauvegarde ; ❤ par temps regardé suit les réglages du temps regardé. Les filtres ne décident que des chaînes montrées ; la carte « Les badges » dit « sur n au total » quand la sélection en montre moins. Calculés **une fois** par dataset, temps regardé et seuils (`channelBadges`, un `computed` de l'état, jamais par ligne ni par figure), en une passe par chaîne. Nouvelle section `badges` des réglages (§6.3), réglée dans « Réglages avancés », pastille hors défauts. Badges affichés partout où une chaîne apparaît, avec une infobulle qui dit pourquoi ; tranche `{ kind: 'badge', badge }` (URL `badge:crush`, libellé « Chaînes ⚡ Coup de foudre »), filtre « chaînes ayant tel badge » de la liste des chaînes | Un badge qui changerait avec le filtre de période ne décrirait plus la relation (une chaîne délaissée depuis des années deviendrait « fidèle » sur ses bonnes années) ; mesurés sur l'historique, les comptes par badge restent de quelques chaînes à une centaine ; une seule passe tient dans la marge des 200 ms (mesures dans `private/`) |
| D-67 | 08/12/2026 (P5) | **🎯 et 👋 par la rétention** (proposition validée) : 🎯 Je finis tout et 👋 Zappée sont les classes « finie » et « abandonnée » de la rétention (D-62), avec ses seuils et son minimum de barres, appliquées à toute la relation (D-66) ; pas de seuils en double dans la section `badges` | Deux réglages pour la même notion se contrediraient ; la rétention et les badges disent la même chose d'une chaîne quand la période est « tout » |
| D-68 | 08/12/2026 (P5) | **🔁 Retour de flamme** (règle du cadrage resserrée après mesure, validée) : au moins **5 vidéos distinctes vues avant** une pause d'au moins 1 an sans rien, puis au moins 5 vidéos distinctes dans les 30 jours du retour (fenêtre réglable, la même que celle du départ) ; le retour le plus récent est celui que raconte la fiche | Mesurée sur mes données, la règle du cadrage comptait surtout des chaînes vues une fois, par hasard, des années avant d'être vraiment découvertes : un « retour » suppose une relation avant la pause (mesures dans `private/`) |
| D-69 | 08/12/2026 (P5) | **Chemins de découverte** (hypothèse vérifiée sur mes données, validée) : figure « Comment je découvre ». Le premier visionnage d'une chaîne sur tout le dataset (sa découverte, D-61) est placé dans les **séances de la sélection** (D-57) : seule dans sa séance, en début de séance, juste après une chaîne déjà connue avant la séance, **en cascade** (juste après une chaîne elle-même découverte dans la séance), juste après une vidéo disparue ; sans heure, ou écarté par les filtres, il est compté à part. Pour les chaînes de la sélection découvertes dans les jours de la période : la part de chaque façon par année de découverte, la couverture de l'heure (avertissement sous 90 %, D-59) et les chaînes qui en ont fait découvrir le plus (découvertes d'au moins 5 vidéos). Tranche `{ kind: 'path', how }` (URL `path:cascade`) | Mesurée, l'hypothèse du cadrage tient pour la plupart des découvertes (une chaîne regardée juste avant dans la séance), mais il faut distinguer une chaîne déjà connue d'une autre découverte de la même séance : la cascade est une façon à part entière ; les découvertes seules ou en début de séance n'ont pas de chemin et le disent ; l'heure est connue pour presque toutes les découvertes (mesures dans `private/`) |
| D-70 | 08/12/2026 (P5) | **Histoire d'une chaîne face aux filtres** (point ouvert de P1, proposition validée) : en tête de sa fiche, l'histoire raconte **toute la relation** — une frise des visionnages mois par mois de la découverte à la sauvegarde, les mois hors de la période grisés (comme le calendrier, D-50), et une phrase tirée des mêmes faits que ses badges (découverte et son chemin, départ ou coup de foudre, pic, retour de flamme, années, délaissée ou toujours là) ; ses badges et leurs raisons. La frise remplace la courbe mensuelle de la fiche (P1). Le reste de la fiche suit les filtres, comme avant (D-44). Un clic sur un mois ouvre la chaîne sur ce mois | Une histoire coupée par un filtre se contredirait avec les badges affichés juste au-dessus ; griser plutôt que couper montre où tombe la période dans la relation |
| D-71 | 08/12/2026 (P5) | **Définitions précisées** (annoncées avec les propositions, validées) : ⚡❤️ = un départ d'au moins 10 vidéos et au moins 3 années civiles, sans la part de 40 % (⚡ et ⚡❤️ sont indépendants) ; 🗄️ exige ⚡, et au moins 60 % des vidéos du départ **de date de publication connue** avaient plus d'un an quand je les ai vues ; 📅 se mesure sur les visionnages de date de publication connue (au moins 10, dont 50 % à 2 jours ou moins) ; ❤ = les 10 premières de tout l'historique par la règle des égalités (D-63) et la n° 1 de chaque année, mesure réglable (temps regardé par défaut, ou vidéos). Figures : le mur des coups de foudre, fidélité ou passade et la durée de vie décrivent toute la relation, la sélection choisissant les chaînes (comme les badges) ; les ères, les amours et les chemins suivent tous les filtres. Ères : un trimestre garde sa n° 1 et les chaînes à 80 % au moins de sa valeur (trois au plus). Fidélité ou passade : les chaînes d'au moins 2 vidéos (les autres comptées à part). Durée de vie : huit classes (un seul jour, 1–6 j, 1–4 semaines, 1–3 mois, 3–12 mois, 1–2 ans, 2–5 ans, plus de 5 ans), médianes de toutes les chaînes et de celles d'au moins 2 vidéos, relations en cours ; tranche `{ kind: 'lifespan', min, max }` (URL `lifespan:30..89`) | La part de 40 % excluait presque toutes les chaînes devenues fidèles, dont le départ pèse peu dans tout ce que j'en ai vu ; une date inconnue ne dit ni « frais » ni « vieux » ; un nuage limité aux chaînes d'au moins 2 vidéos reste lisible (une seule vidéo ne dit rien de la fidélité) ; 80 % fait apparaître les trimestres partagés sans noyer la frise |
| D-72 | 08/12/2026 (P5) | **Dessin des figures de toute la relation** : le nuage « Fidélité ou passade » (un point par chaîne d'au moins 2 vidéos : des milliers possibles) est dessiné en mode « large » d'ECharts — une série par groupe (⚡, 🏛️, les deux, les autres) et par classe de taille (cinq tailles selon le temps regardé), toujours toutes présentes pour garder la même forme d'options (D-54), sans animation ; une série vide reste hors de ce mode (`largeThreshold: 1`), car ECharts 6 cesse de dessiner le nuage quand une série « large » vide est fusionnée. Les figures de toute la relation (badges, mur, fidélité, durée de vie) ne gardent que l'ensemble des chaînes montrées : un filtre qui le laisse inchangé ne les recalcule ni ne les redessine | Mesuré sur tout l'historique : en points ordinaires, même stylés par série, le nuage coûtait la moitié du redessin de la page et la poussait au-delà des 200 ms ; en mode « large », la page tient la cible. Une taille par classes reste lisible (la taille situe, elle ne se lit pas) ; l'infobulle et le clic gardent la chaîne exacte |
| D-73 | 09/12/2026 (P6) | **Infobulles d'ECharts échappées** (point ouvert de P5) : le HTML d'une infobulle ne se construit que par le gabarit `html` (`src/ui/charts/html.ts`), qui échappe tout texte ou nombre inséré et n'insère tel quel qu'une autre valeur `html` ; les options des figures prennent ce type, jamais une chaîne, et le formateur d'ECharts reçoit son texte | ECharts écrit l'infobulle dans la page telle quelle : un nom de chaîne ou de vidéo avec `<` ou `&` s'affichait mal (la politique de sécurité du contenu empêchait déjà tout script). Le type rend l'oubli impossible pour les infobulles à venir, dont celles de P6 ; les étiquettes en texte riche du canvas gardent `richText` |
| D-74 | 09/12/2026 (P6) | **La rétrospective est la période** (proposition validée, mesurée sur mes données) : « Mon année » montre l'année de la période de la barre latérale quand c'est une année civile de l'historique ; choisir une année (flèches, années de la barre d'année, cartes du sommaire, année d'avant du tableau) règle la période de toutes les pages, avec sa pastille, et « Toutes » la remet à « Tout ». Toute autre période (tout, 12 derniers mois, plage, année hors de l'historique) montre le sommaire : une carte par année, l'année entière avec les autres filtres. Les autres filtres et les réglages du temps regardé s'appliquent comme partout ; les badges restent ceux de toute la relation (D-66) | Les chiffres d'une année sont ceux des autres pages pour cette période par construction, et le clic pour détailler et les fiches (D-44) restent justes sans exception ; une année propre à la page aurait demandé que le panneau et les fiches ignorent aussi la période (sinon, période 2022 et clic sur une chaîne de 2023 : liste vide) ; D-50 tient |
| D-75 | 09/12/2026 (P6) | **Comparaison sur les mêmes jours** (proposition validée) : la rétrospective compare une année à la précédente sur leurs mêmes jours (§3), avec les mêmes autres filtres ; seule cette comparaison lit hors de la période. Première année : marquée (« depuis le … »), sans comparaison, « toutes les chaînes y sont découvertes » ; année en cours : marquée (« jusqu'au … »), comparée du 1er janvier au même jour de l'année d'avant. Évolution en pour cent (en différence pour les ⚡, en points pour une part), flèches ▲ ▼ = en couleur neutre | Mesuré sur mes données : pour deux années entières, année entière, mêmes jours et moyenne par jour donnent le même résultat ; pour une année partielle (l'année en cours, et l'année qui suit une première année partielle), l'année entière fausse nettement la comparaison ; regarder plus n'est ni bien ni mal (mesures dans `private/`) |
| D-76 | 09/12/2026 (P6) | **Contenu et mise en page de la rétrospective** (maquette validée) : une page longue en cinq chapitres de cartes sous une barre d'année qui reste en haut. 1. Chiffres clés de la vue d'ensemble, jours actifs et moyenne par jour, chacun avec son évolution. 2. Les 10 premières chaînes (temps regardé ou vidéos, D-63), leurs badges, leur rang de l'année d'avant (▲ ▼ =), « nouvelle » (découverte dans l'année) ou « de retour » (pas vue l'année d'avant sur les mêmes jours) ; entrées et sorties du top 10, concentration (D-65), n° 1 des deux années. 3. Jours records de la vue d'ensemble, avec la chaîne la plus vue ce jour-là ; mois par mois (temps regardé, l'année d'avant en pâle sur les mêmes jours, non cliquable). 4. Découvertes (D-61) et part du temps de l'année sur elles, les 5 plus regardées, les ⚡ découverts dans l'année avec leur courbe (tuiles du mur de « Ma relation ») ou, sans ⚡, le plus beau départ (le plus de vidéos dans les premiers jours, D-71). 5. Tableau des deux années sur les mêmes jours. Sommaire : une carte par année (temps regardé et évolution, vidéos, chaînes, découvertes, mois, n° 1). Clic : la tranche de ce que l'élément désigne (année, chaîne et année, jour, mois, `discovered`, `badge` et `discovered`, 60 premiers jours d'un ⚡), ou l'année choisie (la période). Pas de diaporama | Un récit se lit de haut en bas ; tout vient des calculs des autres pages, d'où des chiffres égaux ; sur mes données, les dernières années n'ont aucun ⚡, d'où le plus beau départ à leur place |
| D-77 | 09/12/2026 (P7) | **Clé de la Data API** (proposition validée) : la clé part dans l'en-tête `X-Goog-Api-Key`, jamais dans l'adresse d'un appel ; `.env` n'est lu que par `src/ingest/api-env.ts`, par `util.parseEnv`, sans rien mettre dans `process.env` ; une clé mal formée est ignorée sans être répétée ; avec `--no-api`, `.env` n'est pas lu ; un `.env.example` vide est commité | Aucune URL, aucun journal ni message ne peut la contenir, et ni Vite ni un processus enfant ne la voient ; un test vérifie qu'aucun autre fichier ne lit `.env` |
| D-78 | 09/12/2026 (P7) | **Budget et moment des appels** (proposition validée) : 1 unité par appel `list` de 50 identifiants au plus, échecs et nouvelles tentatives compris ; **2 000 unités par jour de quota** (minuit, heure du Pacifique), réglable par `YOUTUBE_API_BUDGET` de 1 à 5 000 (la moitié du quota) ; unités du jour dans `quota.json`. `npm run ingest` et `npm start` demandent, avec une clé, les seuls identifiants absents du cache ; `--no-api` n'appelle rien (le cache est lu ; le rapport dit ce qui reste à demander et pour combien d'unités). Arrêt propre au budget, sur `quotaExceeded` (plus aucun appel ce jour de quota) ou sur une clé refusée ; trois nouvelles tentatives pour une erreur passagère ; le cache garde ce qui est reçu. Les sessions Claude lancent toujours `--no-api`, sauf mon accord | Le premier enrichissement tient en un lancement, avec une large marge, même si la clé partage le quota de l'extension ; ensuite quelques unités par jour, sans commande à penser à lancer |
| D-79 | 09/12/2026 (P7) | **Cache allégé** (proposition validée) : chaque élément est gardé tel que l'API le donne, validé par un schéma souple, sans la description, les miniatures ni les traductions ; entrées triées par identifiant | Des textes que rien ne lit ; une empreinte stable et une lecture rapide |
| D-80 | 09/12/2026 (P7) | **Vidéos disparues jamais demandées** (proposition validée) : la sauvegarde les marque déjà indisponibles ; une vidéo ou une chaîne que l'API ne connaît plus est gardée `found: false` dans le cache, jamais redemandée | Des unités pour une réponse connue d'avance |
| D-81 | 09/12/2026 (P7) | **Dataset version 2** (proposition validée) : un champ `api` par vidéo et par chaîne, les tables `categories` et `topics`, `report.api` et `sources.apiCache` (§6.2) ; l'API ne remplit aucun champ venu de la sauvegarde ; un dataset de version 1 est refusé (« relancer npm run ingest ») | Hors des vidéos disparues, la sauvegarde n'a aucun champ vide que l'API compléterait (mesuré) ; `npm run verify` reste comparable à la sauvegarde brute |
| D-82 | 09/12/2026 (P7) | **Définitions de l'API** (propositions validées) : langue, catégorie, sujets et grands thèmes, classes de vues et d'abonnés, abonnés masqués à part (§3) ; tranches `category`, `topic`, `language`, `views`, `subscribers`, `hidden` (§2.3) | Ce que l'API donne vraiment ; un abonné masqué n'est pas une petite chaîne ; une vidéo à plusieurs sujets compte pour chacun |
| D-83 | 09/12/2026 (P7) | **Pépites, catalogue, chiffres actuels** (propositions validées) : pépites, part du catalogue (§3) affichée « > 100 % » au-delà, chaînes les plus explorées parmi celles d'au moins 10 vidéos aujourd'hui, les 20 pépites aux moins de vues ; toute figure de l'API dit « chiffres actuels de YouTube, relevés le …, pas ceux de l'époque » et sa couverture quand elle n'est pas complète ; sans aucune réponse de l'API, une seule note remplace ses figures | Un chiffre d'aujourd'hui sur une vidéo vue il y a des années se lit mal sans le dire |
| D-84 | 09/12/2026 (P7) | **Chapitre 6 de la rétrospective** (point ouvert de P6, proposition validée) : « Thèmes et langues de l'année », les 5 premières catégories et les 3 premières langues par temps regardé, et leur évolution en points sur les mêmes jours de l'année d'avant (D-75) ; clic : `category` ou `language` + `year` | La page « Thèmes et langues » suit déjà la période ; le chapitre en donne l'essentiel dans l'histoire de l'année |
| D-85 | 14/12/2026 (P8) | **L'heure par « Mon activité »** (proposition validée ; révise D-13) : YT-HD n'importe pas de Takeout. YT-Historian lit « Mon activité » de Google après chaque synchro (ses D-78 à D-80) et donne l'heure exacte aux visionnages qu'il ne connaissait que par leur jour, sans en ajouter ; YT-HD lit sa sauvegarde en **version 3** (copies des schémas au commit `6555a40`, D-26) et traite ces instants (source `my_activity`) comme toute ouverture exacte : heure, minute, `at`, une ouverture, D-35 entre sources. Les jours de synchro couverts suivent `historyDay` (le jour que l'instant date) ; les doublons de D-30 restent ceux du Takeout. L'appareil (`devices`) n'entre pas dans le dataset. L'avertissement de D-59 dit désormais que les visionnages sans heure sont ceux que « Mon activité » n'a pas datés | La page est plus complète que le Takeout (elle a aussi les visionnages que le Takeout omet), continue, et ses instants sont ceux du Takeout à la seconde (mesuré) ; YT-Historian la lit déjà pour retirer les jours qu'elle date, si bien qu'une heure arrive sans aucune règle d'appariement dans YT-HD |
| D-86 | 14/12/2026 (P8) | **Dataset version 3** : `sources` des visionnages admet `my_activity` ; `report.hourFromActivity` compte les visionnages dont l'heure vient de « Mon activité » ; `sources.takeout` disparaît (aucun Takeout lu). Un dataset de version 2 est refusé (« relancer npm run ingest ») | Une valeur nouvelle dans une énumération change le contrat (§6.2) ; le nombre de visionnages et le sens des autres champs ne changent pas |

## 5. Garde-fous

### 5.1 Vie privée et dépôt public

- Jamais commités (`.gitignore`, test `test/repo-guards.test.ts`) : `data/` (dataset, cache de l'API, Takeout),
  `private/`, `*.yth-backup.json.gz`, `watch-history*.json`, `takeout*.zip`, `.env`, mes notes de cadrage.
- Rien de personnel dans le code, les tests, les docs ni les messages de commit (D-25) : fixtures synthétiques,
  identifiants inventés (vidéo `vid00000001`, chaîne `UC` suivi de 22 caractères factices), journal sans chiffres.
- `dist/` ne contient aucune donnée (D-20, test) ; les serveurs de Vite n'écoutent que sur `localhost` (jamais
  `--host`) ; ils ne servent de `data/` que `data/dataset.json`, et le serveur de dev refuse `data/`,
  `private/`, les notes de cadrage et les sauvegardes (D-48, test de l'intergiciel).
- L'interface ne fait aucune requête vers l'extérieur hormis les images de YouTube (miniatures, logos) ; ni
  télémétrie, ni police ou script tiers ; la politique de sécurité du contenu de `index.html` l'impose (D-48).
- Captures d'écran et extraits de mes données : dans la conversation ou `private/`, jamais dans le dépôt.

### 5.2 Clé de la YouTube Data API

- Dans `.env` (`YOUTUBE_API_KEY=…`), ignoré par git ; `.env.example`, vide, est commité (test).
- Lue par Node seulement, par `src/ingest/api-env.ts` et `util.parseEnv`, sans passer par `process.env` ;
  jamais une variable `VITE_*` (Vite n'expose que celles-là au navigateur) ; aucun autre fichier de `src/` ne
  lit `.env` ni ne nomme la clé hors de la préparation (test). Avec `--no-api`, `.env` n'est pas lu (D-77).
- Envoyée dans l'en-tête `X-Goog-Api-Key`, jamais dans l'adresse ; jamais écrite dans le dataset, le cache, un
  rapport ni un message d'erreur (les messages de l'API ne sont pas répétés ; test sur une fausse clé), ni
  recopiée dans la conversation. Les sessions ne lisent ni n'affichent `.env`.
- Clé d'API simple, sans OAuth : les appels sont en **lecture seule** et ne touchent pas mon compte. Méthodes
  admises : `videos.list`, `channels.list`, `videoCategories.list` ; toute autre est refusée par le client.
- Conseil du README (P7) : restreindre la clé à la YouTube Data API v3 dans la console Google Cloud.

### 5.3 Budget de quota

- Quota par défaut d'un projet : 10 000 unités par jour (remise à zéro à minuit, heure du Pacifique) ; une
  requête `list` coûte 1 unité pour 50 identifiants au plus.
- Chaque vidéo et chaque chaîne est demandée **une seule fois** : la réponse, ou son absence (vidéo supprimée),
  est gardée dans le cache (§6.4). Pas de rafraîchissement automatique ; un rafraîchissement explicite (par âge)
  pourra venir plus tard, avec son propre budget.
- Budget par jour de quota : **2 000 unités** par défaut, `YOUTUBE_API_BUDGET` dans `.env` de 1 à 5 000 (la
  moitié du quota) ; unités dépensées comptées dans `data/api-cache/quota.json`, échecs et nouvelles tentatives
  compris ; arrêt propre au budget, sur `quotaExceeded` (plus aucun appel ce jour de quota) ou sur une clé
  refusée, en gardant ce qui est déjà en cache (D-78).
- Appels : par `npm run ingest` et `npm start`, pour les seuls identifiants absents du cache, jamais pour une
  vidéo disparue (D-80) ; `--no-api` les empêche, et les sessions Claude s'en servent toujours, sauf mon accord.
  Le rapport de la préparation dit les unités dépensées, ou ce qui reste à demander et pour combien d'unités.
- **Aucune session ne lance un appel qui dépense du quota sans mon accord** ; les tests utilisent des réponses
  enregistrées synthétiques, jamais le réseau.

### 5.4 Dossiers en lecture seule

On les lit, on n'y écrit jamais, ni à la main ni par un script :

- le dossier des sauvegardes (`Téléchargements\YT-Historian\`) ;
- le dépôt YT-Historian (`%USERPROFILE%\Desktop\Vrac_\YT-Historian_v2`) et mon extension quotidienne
  (`%USERPROFILE%\Desktop\Vrac_\YT-Historian-extension`) ;
- l'ancien clone (`%USERPROFILE%\Desktop\YouTube_History_Dashboard`).

La préparation n'écrit que dans `data/`.

## 6. Contrats

À compléter par les phases, dans le même commit que le code qui les change.

### 6.1 Sauvegarde consommée (format de YT-Historian)

Référence : 01 §5.1 et §5.3 de YT-Historian (commit `6555a40` du 14/12/2026). Un fichier = un document JSON
UTF-8 compressé en gzip :

```text
{
  "format": "yt-historian-backup", "version": 3, "createdAt": "<instant ISO>",
  "origin": "export" | "auto" | "migrate-v1", "appVersion": "…",
  "counts": { "<table>": n, … },
  "settings": {…} | null,
  "data": { "channels", "videos", "watchEvents", "progressObservations", "removals", "removalTokens",
            "syncRuns", "healthEvents", "removalAttempts" }
}
```

- Versions lues : **1, 2 et 3** (la 1 sans `removalAttempts` ; la 1 et la 2 lues avec `devices` et
  `historyDay` à `null` sur chaque visionnage) ; toute autre est refusée (D-26). La version 3 (D-79 de
  YT-Historian, 14/12/2026) ajoute aux visionnages `devices` (appareils nommés par « Mon activité », 1 à 5, ou
  `null`) et `historyDay` (le jour de synchro qu'un visionnage `my_activity` date, `null` pour toute autre
  source), la source `my_activity` et les synchros `activity_incremental` et `activity_full` (D-85). Depuis la
  version 3 de sa base (05/12, D-77 de YT-Historian), une sauvegarde ne contient plus les doublons de D-30.
- Conventions : instants ISO 8601 UTC, jours `AAAA-MM-JJ`, `null` pour une valeur inconnue.
- Tables lues : `channels`, `videos`, `watchEvents`, `progressObservations`. Ignorées : `removals`,
  `syncRuns`, `healthEvents`, `removalAttempts`, `settings`. **`removalTokens` n'est jamais repris** (ni
  dataset, ni rapport, ni journal) : ce sont des jetons de suppression de mon historique YouTube.
- Validation : schémas zod stricts recopiés de `src/core/model.ts` et `src/core/backup.ts` (copies dans
  `src/core/backup/`, en-tête citant le commit `6555a40`), avec les comptes, les clés uniques et les références ;
  un seul défaut et la préparation s'arrête, sans écrire de dataset. `settings` est validé comme un objet ou
  `null`, sans être interprété (pas de `SettingsSchema`).
- Sens des champs (sources des visionnages, barre, sortes, disponibilité) : 04-SOURCES.

### 6.2 Dataset (`data/dataset.json`) — version 3 (P8, D-86) ; version 2 par P7 (D-81), 1 par P0 (D-37)

Écrit par la préparation, lu par l'interface (et les outils de contrôle). Code : `src/core/dataset.ts` (schéma
zod strict `DatasetSchema`, le même pour l'écriture et la lecture ; `parseDataset`, `decodeDataset`). Un JSON
compact, UTF-8 :

```text
{
  "format": "yohida-dataset", "version": 3,
  "createdAt": "<instant ISO>", "timeZone": "Europe/Paris",
  "sources": {                                    empreintes : la préparation ne réécrit rien si elles n'ont pas changé
    "backup": { "file": "<nom>", "createdAt": "<instant ISO>", "formatVersion": 1 | 2 | 3, "sha256": "<hex>" },
    "apiCache": { "sha256" } | null,              empreinte des fichiers du cache de la Data API (§6.4) ; null sans cache
    "builder": "<SHA-256 du code de préparation : src/core hors query/, src/ingest>"
  },
  "report": {                                     comptes de contrôle (§2.1 étape 4)
    "rows": { "channels", "videos", "watchEvents", "progressObservations" },   lignes lues
    "viewings", "viewingsWithoutHour", "viewingsWithBar", "mergedOpenings",
    "hourFromActivity",                           visionnages dont l'heure vient de « Mon activité » (D-86)
    "duplicates",                                 jours de synchro couverts par un visionnage du Takeout (D-30)
    "duplicateViewings",                          visionnages qui n'existent que par un tel jour (comptés deux fois)
    "goneVideos", "goneViewings", "overCap",      overCap : visionnages d'une vidéo de plus de 3 h
    "orphans": { "videosWithoutViewing", "channelsWithoutVideo", "readingsBeforeViewing",
                 "observationsWithoutValue" },
    "api": { "videos" | "channels" | "categories": { "found", "missing", "pending" },
             "fetchedFrom", "fetchedTo": "AAAA-MM-JJ" | null }      jours locaux du plus ancien et du plus récent relevé
  },
  "categories": [ { "id": "<categoryId>", "name": string | null } ],                     triées par id (P7)
  "topics":     [ { "id": "<article de Wikipédia>", "label": "<libellé>", "broad": bool } ],   triés par id (P7)
  "channels": [ { "id", "name": string | null, "avatarUrl": string | null, "api": … } ],  triées par id
  "videos":   [ { "id", "title": string | null, "channel": <indice> | null, "durationS": number | null,
                  "publishedAt": <instant ISO> | null, "publishedDay": "AAAA-MM-JJ" | null,
                  "publishedDayNum": n | null, "kind": "video" | "live" | "music" | "unknown",
                  "gone": bool, "lastBar": <0–100> | null, "api": … } ],                    triées par id
  "viewings": [ { "video": <indice>, "day": "AAAA-MM-JJ", "dayNum": <jours depuis 1970-01-01>,
                  "year", "month": 1–12, "weekday": 0 (lundi) – 6 (dimanche),
                  "at": "<instant ISO de la première ouverture exacte>" | null,
                  "hour": 0–23 | null, "minute": 0–59 | null, "opens": n (0 : jour seul),
                  "sources": [ "takeout" | "portability" | "history_scrape" | "watch_tracker" | "app"
                               | "my_activity", … ],
                  "bar": <0–100> | null } ]           triés par jour, puis première ouverture (jour seul d'abord), puis vidéo
}
```

- `api` (P7, D-81) : `null` quand l'API n'a pas été demandée (vidéo disparue, D-80, ou pas encore) ;
  `{ "found": false, "fetchedDay" }` quand elle ne connaît pas (plus) l'identifiant ; sinon, pour une vidéo,
  `{ "found": true, "fetchedDay", "views", "likes" (null : masqués), "category" (indice dans `categories`) | null,
  "topics" (indices croissants dans `topics`), "language" ("fr", "en", "zxx"…) | null }` ; pour une chaîne,
  `{ "found": true, "fetchedDay", "subscribers" (arrondis par YouTube ; null : masqués ou inconnus),
  "hiddenSubscribers", "videoCount", "views", "topics", "country" (ISO 3166-1) | null }`. Ce sont des chiffres
  **actuels** (D-83) ; aucun champ venu de la sauvegarde n'est rempli par l'API.
- Références par **indice** dans les tableaux (compact, rapide) ; les identifiants YouTube restent dans `videos`
  et `channels` pour les liens et les tranches.
- Seules les vidéos vues au moins une fois et leurs chaînes y sont (D-34). Un visionnage par vidéo et jour local
  (contrôlé) ; `at`, `hour` et `minute` sont connus ensemble, exactement quand `opens` > 0.
- Tous les champs de date sont précalculés en Europe/Paris (D-19, D-28) ; l'interface ne parse aucune date dans
  ses calculs (`publishedDayNum` donne l'âge au visionnage : `dayNum − publishedDayNum`).
- `bar` suit D-17 et D-33 ; `lastBar` est la valeur du relevé le plus récent de la vidéo (§3).
- Pas de réglage ni d'agrégat dans le dataset (D-19) ; pas de jeton, de réglage ni de journal de YT-Historian
  (test).
- Le dataset contient mes titres et noms de chaînes : `data/` n'est jamais commité ni copié dans `dist/`.
- Évolution : changer le sens d'un champ ⇒ nouvelle version ; `parseDataset` refuse une version qu'il ne connaît
  pas et dit de relancer `npm run ingest`. Le chargement validé prend quelques centaines de ms sur mon dataset
  (mesure dans `private/`).

### 6.3 Réglages de l'interface — version 1, fixée par P1

`localStorage`, clé `yohida.settings`, un objet versionné par sections, validé par zod (`src/core/settings.ts` :
`StoredSettingsSchema`, `readStoredSettings`, `storedSettingsText`) :

```text
{ "version": 1, "watchTime": {…}, "filters": {…}, "ui": { "theme": "system" | "light" | "dark" },
  "retention": { "finishedMin": 90, "abandonedMax": 35, "minBars": 10 },
  "badges": { "heartMetric": "watched", "heartTop": 10, "windowDays": 30, "crushVideos": 10, … } }
```

- Lecture **tolérante** : rien de stocké, un texte illisible, une autre version ou une enveloppe absente donnent
  tous les défauts ; une section invalide revient à ses défauts sans toucher aux autres ; un champ manquant prend
  son défaut. Écriture **stricte** : une valeur invalide lève une erreur au lieu d'être écrite ; l'interface
  refuse d'abord tout changement invalide. Un stockage qui refuse d'écrire n'empêche pas les réglages de
  s'appliquer à la page.
- `period` est un objet `{ kind: 'all' | 'last12' }`, `{ kind: 'year', year }` ou `{ kind: 'range', from, to }`
  (bornes incluses, `from` ≤ `to`) ; `durationS` est `{ min, max }` (chaque borne `null` possible) ou `null` ;
  `capS` va de 60 s à 7 jours. L'interface propose des paliers (temps minimal de 0 à 30 min, durée de 0 à 4 h et
  au-delà, plafond de 30 min à 7 jours) ; une valeur stockée entre deux paliers est gardée telle quelle.
- `retention` (P4, D-62) : `abandonedMax` doit rester inférieur à `finishedMin` ; une section absente (réglages
  écrits avant P4) prend ses défauts, la version reste 1. Paliers de l'interface : finie de 55 à 100 %,
  abandonnée de 10 à 50 %, barres minimales de 1 à 50.
- `badges` (P5, D-66 à D-68, D-71) : les seuils des badges, jugés sur tout l'historique ; 🎯 et 👋 n'en ont pas
  (ce sont ceux de `retention`, D-67). Une section absente (réglages écrits avant P5) prend ses défauts, une
  section invalide revient à ses défauts ; la version reste 1. L'interface propose des paliers par seuil.

| Section | Champs | Défaut |
|---|---|---|
| `watchTime` | `method` (`duration`, `bar`), `noBar` (`full`, `none`), `capS` | `duration`, `full`, 10 800 |
| `filters` | `period` (`all`, `year`, `last12`, `range` + bornes), `minWatchedS`, `durationS` (min, max ou `null`), `includeGone` | tout, 0, `null`, inclus |
| `ui` | `theme` (`system`, `light`, `dark`) | `system` |
| `retention` | `finishedMin` (1–100), `abandonedMax` (0–99, < `finishedMin`), `minBars` (1–1 000) | 90, 35, 10 |
| `badges` | `heartMetric` (`watched`, `videos`), `heartTop` (1–100) ; `windowDays` (fenêtre du départ et du retour, 1–365) ; `crushVideos`, `crushShare` (%) ; `lastingYears`, `loyalYears` ; `marathonVideos` ; `comebackBefore`, `comebackGapDays`, `comebackVideos` ; `neglectedVideos`, `neglectedDays` ; `freshViewings`, `freshShare` (%), `freshDays` (0–365) ; `catchUpShare` (%), `catchUpAgeDays` — entiers, les parts de 1 à 100 | `watched`, 10 ; 30 ; 10, 40 ; 3, 5 ; 10 ; 5, 365, 5 ; 30, 365 ; 10, 50, 2 ; 60, 365 |

### 6.4 Cache de la Data API (`data/api-cache/`) — version 1, fixée par P7 (D-79)

Écrit et lu par la préparation seulement (`src/ingest/api-cache.ts`), validé par zod à la lecture, écrit de
façon atomique, jamais commité.

- Un fichier par sorte : `videos.json`, `channels.json`, `categories.json`, chacun
  `{ "format": "yohida-api-cache", "version": 1, "kind", "entries": { "<id>": entrée } }`, entrées triées par
  identifiant. Entrée : `{ "fetchedAt": "<instant ISO>", "found": true, "item": … }`, où `item` est l'élément de
  la réponse validé par un schéma souple (zod `looseObject`), sans `description`, `thumbnails` ni
  `localized` du `snippet` ; ou `{ "fetchedAt", "found": false }` pour un identifiant que l'API ne connaît pas
  (plus), jamais redemandé.
- Parties demandées une fois pour toutes (le coût ne dépend pas des parties) : vidéos `snippet`,
  `contentDetails`, `statistics`, `topicDetails` ; chaînes `snippet`, `statistics`, `topicDetails` ;
  catégories `snippet`, en français (`hl=fr`).
- `quota.json` : `{ "format": "yohida-api-quota", "version": 1, "day": "<jour de quota, heure de Los Angeles>",
  "units", "exhausted" }` : unités dépensées par YT-HD ce jour de quota, et si l'API a dit le quota épuisé.
- Empreinte : SHA-256 des trois fichiers de données (pas de `quota.json`), dans `sources.apiCache` du dataset.
- Jamais la clé, jamais une URL.

### 6.5 Export Takeout

Aucun : YT-HD ne lit pas de Takeout (D-85). L'heure des visionnages faits hors de Chrome arrive par la
sauvegarde (source `my_activity`, §6.1).

## 7. Organisation du travail

- **Session d'orchestration** : décisions d'architecture et de stack, dépôt GitHub, dépendances, consignes des
  sessions (`docs/prompts/`), revue de chaque phase. Pas d'implémentation.
- **Une session par phase** (`docs/02-PHASES.md`), lancée avec sa consigne, une à la fois ; elle travaille sur
  sa branche **dans ce dossier** (pas de worktree : `data/` et `.env` n'y seraient pas), fusionne dans `main` en
  fin de phase verte, après avoir documenté (CLAUDE.md). Le push attend mon accord.
- **Essais en réel** : sur ma dernière sauvegarde, interface ouverte sur `localhost` dans Chrome (navigateur
  intégré ou Claude in Chrome). Chiffres et captures restent hors du dépôt.
- **Consignes des phases** : écrites d'avance par l'orchestration ; l'orchestration les relit et les ajuste
  après la revue de la phase précédente.
