# 03 — Journal des sessions

> Une entrée par session, la plus récente en bas. Obligatoire avant de terminer (CLAUDE.md), **sans donnée
> personnelle** (D-25). Modèle :
>
> ```
> ## AAAA-MM-JJ — Phase — titre court
> Branche / commits :
> Fait :
> Problèmes rencontrés (et résolution ou contournement) :
> Décisions (D-xx) :
> Non vérifié en réel :
> Points ouverts pour la suite :
> ```

## 2026-12-07 — Orchestration — lancement de YT-HD

Branche / commits : `main`, un commit de lancement après `bef840f` (dernier commit du prototype, étiqueté
`v0-prototype`).

Fait :
- Lecture du cadrage (notes locales, hors de git) et du modèle YT-Historian : `CLAUDE.md`, 01 à 03, consignes des
  phases, code à recopier (`model.ts`, `backup.ts`, `watch-days.ts`, `data-api.ts`, `backup-report.ts`, commit
  `fc9ade9`). Le correctif des doublons de YT-Historian (D-76, D-77) est fusionné dans son `main`.
- Découpage en phases P0 à P8 proposé et validé (D-31) ; règle de la barre pour une vidéo vue plusieurs fois
  choisie (D-17).
- Documentation : `CLAUDE.md`, `README.md`, 01 (architecture, couche de requêtes, vocabulaire, décisions D-01 à
  D-32, garde-fous, contrats proposés), 02 (phases et critères), 03, 04 (sources de données et code à recopier),
  05 (catalogue validé, sans données personnelles), consignes `docs/prompts/P0` à `P8`.
- Squelette : `package.json` (Node ≥ 26 ; scripts `start`, `ingest`, `dev`, `build`, `preview`, `test`,
  `typecheck`, `lint`), TypeScript 7 strict, Vite 8, Preact 11, `@preact/signals` 2, ECharts 6, zod 4, Vitest 5,
  Biome 2 (versions de YT-Historian quand elles existent) ; page minimale ; `start` et `ingest` disent qu'ils
  arrivent en P0 et P1 ; test des garde-fous de `.gitignore` ; CI GitHub Actions sous Windows. `npm install`,
  typecheck, lint, test et build verts.
- Git : ce dossier devient la copie de travail du dépôt ; `bef840f` étiqueté `v0-prototype` ; le nouveau code
  remplace le prototype par un commit normal sur `main`.

Problèmes rencontrés (et résolution ou contournement) :
- Les notes de cadrage contiennent mes chiffres et des noms de chaînes : elles restent hors de git
  (`.gitignore`), et 04 et 05 les reprennent en ordres de grandeur, avec des exemples inventés.
- Le dossier du projet existait déjà, avec les notes de cadrage : il est relié au dépôt sans y extraire l'ancien
  code (branche `main` placée sur `origin/main`, index seul) ; le commit de lancement retire les fichiers du
  prototype et ajoute le squelette.
- Biome 2.6.10 installé alors que le schéma de la configuration (repris de YT-Historian) visait 2.6.9 : aligné
  sur 2.6.10.

Décisions : D-01 à D-16 (cadrage), D-17 à D-32.

Non vérifié en réel : tout (aucune fonction encore construite) ; la CI ne tourne qu'après le premier push.

Points ouverts pour la suite :
- P0 : cas limites de D-17 (relevé le jour même d'un visionnage, plusieurs relevés, relevé `null`, position du
  suivi sans `percent`) ; contrat du dataset (01 §6.2) à figer.
- Doublons (D-30) : ma dernière sauvegarde est peut-être antérieure à la mise à jour de mon extension
  quotidienne ; P0 le verra au comptage.
- Les consignes P1 à P8 sont écrites d'avance : l'orchestration les relit après la revue de chaque phase.
- Si YT-Historian change le format de sa sauvegarde, la préparation le refusera : reporter les schémas (D-26).
- Anonymisation éventuelle des notes de cadrage avant de les publier : repoussée (D-25).

## 2026-12-07 — P0 — données et couche de requêtes

Branche / commits : `feat/p0-donnees` : `0ef3a6c` (lecture de la sauvegarde, normalisation, dataset, `npm run
ingest`), `d7ec958` (couche de requêtes), `2e95aca` (recalcul indépendant `npm run verify`), puis un commit de
documentation ; fusion `--no-ff` dans `main` en local, **pas poussée** (D-32).

Fait :
- Copie de YT-Historian (`fc9ade9`, D-26) dans `src/core/backup/` : schémas des lignes, lecture et validation
  entière de la sauvegarde (versions 1 et 2), jours couverts de `watch-days.ts` ; `localDay` dans
  `src/core/time.ts`. Adaptations : pas de `SettingsSchema` (`settings` opaque), pas d'écriture, jetons jamais
  repris (test sur le dataset et le rapport).
- `src/ingest/` : choix de la plus récente par son `createdAt` interne lu en tête de fichier, messages clairs
  (dossier absent ou vide, fichier illisible, version inconnue, sauvegarde invalide) ; normalisation en
  visionnages vidéo × jour local avec tous les champs de date ; ouvertures ; barre de chaque visionnage (D-17,
  cas limites D-33) ; vidéos disparues ; rapport de contrôle (doublons D-30, sans heure, au-delà du plafond,
  orphelins) ; écriture atomique ; empreintes et `--force`.
- `src/core/dataset.ts` : contrat de la version 1 fixé (01 §6.2, D-37). `src/core/settings.ts` : sections
  `watchTime` et `filters` avec leurs défauts. `src/core/watch-time.ts` : formule de D-18, à la seconde (D-36).
- `src/core/query/` : colonnes typées, temps regardé, filtres globaux, tranches (jour, semaine, mois, année,
  chaîne, vidéo), chiffres clés au total et par année (D-39).
- `tools/ingest.ts` (`npm run ingest`, rapport en français) et `tools/verify.ts` (`npm run verify`, D-40).
- Tests sur sauvegardes synthétiques (9 fichiers) : lecture (v1, v2, version inconnue, fichier abîmé, plus
  récente, dossier vide), changements d'heure, minuit local et minuit UTC, ouvertures multiples, entrée « jour »
  et ouverture le même jour, tous les cas de la barre, temps regardé, filtres et tranches, doublons, absence des
  jetons, dataset invalide refusé, préparation de bout en bout (pas de réécriture, `--force`, sauvegarde invalide
  sans écriture), recalcul indépendant sans écart et qui détecte un écart provoqué.
- En réel, sur ma dernière sauvegarde : `npm run ingest` (quelques secondes), second lancement sans réécriture,
  `npm run verify` : **écart nul** pour les cinq variantes, au total et par année. Sur une sauvegarde plus
  ancienne (avant la mise à jour de l'extension) : les doublons sont comptés et signalés, et l'écart reste nul.
  Couche de requêtes : sélection et chiffres clés en une dizaine de ms. Chiffres et durées : `private/`.

Problèmes rencontrés (et résolution ou contournement) :
- Choix de la barre dans les cas limites : mesurés sur ma sauvegarde avant de coder ; tous les relevés y sont
  récents (synchro v2), et les variantes ne changent aucun total visible : règle la plus simple retenue (jour
  local), avec `confirmedAt` comme second relevé (D-33), sans question à trancher.
- Lire trois sauvegardes en entier pour en choisir une coûtait environ une seconde : `createdAt` lu dans les
  premiers Ko décompressés (D-38), avec repli sur la lecture entière si les champs ne sont pas en tête.
- Totaux de temps regardé en virgule flottante : l'ordre des additions pouvait créer un écart de quelques
  millionièmes ; temps arrondi à la seconde par visionnage (D-36).
- Biome a reformaté les fichiers neufs (`npm run lint:fix`), ce qui change l'empreinte du code : la préparation
  refait alors le dataset, comme prévu.

Décisions : D-33 à D-40.

Non vérifié en réel :
- Le renommage atomique quand un autre processus lit `data/dataset.json` (relance prévue sur Windows, pas
  provoquée) ; le choix d'une sauvegarde quand la plus récente est abîmée (testé sur fixtures seulement).
- La validation du dataset dans Chrome (mesurée dans Node seulement : quelques centaines de ms).
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- P1 : le chargement validé du dataset prend quelques centaines de ms ; l'interface fournit `today` (jour local
  Europe/Paris) à `select` pour la période « 12 derniers mois » ; `npm start` doit lancer la préparation (fonction
  `ingest` de `src/ingest/ingest.ts`) puis servir le dataset (D-20).
- P4 : pour la complétion, choisir entre la barre du dernier visionnage et `lastBar` (relevé le plus récent de la
  vidéo) ; les deux sont dans le dataset.
- P7 : ajouter `api` aux vidéos et chaînes et l'empreinte du cache dans `sources.apiCache` (nouvelle version du
  dataset si le sens d'un champ change).
- La préparation prend environ 2 s, surtout dans le calcul des champs de date par `Intl` : acceptable pour une
  préparation quotidienne ; un cache par minute UTC la réduirait si `npm start` le demande.

## 2026-12-07 — Orchestration — revue de P0, consigne de P1

Branche / commits : `main`, un commit de documentation (consignes et phases) ; pas encore poussé (D-32).

Fait :
- Revue de P0 : fusion `54dfe97` dans `main`, poussée avec mon accord ; tests, typecheck et lint relancés en
  local, verts ; CI Windows verte sur `main` et sur `feat/p0-donnees`.
- Consigne P1 relue avec ce que P0 a livré : liste des fonctions de P0 à réutiliser (`decodeDataset`,
  `prepareDataset`, `select`, `applySlices`, `selectionKeyFigures`, `ingest`, `localDay`) ; `npm start` par
  `ingest()`, avec repli sur l'ancien dataset si la préparation échoue ; un écran par code de `DatasetError` ;
  sauvegarde lue et sa date visibles ; `today` calculé par l'interface ; mesure du chargement validé dans
  Chrome ; décisions à partir de D-41.
- Point ouvert de P0 pour P4 (complétion : barre de chaque visionnage ou `lastBar`) avancé en P1, qui en a besoin
  pour les fiches : choix à me proposer avec la maquette, repris par P4 (02 et consigne P4 mises à jour).

Problèmes rencontrés : aucun.

Décisions : aucune nouvelle (la complétion sera tranchée en P1).

Non vérifié en réel : `npm run ingest` et `npm run verify` n'ont pas été relancés par cette revue (faits par
la session P0).

Points ouverts pour la suite :
- Consignes P2 à P8 : à relire après la revue de chaque phase, comme celle-ci.

## 2026-12-08 — P1 — coquille de l'interface

Branche / commits : `feat/p1-coquille` (depuis `ece4d56`) : un commit de code et de tests, un commit de
documentation ; fusion `--no-ff` dans `main` en local, **pas poussée** (D-32).

Fait :
- Maquette statique (données inventées, hors du dépôt) puis validation : mise en page D-41, accent passé au rouge
  de YouTube à ma demande ; complétion par la barre de chaque visionnage (D-42), après comparaison de `bar` et
  `lastBar` sur mes chaînes (chiffres dans `private/`). Pastilles des réglages (D-43), fiches qui suivent les
  filtres (D-44), filtre « n » par liste (D-45), acceptés avec la maquette.
- `npm start` (`tools/start.ts`, `src/serve/`, D-47) : préparation de P0 avec son rapport et un message quand
  elle refait le dataset, repli sur l'ancien dataset en le disant, build si l'empreinte de l'interface a changé,
  `vite preview` sur `localhost:4173`, Chrome. Intergiciel du dataset dans le serveur de dev et la
  prévisualisation, fichiers personnels refusés par le serveur de dev, politique de sécurité du contenu (D-48).
- Interface (`src/ui/`) : chargement validé et un écran par échec ; état en signaux (D-46), réglages persistés
  (01 §6.3, version 1 : section `ui`, enveloppe, lecture tolérante, écriture stricte), route et pile du panneau
  dans le fragment de l'URL ; barre latérale complète avec pastilles et thème ; navigation entre les 7 pages
  (pages à venir annoncées) ; accueil provisoire (chiffres clés au total et par année, figure ECharts cliquable,
  bandeau des doublons) ; listes des vidéos et des chaînes virtualisées (tri par colonne, filtre « n »,
  recherche, liens vers YouTube) ; panneau « détailler », recherche globale ; fiches chaîne et vidéo (partie
  sauvegarde) ; composant ECharts commun (thème, redimensionnement, clic → tranche).
- Couche de requêtes : `lists.ts` (lignes des listes et des fiches, complétion, série mensuelle).
- Tests (121 de plus, 214 en tout) : réglages (lecture tolérante, valeurs refusées, stockage qui refuse),
  routage (tranches, pile, fragment dans les deux sens), pastilles, lignes des listes et complétion, tri et
  filtres, listes virtualisées, panneau « détailler », fiches, composant ECharts (factice), écrans de chargement
  (un par code), intergiciel (seul `data/dataset.json`, casse, `..`, méthodes), build sans dataset dans `dist/`,
  empreinte du build, repli de `npm start`, recherche de Chrome.
- En réel, dans le navigateur intégré (Chrome), sur ma sauvegarde : `npm start` depuis rien (sans dataset ni
  `dist/`) puis une seconde fois sans préparation ni build ; chiffres de l'accueil égaux à ceux de P0 ; chaque
  réglage et filtre change les chiffres de la page et du panneau, montre sa pastille, se retire par elle et
  survit à un rechargement (avec le panneau ouvert) ; clic sur une barre et sur une ligne → liste ; fiches,
  pile et Échap ; recherche ; thèmes clair et sombre ; écrans « dataset absent » et « illisible » ; serveur de
  dev : dataset servi, fichiers de `private/`, `data/` (par `/@fs/` aussi), notes de cadrage et `.git` refusés
  (403) ; un `npm start` réel a trouvé et lancé Chrome. Mesures (`private/`) : dataset reçu en moins de 0,2 s et
  validé dans Chrome en 0,3 à 0,6 s, préparé en moins de 0,1 s ; un changement de filtre
  recalcule et rend la page en quelques dizaines de ms, listes complètes comprises ; défilement d'environ 10 ms
  par pas.

Problèmes rencontrés (et résolution ou contournement) :
- Mesure des 200 ms : le panneau du navigateur intégré n'était pas à l'écran, la page tournait en arrière-plan
  et `requestAnimationFrame` ne venait pas (une première mesure à plus d'une seconde n'était que cette attente).
  Mesure refaite sans attendre d'image (clic puis allers-retours MessageChannel) : recalcul et rendu ; le dessin
  du canvas d'ECharts n'est pas compté. La page écrit à chaque changement la durée jusqu'au dessin dans la
  console (« [YoHiDa] … »), lisible quand la page est à l'écran.
- Tableau virtualisé et accessibilité : Biome refusait des `div` à rôles de tableau et une ligne vide servant de
  cale ; tableau en éléments `table` mis en grille par le CSS, hauteur totale donnée par une variable CSS et un
  pseudo-élément ; le clic de ligne garde, au clavier, le bouton du titre.
- ECharts 6 a abandonné `grid.containLabel` (message en console) : `outerBoundsMode: 'same'` et
  `outerBoundsContain: 'axisLabel'`.
- `noDescendingSpecificity` de Biome signalait des faux positifs dans le CSS imbriqué : coupée pour le CSS (D-49).
- Le bundle (ECharts, zod, Preact) dépasse 500 Ko : seuil d'avertissement porté à 1 000 Ko, sans découpage (servi
  depuis la machine).
- Modifier `src/core/settings.ts` et `src/ingest/ingest.ts` change l'empreinte du code de préparation : le
  premier `npm start` a refait le dataset, comme prévu (D-38).

Décisions : D-41 à D-49.

Non vérifié en réel :
- La durée jusqu'au dessin des figures (voir plus haut) ; à lire dans la console de Chrome, page à l'écran.
- L'onglet ouvert par `npm start` dans mon Chrome (le processus est lancé ; je ne l'ai pas vu à l'écran).
- Le repli de `npm start` sur l'ancien dataset quand la sauvegarde manque ou est invalide (testé sur fixtures).
- Les écrans « autre version », « invalide », « serveur injoignable » et « réponse du serveur » (testés en
  composants ; « absent » et « illisible » vus en réel).
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- P2 : l'accueil provisoire (`src/ui/pages/Overview.tsx`) laisse la place aux figures du §3 ; le composant
  `Chart` (clic → tranche, `stack` dans le panneau) et `barOption` servent de modèle ; ajouter les tranches et
  les modules ECharts nécessaires (calendrier, ligne, zoom) dans `Chart.tsx`.
- P4 : la consigne (point 3) demande encore de choisir la règle de complétion : c'est fait (D-42), à reprendre
  par la relecture de l'orchestration. `lastBar` reste dans le dataset sans servir.
- Les fiches et la recherche suivent les filtres (D-44) : P5 dira si l'histoire d'une chaîne fait exception.
- Le fichier `.claude/launch.json` (configurations du navigateur intégré pour `npm start` et `npm run dev`) est
  resté hors de git, comme réglage local.

## 2026-12-08 — Orchestration — revue de P1, consigne de P2

Branche / commits : `main`, un commit de documentation (consignes et phases) ; pas encore poussé (D-32).

Fait :
- Revue de P1 : fusion `f883103` dans `main`, poussée avec mon accord ; tests, typecheck et lint relancés en
  local, verts ; CI Windows verte sur `main` et sur `feat/p1-coquille`.
- Consigne P2 relue avec ce que P1 a livré : liste du code de P0 et P1 à réutiliser (état, route, composant
  `Chart` et ses modules ECharts, accueil provisoire à remplacer, panneau et fiches) ; logos du nuage et
  politique de sécurité du contenu (D-48) ; nouvelle sorte de tranche pour les suites et pauses, avec ses
  tests ; mesures page à l'écran ; décisions à partir de D-50.
- Consigne P4 et 02 : la complétion est fixée par D-42 (P1), la consigne ne la redemande plus.

Problèmes rencontrés : aucun.

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue (fait par la session P1).

Points ouverts pour la suite :
- `.claude/launch.json` (configurations du navigateur intégré) reste hors de git sans être ignoré : à ignorer ou
  à commiter, à décider.
- Consignes P3 à P8 : à relire après la revue de chaque phase.

## 2026-12-08 — P2 — accueil et calendrier

Branche / commits : `feat/p2-accueil-calendrier` (depuis `c414425`) : un commit de code et de tests, un commit
de documentation ; fusion `--no-ff` dans `main` en local, **pas poussée** (D-32).

Fait :
- Avant les figures, proposition validée : aucune figure n'ignore la période, base des moyennes (D-50) ; les
  choix plus petits annoncés avec (tranche `days`, ce qu'ouvre chaque clic, réglages locaux du nuage) sont
  appliqués sans objection (D-51, D-52).
- Couche de requêtes : l'historique dans `prepareDataset` (`query/` est hors de l'empreinte de la préparation :
  le dataset n'a pas été refait) ; `days.ts`, `calendar.ts`, `timeline.ts`, `streaks.ts`, `race.ts`, `cloud.ts` ;
  tranche `days` dans `SliceSchema`, `applySlices`, la route et les libellés (D-51). Aucune analyse de date :
  calcul du calendrier sur les numéros de jour (D-19).
- Vue d'ensemble (catalogue §3) : chiffres clés (avec la part des jours actifs), moyennes par jour, jour actif,
  mois et an, base écrite sous le tableau ; jours les plus actifs (vidéos, temps regardé) ; vidéos disparues
  (la période seule) ; nuage des logos (50 ou 100, temps regardé ou vidéos, une année ou toute la période,
  bascule en histogramme, D-52) ; « Par année » et bandeau des doublons gardés de P1.
- « Le temps », partie calendrier (catalogue §4) : calendrier d'activité d'une année avec survol, choix de
  l'année (ou des 12 derniers mois), couleur par temps regardé ou vidéos ; chaîne la plus regardée de l'année,
  animée dans le calendrier, et les quatre suivantes (D-53) ; timeline jour, semaine ISO ou mois en deux
  bandes, zoom par la glissière (D-54, D-55) ; séries (cinq plus longues suites et pauses) ; course des chaînes
  animée (D-55). La seconde moitié de la page annonce P3.
- Composant `Chart` : modules ECharts ajoutés, dates en français, fusion des options, effets de mise en page,
  mouvement réduit (D-54) ; thèmes : couleurs du calendrier en clair et en sombre (D-53) ;
  `no-referrer` dans `index.html`.
- Tests (45 de plus, 259 en tout) : calcul des jours et semaines ISO comparé, jour par jour, à un calcul
  indépendant ; jours de la période dans l'historique ; totaux de la série quotidienne, du calendrier et de la
  timeline égaux aux chiffres clés de la même sélection ; jours records, moyennes, disparues ; fenêtres, jours et
  niveaux du calendrier, classement des chaînes ; pas et pas par défaut de la timeline ; suites et pauses aux
  bords de la période ; course ; taille et placement du nuage (sans chevauchement, stable) ; tranche `days`
  (schéma, `applySlices`, route) ; composants des deux pages (clic → liste, années, hors période, 12 mois, pas
  de la timeline, course image par image, options fusionnées).
- En réel, sur ma sauvegarde, dans le navigateur intégré (serveur de dev et build de `npm start`) : chaque
  figure suit les filtres et réglages ; clic → liste sur chaque élément (logo, barre de l'histogramme, jour du
  calendrier, chaîne de l'année, barre de la timeline, suite, pause, barre de la course, jour record, année) ;
  thèmes clair et sombre ; logos chargés sous la politique de sécurité du contenu, sans nouvelle origine.
  Mesures (`private/`, Chrome sans interface, build de `npm start`, 1500 × 1000) : un changement de filtre
  jusqu'au dessin prend quelques dizaines de ms sur la vue d'ensemble et environ une centaine au plus sur « Le
  temps », sous les 200 ms ; course à 60 images par seconde ; changement d'année du calendrier et transitions du
  nuage sans image de plus de deux trames (33 ms).

Problèmes rencontrés (et résolution ou contournement) :
- Le zoom « inside » de la timeline avalait la molette : la page ne défilait plus au-dessus de la figure, quels
  que soient `zoomOnMouseWheel` et `moveOnMouseWheel` (ECharts arrête l'événement dans `RoamController`). Zoom
  par la glissière seulement, et le sous-titre dit comment s'en servir (D-54).
- Le dessin arrivait une image en retard : Preact repousse `useEffect` à l'image suivante, après le message
  « [YoHiDa] … redessinée ». Création et `setOption` dans `useLayoutEffect` (D-54).
- Mesures fausses dans le panneau caché du navigateur intégré (minuteries et `requestAnimationFrame` bridés,
  de 10 ms à plus d'une seconde) : mesures refaites dans un Chrome sans interface piloté par le protocole
  DevTools (le `WebSocket` de Node), par un script de `private/`, et course vue à l'écran.
- Le rechargement à chaud de Vite gardait une ancienne option par `useMemo` : rechargement complet pour vérifier.
- Cases du calendrier rectangulaires (largeur et hauteur réparties séparément) : la carte est mesurée et la
  hauteur calculée pour des cases carrées ; points des jours marqués à la taille de la case.
- Le grand libellé du mois de la course recouvrait les barres : retiré de la carte, le mois est à côté de la
  glissière ; les chaînes encore à 0 étaient nommées : étiquettes cachées à 0.
- Les étiquettes de valeur avaient un contour sombre (thème par défaut d'ECharts) : `textBorderWidth: 0`.
- La course se recréait à chaque changement de filtre (clé Preact) : son image et son état de lecture sont
  attachés à l'identité de la course calculée, sans recréer la figure.

Décisions : D-50 à D-55.

Non vérifié en réel :
- La fluidité dans mon Chrome à l'écran : mesurée dans Chrome sans interface et vue dans le navigateur intégré
  à l'écran, pas dans la fenêtre de Chrome ouverte par `npm start`.
- Les fenêtres étroites : vérifié à 1 500 px de large seulement ; la mise en page étroite n'a pas été soignée.
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- Les logos dans les étiquettes d'ECharts (histogramme, course) sont carrés, ronds dans le nuage : une découpe
  en cercle n'a pas été essayée.
- Égalités : la course départage par la chaîne arrivée la première à sa valeur, les listes de chaînes par
  l'autre mesure puis la découverte ; à harmoniser si P4 le juge utile.
- Le script de mesure de `private/` (Chrome sans interface) pourrait devenir un outil du dépôt
  (`tools/measure.ts`) : à décider, il ne lit que la page servie.
- `.claude/launch.json` reste hors de git sans être ignoré (point ouvert de P1).
- P3 complète « Le temps » sous les figures de P2 ; `Time.tsx` calcule déjà les jours de la période et la série
  quotidienne une fois pour la page.

## 2026-12-08 — Orchestration — revue de P2, consigne de P3

Branche / commits : `main`, un commit de documentation (consigne et phases) ; pas encore poussé (D-32).

Fait :
- Revue de P2 : fusion `84b2d9c` dans `main`, poussée avec mon accord ; tests, typecheck et lint relancés en
  local, verts.
- Consigne P3 relue avec ce que P0 à P2 ont livré : champs d'heure du dataset et code à réutiliser (`days.ts`,
  tranches, `Time.tsx`, composant `Chart`, échelle du calendrier, script de mesure de `private/`) ; une séance
  qui voudrait les autres ouvertures demande un changement du contrat du dataset, à proposer ; le rattachement
  de minuit à 2 h ne vaut que pour les figures de P3 ; seuil de couverture faible à proposer avec le reste ;
  comportement face à la période (D-50) ; nouvelles tranches avec leurs tests ; mesure hors du panneau caché ;
  décisions à partir de D-56. 02 §P3 mise à jour.

Problèmes rencontrés : pas de réseau pendant la revue (`git fetch` et `gh` refusés) : la CI de P2 n'a pas été
revue ici, elle l'a été par la session P2.

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue.

Points ouverts pour la suite :
- Ouverts par P2, à décider : faire du script de mesure de `private/` un outil du dépôt ; logos ronds dans les
  étiquettes d'ECharts ; règles d'égalité communes (P4).
- `.claude/launch.json` : toujours ni ignoré ni commité.
- Consignes P4 à P8 : à relire après la revue de chaque phase.

## 2026-12-08 — P3 — heures et séances

Branche / commits : `feat/p3-heures` (depuis `f204218`) : un commit de code et de tests (`a83ac3a`), un commit de
documentation ; fusion `--no-ff` dans `main` en local, **pas poussée** (D-32).

Fait :
- Avant les figures, mesures sur ma sauvegarde (`private/`) et proposition validée : journée de 5 h à 5 h pour les
  figures de l'heure (D-56), séance par la fin estimée de chaque visionnage (D-57), plage d'activité et part de
  la journée (D-58), avertissement de couverture sous 90 % (D-59) ; les choix plus petits annoncés avec
  (tranches, case de nuit ouverte sur le jour du calendrier, mesures des figures, échelle du calendrier) sont
  appliqués sans objection (D-60). Pas de changement du contrat du dataset : les ouvertures suivantes d'un
  visionnage ne changeraient presque rien aux séances.
- Couche de requêtes (`query/hours.ts`) : couverture de l'heure, répartition par heure, par jour de la semaine
  et heure × jour en une passe, jours de chaque type dans une plage, plages d'activité, séances, leurs chiffres
  (durées moyenne et médiane, quartiles du début) et les plus longues. `prepareDataset` ajoute les colonnes jour
  de la semaine, heure, minute et instant de la première ouverture (`at` lu une fois par dataset ; aucune
  analyse de date dans les boucles, D-19). Tranches `hour`, `weekday`, `session` dans `SliceSchema`,
  `applySlices`, la route et les libellés (D-60).
- « Le temps », seconde moitié (catalogue §4), sous les figures de P2 : « Sur la journée et sur la semaine »
  (barres par heure de 5 h à 4 h, en part du temps regardé ou des vidéos ; barres par jour de la semaine, en
  moyenne par jour de ce type) ; « Heure × jour de la semaine » (carte, quatre niveaux du calendrier) ; « Part de
  la journée » (part de 24 h, plage d'activité moyenne, part de la plage regardée, barre d'une journée active
  moyenne) ; « Séances » (nombre, part d'un seul visionnage, durées, début typique et quartiles, dix plus
  longues). Chaque carte affiche sa couverture de l'heure et, sous 90 %, un avertissement. Clic → liste sur une
  heure, un jour de la semaine, une case (jour du calendrier + heure) et une séance. La description de la page
  ne renvoie plus à P3.
- Tests (49 de plus, 308 en tout) : heure, jour de la semaine et grille aux changements d'heure (heure répétée
  à l'automne, heure sautée au printemps, jour local différent du jour UTC) ; écarts des séances mesurés en temps
  réel aux deux changements d'heure ; couverture (comptes, seuil à 90 % exactement, arrondi vers le bas) ;
  séances (écarts de 29, 30 et 31 min, vidéo recouverte, passage de minuit et journée du début, visionnages
  sans heure ignorés, ordre, chiffres et quartiles, plus longues à égalité) ; plages d'activité (coupure à 5 h,
  journées au-delà de 100 %) ; jours de chaque type ; nouvelles tranches (schéma, `applySlices`, case de nuit,
  séance écrite avec un décalage, route aller-retour et refus, libellés) ; cartes de la page (couverture et
  avertissement, clics, valeurs des barres et de la carte, part de la journée, séances).
- En réel, sur ma sauvegarde, dans le navigateur intégré (build de `npm start`) : figures cohérentes avec mes
  habitudes (creux au petit matin, soirées et après-midi du week-end les plus chargés), chiffres égaux à ceux
  des mesures faites avant de coder ; couverture affichée ; avertissement vu sur une période récente peu
  couverte ; clic sur une case de nuit → « Les samedis · De 1 h à 2 h », autant de visionnages que l'infobulle ;
  clic sur la plus longue séance → ses vidéos ; thèmes clair et sombre ; aucune erreur dans la console.
  Mesure (`private/p3-measure.ts`, Chrome sans interface, build de `npm start`, 1 500 × 1 000) : un changement de
  filtre sur « Le temps » jusqu'au dessin reste sous les 200 ms, mais la page coûte environ une fois et demie ce
  qu'elle coûtait en P2 ; les bascules des cartes de P3 se redessinent en quelques dizaines de ms. Le calcul de
  P3 n'en prend qu'une petite part : l'essentiel est le dessin des trois graphiques de plus.

Problèmes rencontrés (et résolution ou contournement) :
- Première mesure trop près de la cible : les plus longues séances sont choisies en une passe au lieu d'un tri
  complet de toutes les séances ; deux nouvelles passes de mesure, avec de la marge.
- `getByText` de Testing Library ne lit que les nœuds de texte directs : le pourcentage de couverture, en gras,
  lui échappait ; les tests lisent le texte entier de la ligne.
- Biome refuse un nom d'aide qui masque `valueOf` : renommé.

Décisions : D-56 à D-60.

Non vérifié en réel :
- La fenêtre de Chrome ouverte par `npm start` : mesuré dans Chrome sans interface et vu dans le navigateur
  intégré, comme en P2.
- Les fenêtres étroites : à 800 px, les cartes restent lisibles mais la liste des plus longues séances est
  serrée ; la mise en page étroite n'a pas été soignée.
- Les figures avec la méthode « effectivement regardé » : parcourues par la mesure, pas relues à l'œil.
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- L'avertissement de couverture se répète sur les quatre cartes de l'heure : un seul bandeau en tête de la
  seconde moitié serait plus léger, si je le préfère.
- Bord de la période : les visionnages de 0 h à 5 h de son premier jour forment une journée de la veille à eux
  seuls (écrit dans 02 §P3) ; sans effet visible sur une longue période.
- Marge de performance de « Le temps » réduite : une phase qui l'alourdirait encore devra mesurer, par exemple
  ne dessiner que les figures visibles.
- P5 réutilise `sessions()` pour les chemins de découverte ; P8 (Takeout) relèvera la couverture, que les
  figures affichent déjà.
- `.claude/launch.json` reste hors de git sans être ignoré (point ouvert de P1).

## 2026-12-08 — Orchestration — revue de P3, consigne de P4

Branche / commits : `main`, un commit de documentation (consigne et phases), fait dans une copie de travail
temporaire de `main` (la copie partagée restait sur `feat/p3-heures`, identique à `main`) ; pas encore poussé
(D-32).

Fait :
- Revue de P3 : fusion `f3b3825` dans `main`, poussée avec mon accord ; tests, typecheck, lint et build relancés
  en local, verts ; CI Windows verte sur `main` et sur `feat/p3-heures`.
- Consigne P4 relue avec ce que P0 à P3 ont livré : pages et listes existantes (D-41, D-45), `completion` (D-42),
  base des moyennes (D-50), tranches, composant `Chart`, champs du dataset pour l'âge au visionnage, script de
  mesure de `private/` ; à proposer avant de coder : seuils de la rétention, découverte face aux filtres, règle
  commune des égalités (point ouvert de P2) ; tableau « face à la période » ; nouvelles tranches avec leurs
  tests ; 200 ms sur les deux pages, sans alourdir « Le temps » ; décisions à partir de D-61. 02 §P4 mise à
  jour.

Problèmes rencontrés : la copie partagée était restée sur la branche de P3 ; plutôt que de changer sa branche,
commit fait depuis une copie de travail temporaire de `main` (`git worktree`), retirée ensuite.

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue.

Points ouverts pour la suite :
- Ouvert par P3, à décider : un seul avertissement de couverture en tête de la seconde moitié de « Le temps »
  au lieu d'un par carte.
- Ouverts par P2 : script de mesure comme outil du dépôt ; logos ronds dans les étiquettes d'ECharts.
- `.claude/launch.json` : toujours ni ignoré ni commité.
- Consignes P5 à P8 : à relire après la revue de chaque phase.

## 2026-12-08 — P4 — les chaînes et les vidéos

Branche / commits : `feat/p4-chaines-videos` (depuis `26a6455`, la consigne de P4, qui part avec elle) : un
commit de code, de tests et du contrat des réglages (`779747e`), un commit de documentation ; fusion `--no-ff`
dans `main` en local, **pas poussée** (D-32).

Fait :
- Avant les figures, mesures sur ma sauvegarde (`private/`) et propositions validées : découverte sur tout
  l'historique, les filtres ne choisissant que les chaînes montrées (D-61) ; rétention finie à partir de 90 %,
  abandonnée jusqu'à 35 %, à partir de 10 barres, **réglables à ma demande** (D-62) ; règle commune des
  égalités, l'autre mesure départageant, dite par chaque figure (D-63). Les choix plus petits annoncés avec
  (classes, nouvelles tranches, plus longue sous le plafond, clic sur le nombre de chaînes) sont appliqués sans
  objection (D-64, D-65).
- Couche de requêtes : `rank.ts` (règle des égalités, `topBy` en une passe, `topChannels` déplacé du
  calendrier), `channels.ts` (au moins n vidéos, chaîne de l'année, découvertes, suivies depuis le plus
  longtemps, rétention, concentration), `classes.ts` (classes de durée, d'âge et de barre, répartitions par
  classe et par année × classe, médianes), `videos.ts` (plus revues, extrêmes). `prepareDataset` ajoute le jour
  de publication des vidéos et la découverte des chaînes. Tranches `duration`, `age`, `bar` et `discovered` dans
  `SliceSchema`, `applySlices`, la route et les libellés. Le dataset ne change pas.
- Réglages : section `retention` (01 §6.3), lue avec ses défauts quand elle manque ; « Réglages avancés »
  repliés dans la barre latérale (trois curseurs à paliers) ; pastille quand elle diffère des défauts.
- « Les chaînes » (catalogue §5) : combien de chaînes (au moins / plus de n vidéos ; une ligne filtre la liste),
  suivies depuis le plus longtemps, chaîne la plus regardée année par année (par temps et par vidéos),
  découvertes (par année, moyennes par mois et par an), rétention (chiffres, nuage complétion × barres, listes
  des finies et des abandonnées), concentration (part des 10 premières, par année), puis la liste complète.
- « Les vidéos » (catalogue §7) : les plus revues et la première vue de la période, extrêmes (plus longues sous
  le plafond, plus courtes, plus anciennes ; nombre au-delà du plafond cliquable), durée des vidéos regardées,
  âge au visionnage et complétion des visionnages (barres par classe, carte années × classes, médianes,
  visionnages sans valeur comptés à part), puis la liste complète. Les deux pages remplacent les listes seules
  de P1.
- Tests (75 de plus, 383 en tout) : dataset synthétique de quatre chaînes (`test/fixtures/p4.ts`) ; règle des
  égalités et `topBy` égal à un tri complet ; seuils de nombre de vidéos ; découvertes avec et sans filtre, et
  sur une période ; suivies le plus longtemps ; rétention (arrondi, seuils, minimum de barres, ordre) ;
  complétion par la barre de chaque visionnage (D-17, D-42) ; concentration ; classes et leurs tranches
  (chaque classe égale à sa tranche), vue avant publication, vidéo disparue sans classe ; médiane par sélection
  rapide égale à celle d'un tri, comptes pairs et impairs ; réglages (section absente, invalide, remise à zéro) ;
  route aller-retour et refus ; pages (clics, valeurs des barres et des cartes, réglage, pastille).
- En réel, sur ma sauvegarde (build de `npm start`, navigateur intégré, thèmes clair et sombre) : chiffres de
  la rétention et des découvertes égaux à ceux mesurés avant de coder ; clic sur une barre de durée → liste de
  la classe, autant de visionnages que l'infobulle ; réglage des barres minimales → pastille, réglage gardé,
  chiffres recalculés, pastille qui remet les défauts ; aucune erreur dans la console hors les miniatures
  introuvables de vidéos disparues (déjà vues en P1).
- Mesure (`private/p4-measure.ts`, Chrome sans interface, build de `npm start`, 1 500 et 1 100 px de large) :
  un changement de filtre jusqu'au dessin reste sous les 200 ms sur « Les chaînes » et « Les vidéos » (médianes
  autour de la moitié de la cible) ; « Le temps », qui n'a pas changé, garde sa mesure de P3.

Problèmes rencontrés (et résolution ou contournement) :
- Première mesure de « Les vidéos » au-delà de la cible : les extrêmes triaient toutes les vidéos trois fois ;
  `topBy` choisit les cinq premières en une passe. Un profil du processeur a ensuite montré les deux médianes
  (tri complet) et les répartitions (une fonction appelée par visionnage) : médiane par sélection rapide,
  classes calculées par des boucles simples. Trois passes de mesure ensuite : médianes autour de la moitié de
  la cible, un seul échantillon sur 63 tout juste à la cible.
- Le script de mesure visait le serveur d'une autre session (port 4173 occupé) : l'adresse est un argument ;
  le serveur de cette session était sur le port 4174.
- Biome refuse une aide nommée `valueOf` (masque un nom réservé) : renommée.
- Libellés de durée à double espace et accord de « non compté(s) » : corrigés, avec des tests.

Décisions : D-61 à D-65.

Non vérifié en réel :
- La fenêtre de Chrome ouverte par `npm start` : vu dans le navigateur intégré et mesuré dans Chrome sans
  interface, comme en P2 et P3.
- Les fenêtres étroites (moins de 1 100 px) : les extrêmes passent sur une colonne, sans plus de soin.
- La méthode « effectivement regardé » : parcourue par la mesure, pas relue à l'œil.
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- Un seul échantillon de mesure de « Les vidéos » touche la cible ; si une phase alourdit la page, ne dessiner
  que les figures visibles (déjà noté par P3 pour « Le temps »).
- P5 : les badges s'afficheront dans les listes de ces pages et dans la rétention ; la découverte (D-61) et la
  règle des égalités (D-63) sont prêtes à être reprises. P7 : petites et grandes chaînes, vues des vidéos.
- Ouverts par P2 et P3, toujours à décider : script de mesure comme outil du dépôt ; logos ronds dans les
  étiquettes d'ECharts ; un seul avertissement de couverture sur « Le temps ».
- `.claude/launch.json` : toujours ni ignoré ni commité.

## 2026-12-08 — Orchestration — revue de P4, consigne de P5

Branche / commits : `main`, un commit de documentation (consigne et phases), fait dans une copie de travail
temporaire de `main` (la copie partagée restait sur `feat/p4-chaines-videos`, identique à `main`) ; pas encore
poussé (D-32).

Fait :
- Revue de P4 : fusion `8150bc0` dans `main`, poussée avec mon accord ; tests, typecheck, lint et build relancés
  en local, verts ; CI Windows verte sur `main` et sur `feat/p4-chaines-videos`.
- Consigne P5 relue avec ce que P0 à P4 ont livré : code à réutiliser (`channels.ts`, `rank.ts`, découverte de
  D-61, `sessions()` et couverture de P3, endroits où une chaîne apparaît, ajout d'une section des réglages,
  script de mesure) ; à proposer avant de coder, en plus du cadrage : 🎯 et 👋 par les seuils de la rétention
  (D-62) plutôt que des seuils en double, et l'histoire d'une chaîne face aux filtres (point ouvert de P1) ;
  badges calculés une fois, pas par ligne (marge des 200 ms mince) ; recalcul indépendant sur une copie du
  script local dans `private/`, sans modifier `analyses/` ; tableau « face à la période » ; décisions à partir
  de D-66. 02 §P5 mise à jour.

Problèmes rencontrés : aucun (même contournement que pour P4 : commit depuis une copie temporaire de `main`).

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue.

Points ouverts pour la suite :
- Ouverts par P2 à P4, à décider : script de mesure comme outil du dépôt (chaque phase en recopie un dans
  `private/`) ; logos ronds dans les étiquettes d'ECharts ; un seul avertissement de couverture sur « Le
  temps » ; ne dessiner que les figures visibles si une page approche des 200 ms.
- `.claude/launch.json` : toujours ni ignoré ni commité.
- Consignes P6 à P8 : à relire après la revue de chaque phase.

## 2026-12-08 — P5 — ma relation avec les chaînes

Branche / commits : `feat/p5-relation` (depuis `44d2979`, la consigne de P5, qui part avec elle) : un commit de
code, de tests et du contrat des réglages, un commit de documentation ; fusion `--no-ff` dans `main` en local,
**pas poussée** (D-32).

Fait :
- Avant de coder, mesures sur ma sauvegarde (`private/`) et propositions validées : badges sur toute la
  relation, les filtres ne choisissant que les chaînes montrées, 💔 au jour de la sauvegarde (D-66) ; 🎯 et 👋
  par les seuils de la rétention (D-67) ; 🔁 resserré à au moins 5 vidéos avant la pause (D-68) ; chemins de
  découverte placés dans les séances de la sélection, avec la cascade (D-69) ; histoire d'une chaîne sur toute
  la relation, mois hors période grisés (D-70). Les définitions annoncées avec elles (⚡❤️ sans la part de 40 %,
  🗄️ et 📅 sur les dates connues, ❤️ réglable, ères à 80 %, fidélité dès 2 vidéos, classes de durée de vie) sont
  appliquées sans objection (D-71).
- Couche de requêtes : `badges.ts` (faits de chaque chaîne en une passe sur tous ses visionnages, puis les 11
  badges ; ❤️ par la règle des égalités et la n° 1 de chaque année) ; `relationship.ts` (mur et courbes des
  coups de foudre, histoire mois par mois, fidélité, durée de vie, ères, amours, chemins de découverte) ;
  `sessionLinks` dans `hours.ts` (les séances de P3, visionnage précédent de chacun). Tranches `badge`,
  `lifespan`, `path` dans `SliceSchema`, `applySlices` (qui reçoit les badges et les chemins de l'état), la route
  et les libellés. Le dataset ne change pas.
- État : les badges sont un `computed` calculé une fois par dataset, temps regardé et seuils, jamais par un
  filtre ; les chemins ne se calculent que si une figure ou une tranche les lit.
- Réglages : section `badges` (01 §6.3), lue avec ses défauts quand elle manque ; seuils par paliers dans
  « Réglages avancés » ; pastille « Badges : n seuils modifiés » qui les remet aux défauts ; « Tout retirer »
  aussi.
- Badges partout où une chaîne apparaît : listes des chaînes et des vidéos, nuage des logos (coin du logo,
  infobulle, histogramme), boutons de chaîne des pages (dont les listes de la rétention), fiche ; chaque badge
  a son infobulle qui dit pourquoi ; filtre « chaînes ayant tel badge » dans la liste des chaînes.
- Page « Ma relation » (catalogue §6) : les badges (tuiles cliquables), le mur des coups de foudre (par année
  de découverte, courbe des 60 jours), fidélité ou passade, les ères (frise des trimestres, bascule temps /
  vidéos), anciennes et nouvelles amours (aires empilées, bascule), durée de vie des relations (classes,
  médianes, en cours), comment je découvre (parts par année, couverture de l'heure, chaînes qui en ont fait
  découvrir le plus). La fiche d'une chaîne commence par son histoire (phrase, raisons des badges, frise) ; la
  courbe mensuelle de P1 y est remplacée par la frise.
- Tests (61 de plus, 444 en tout) : historique synthétique construit visionnage par visionnage
  (`test/fixtures/p5.ts`) ; chaque badge juste en dessous et juste au-dessus de ses seuils ; ❤️ avec égalités
  à la coupe, mesure réglable et n° 1 d'une année ; badges inchangés par un filtre, recalculés par un seuil ;
  phrase de l'histoire (chemin en cascade, coup de foudre, pic, retour, années, délaissée ; journée unique ;
  relation en cours) ; mur et courbe, fidélité, durée de vie, ères (co-dominantes, trois au plus, fusion des
  trimestres, bornes), amours, chemins (les sept façons) et figure des découvertes ; tranches (schéma,
  `applySlices` avec et sans état, route aller-retour et refus, libellés) ; section `badges` (absente,
  invalide, état, remise à zéro) ; page, filtre par badge, fiche, réglage et pastille.
  Et le dessin du nuage de fidélité : séries fixes, classes de taille, point retrouvé sous le pointeur (D-72).
- Recalcul indépendant (`private/`, copie adaptée de `analyses/channels.mjs`, règles réécrites en boucles
  simples sur la sauvegarde brute, visionnages et barres par la voie de `npm run verify`) : **écart nul** pour
  les 11 badges, chaîne par chaîne, sur deux sauvegardes successives.
- En réel, sur ma sauvegarde (build de `npm start` dans Chrome sans interface, et serveur de développement ;
  thèmes clair et sombre ; 1 100 à 1 500 px) : comptes des badges égaux aux mesures d'avant le code ; filtre
  d'une année → tuiles « n sur N au total », mur vide quand aucun coup de foudre n'est découvert dans l'année,
  couverture de l'heure et part des façons ; fiche d'une chaîne sous un filtre d'année → histoire entière, mois
  hors période grisés, raisons des badges, reste de la fiche selon le filtre ; panneaux des tranches `badge`,
  `lifespan` et `path` ; filtre par badge de la liste ; seuil d'un badge → pastille, chiffres recalculés,
  pastille qui remet les défauts ; infobulle du nuage sur la bonne chaîne après plusieurs changements de
  période ; aucune exception dans la console.
- Mesure (`private/p5-measure.ts`, Chrome sans interface, build de `npm start`, quatre passes de 21 changements
  par page à 1 500 et 1 100 px) : vue d'ensemble, « Les chaînes », « Ma relation », « Les vidéos » et « Le
  temps » ont leurs médianes autour de la moitié de la cible ; un seul échantillon sur 84 dépasse 200 ms sur
  « Ma relation » et un sur « Les vidéos », dans la même passe, que la passe suivante ne reproduit pas. Un seuil
  de badge se règle bien sous la cible.

Problèmes rencontrés (et résolution ou contournement) :
- Première mesure de « Ma relation » au-delà de la cible sur tout l'historique. Un profil a montré que les
  requêtes de P5 sont légères et que le nuage « Fidélité ou passade » (un point par chaîne d'au moins 2 vidéos)
  coûtait la moitié du redessin. Style par série au lieu d'un style par point : insuffisant ; sans état de
  survol, ou en rendu progressif : sans effet. Le mode « large » d'ECharts (un tracé par série) règle le coût,
  mais une première version ne dessinait plus rien : ECharts 6 casse quand une série « large » vide est
  fusionnée (reproduit sur une page d'essai hors du dépôt). Avec `largeThreshold: 1`, une série vide reste en
  mode normal ; les tailles passent en cinq classes (une taille par série) (D-72).
- La bascule des vidéos disparues redessinait toutes les figures de toute la relation alors que les chaînes
  montrées ne changeaient pas : la page garde les mêmes lignes tant que l'ensemble des chaînes est le même.
- Une nouvelle sauvegarde quotidienne est arrivée pendant la session : `npm start` a refait le dataset ; le
  recalcul indépendant a été relancé dessus (écart nul aussi).
- Des retouches de fichiers par un script Python ont écrit des fins de ligne CRLF : remises en LF par Biome.
- Dans « Comment je découvre », les découvertes « après une vidéo disparue » étaient presque invisibles en thème
  clair : un gris moyen de plus dans les thèmes des figures.

Décisions : D-66 à D-72.

Non vérifié en réel :
- La fenêtre de Chrome ouverte par `npm start` : vu dans Chrome sans interface et dans le navigateur intégré,
  mesuré sans interface, comme en P2 à P4.
- Le clic sur chaque figure de la page n'a pas été refait à la main pour toutes : les tranches qu'ils ouvrent
  sont testées, et les panneaux `badge`, `lifespan`, `path` vus en réel.
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- Un changement de méthode du temps regardé recalcule les badges sur toutes les pages qui les lisent (seul ❤
  dépend du temps regardé) : à séparer si une page approche de la cible ; et « ne dessiner que les figures
  visibles » reste la piste notée par P3 et P4.
- Les infobulles d'ECharts (depuis P2) insèrent les noms de chaînes et de vidéos sans échappement HTML : la
  politique de sécurité du contenu empêche tout script, mais un nom avec `<` s'afficherait mal. À corriger
  partout d'un coup.
- P6 : la rétrospective d'une année peut reprendre le mur des coups de foudre, les ères et les découvertes de
  l'année.
- Ouverts par P2 à P4, toujours à décider : script de mesure comme outil du dépôt ; logos ronds dans les
  étiquettes d'ECharts ; un seul avertissement de couverture sur « Le temps ».
- `.claude/launch.json` : toujours ni ignoré ni commité.

## 2026-12-09 — Orchestration — revue de P5, consigne de P6

Branche / commits : `main`, un commit de documentation (consigne et phases), fait dans une copie de travail
temporaire de `main` (la copie partagée restait sur `feat/p5-relation`, identique à `main`) ; pas encore
poussé (D-32).

Fait :
- Revue de P5 : fusion `341c24e` dans `main`, poussée avec mon accord par la session de P5 ; tests, typecheck,
  lint et build relancés en local, verts ; diff de la phase relu : ni donnée personnelle, ni identifiant réel,
  ni chemin privé.
- Consigne P6 relue avec ce que P0 à P5 ont livré : code à réutiliser (chiffres clés, jours records, classements
  de D-63, découvertes de D-61, mur des coups de foudre, ères, chemins de découverte et badges de P5, page `year`
  déjà dans la route) ; d'abord le correctif des infobulles (point ouvert de P5) ; à proposer avant de coder,
  avec une maquette : la rétrospective face aux filtres (période globale ou année propre à la page), les années
  incomplètes et la base de la comparaison, les chiffres comparés et la règle de « stable », le contenu au-delà
  du catalogue, la navigation d'une année à l'autre ; tableau « face aux filtres » ; 200 ms au changement
  d'année ; décisions à partir de D-73. 02 §P6 mise à jour.

Problèmes rencontrés :
- L'API de GitHub était injoignable depuis la machine pendant la revue (`gh run list` en échec de connexion) :
  la CI de `341c24e` n'a été vue verte que par la session de P5.

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue ; la CI (ci-dessus).

Points ouverts pour la suite :
- Ouverts par P2 à P5, à décider : script de mesure comme outil du dépôt (chaque phase en recopie un dans
  `private/`) ; logos ronds dans les étiquettes d'ECharts ; un seul avertissement de couverture sur « Le
  temps » ; ne dessiner que les figures visibles si une page approche des 200 ms ; badges recalculés sur toutes
  les pages qui les lisent quand la méthode du temps regardé change.
- `.claude/launch.json` : toujours ni ignoré ni commité.
- Consignes P7 et P8 : à relire après la revue de chaque phase.

## 2026-12-09 — P6 — rétrospective annuelle

Branche / commits : `feat/p6-retrospective` (depuis `86aa9b0`, la consigne de P6) : le correctif des infobulles
à part (`fix`), un commit de code et de tests, un commit de documentation ; fusion `--no-ff` dans `main` en
local, **pas poussée** (D-32).

Fait :
- Correctif d'abord (point ouvert de P5) : `charts/html.ts` donne `escapeHtml` et une étiquette `html` qui
  échappe tout ce qu'elle insère sauf ce qu'elle a déjà construit ; les fabriques d'options exigent ce type pour
  chaque infobulle, si bien qu'un nom inséré sans échappement ne compile plus (D-73). Tests : un nom de chaîne
  fait de balises et d'entités s'affiche tel quel dans trois infobulles.
- Avant de coder, mesures sur ma sauvegarde (`private/`), propositions et maquette (valeurs inventées), validées
  en entier : la rétrospective est la période (D-74), comparaison sur les mêmes jours (D-75), cinq chapitres et
  « Mois par mois » (D-76).
- Couche de requêtes : `query/year.ts` compose les calculs des autres pages (chiffres clés, moyennes, lignes des
  chaînes, série quotidienne, jours records, découvertes, concentration, timeline) sur les visionnages d'une
  plage de jours ; y ajoute les années de l'historique, les mêmes jours de deux années (29 février compris), les
  mouvements du top (nouvelle, de retour, rang), les sorties, la chaîne d'un jour record, le plus beau départ et
  le sommaire. Le dataset, les réglages et les tranches ne changent pas.
- Page « Mon année » : barre d'année qui reste en haut (flèches, années, « Toutes »), les cinq chapitres de
  cartes, chaque élément cliquable ; sommaire en cartes quand la période n'est pas une année. Choisir une année
  passe par `setFilters`, donc par la pastille de la période et la mesure de chaque changement. La tuile d'un
  coup de foudre est celle du mur de « Ma relation », sortie en composant. Le README décrit la page.
- Tests (32 de plus, 481 en tout) : un historique synthétique de quatre années (`test/fixtures/p6.ts`), la
  première partielle, la dernière en cours, une année bissextile ; années, mêmes jours, visionnages d'une plage ;
  faits de chaque année égaux aux calculs des autres pages, avec et sans filtre de durée ; comparaison sur les
  mêmes jours, mouvements, sorties, chaîne du jour record, plus beau départ, sommaire. Interface : sommaire et
  bandeau d'une année hors de l'historique ; tuiles de l'année égales à celles de la vue d'ensemble pour la même
  période, filtre compris ; jour record et n° 1 égaux à ceux des autres pages ; première année, année en cours,
  années entières ; mouvements et sorties ; plus beau départ ; mois par mois ; navigation (flèches, années,
  « Toutes », année d'avant du tableau) ; tranches ouvertes par chaque élément.
- En réel, sur ma sauvegarde (serveur de développement dans le navigateur intégré, thèmes sombre et clair ;
  build de `npm start` dans Chrome sans interface à 1 500 et 1 100 px) : chaque année de l'historique a sa page,
  ses cinq chapitres et son graphique ; ses chiffres clés sont égaux à ceux de la vue d'ensemble pour la même
  période ; première année et année en cours signalées et comparées comme prévu, la seconde année sur les jours
  de la première ; plus beau départ dans les années sans ⚡ ; clics d'une tuile, d'une chaîne du top et d'un jour
  record vers les bonnes tranches ; aucune exception dans la console.
- Mesure (`private/p6-measure.ts`, Chrome sans interface, build de `npm start`, à 1 500 et 1 100 px) : sur le
  sommaire, sur une année (filtres et réglages) et d'une année à l'autre, médianes autour du quart de la cible,
  aucun échantillon au-delà ; vue d'ensemble et « Ma relation » mesurées en témoin, sous la cible (« Ma
  relation » la frôle au pire, comme en P5).

Problèmes rencontrés (et résolution ou contournement) :
- Le type plus strict des infobulles a révélé deux insertions de valeurs possiblement absentes : remplacées par
  une chaîne vide.
- La première maquette reprenait des chiffres de la mesure : remplacés par des valeurs inventées avant de la
  montrer (D-25).
- Un test d'interface comparait d'abord la page de l'année avec elle-même : il lisait les tuiles avant que la
  vue d'ensemble ne soit dessinée. Il attend maintenant le changement de page.
- Vu en réel et corrigé : « comparée à les mêmes jours » (contraction oubliée) ; des lignes vides et des
  étiquettes « nouvelle » sur toutes les chaînes de la première année, où rien n'est comparé ; une chaîne sortie
  du top et pas vue dans l'année ouvrait une liste vide : elle ouvre sa fiche.
- Le test de la coque attendait l'annonce « arrive en P6 » : il suit maintenant la page de P7.

Décisions : D-73 à D-76.

Non vérifié en réel :
- La fenêtre de Chrome ouverte par `npm start` : vu dans le navigateur intégré et dans Chrome sans interface,
  mesuré sans interface, comme en P2 à P5.
- Les clics des mois, des découvertes, des ⚡ et du plus beau départ n'ont pas été refaits à la main : les
  tranches qu'ils ouvrent sont testées.
- Les largeurs sous 1 100 px (la page passe sur une colonne, non mesurée).
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- P7 : les thèmes et les langues d'une année pourraient rejoindre la rétrospective.
- Ouverts par P2 à P5, toujours à décider : script de mesure comme outil du dépôt (P6 en recopie encore un dans
  `private/`) ; logos ronds dans les étiquettes d'ECharts ; un seul avertissement de couverture sur « Le
  temps » ; ne dessiner que les figures visibles si une page approche des 200 ms ; badges recalculés sur toutes
  les pages qui les lisent quand la méthode du temps regardé change.
- `.claude/launch.json` : toujours ni ignoré ni commité.

## 2026-12-09 — Orchestration — revue de P6, consigne de P7

Branche / commits : `main`, un commit de documentation (consigne et phases), fait dans une copie de travail
temporaire de `main` (la copie partagée restait sur `feat/p6-retrospective`, identique à `main`) ; pas encore
poussé (D-32).

Fait :
- Revue de P6 : fusion `4bbc537` dans `main`, poussée avec mon accord par la session de P6 ; CI Windows verte
  sur `main` ; tests, typecheck, lint et build relancés en local, verts ; diff de la phase relu : ni donnée
  personnelle, ni identifiant réel, ni chemin privé. La CI de `341c24e` (P5), non revue lors de la revue
  précédente, est verte aussi.
- Consigne P7 relue avec ce que P0 à P6 ont livré : client de YT-Historian (`fc9ade9`) et ce qu'il a déjà
  (erreurs classées, `fetch` injectable, lots de 50, jour de quota du Pacifique, budget de 5 000), et son propre
  enrichissement (D-40 de YT-Historian), qui peut partager le quota ; préparation, empreintes et `npm start` à
  réutiliser ; gardes du dépôt et politique de sécurité du contenu ; page `topics` déjà dans la route. À
  proposer avant de coder, sans appel à l'API : budget et estimation des unités comptée sans réseau, quand l'API
  est appelée (préparation ou commande explicite, mode sans appel), version du dataset et complément des champs
  vides, définitions (langue, sujets, abonnés masqués, classes, pépites, part du catalogue au-delà de 100 %,
  éléments disparus), comportement face aux filtres, thèmes et langues dans la rétrospective (point ouvert de
  P6). Tableau « face à la période » ; 200 ms ; décisions à partir de D-77. 02 §P7 mise à jour.

Problèmes rencontrés : aucun (même contournement que pour P5 : commit depuis une copie temporaire de `main`).

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue.

Points ouverts pour la suite :
- Ouverts par P2 à P6, à décider : script de mesure comme outil du dépôt (chaque phase en recopie un dans
  `private/`) ; logos ronds dans les étiquettes d'ECharts ; un seul avertissement de couverture sur « Le
  temps » ; ne dessiner que les figures visibles si une page approche des 200 ms ; badges recalculés sur toutes
  les pages qui les lisent quand la méthode du temps regardé change ; largeurs sous 1 100 px non mesurées.
- `.claude/launch.json` : toujours ni ignoré ni commité.
- Consigne P8 : à relire après la revue de P7.

## 2026-12-10 — P7 — enrichissement par la Data API

Branche / commits : `feat/p7-data-api` (depuis `a17d5c0`, la consigne de P7) : un commit de code et de tests,
un commit des corrections vues en réel, un commit de documentation ; fusion `--no-ff` dans `main` en local,
**pas poussée** (D-32).

Fait :
- Avant de coder, comptes sans réseau sur ma sauvegarde (`private/`) : l'extension a déjà enrichi toutes les
  vidéos et chaînes ; hors vidéos disparues, la sauvegarde n'a aucun champ vide ; ce qui manque, ce sont les
  statistiques, les sujets, la catégorie et la langue. Estimation des unités du premier enrichissement, budget,
  moment des appels, définitions, comportement face aux filtres et chapitre 6 proposés, validés en entier
  (D-77 à D-84).
- Préparation : client de `videos.list`, `channels.list` et `videoCategories.list` repris de YT-Historian et
  adapté (clé dans l'en-tête, parties de P7, catégories en français ; erreurs classées en quota épuisé, clé
  refusée, passagère, inattendue, messages en français qui ne répètent ni la clé ni l'API ; trois nouvelles
  tentatives) ; `.env` lu par `util.parseEnv` (D-77) ; cache disque allégé, écrit de façon atomique et en chemin
  (D-79) ; plan des identifiants absents du cache, estimation des unités, quatre appels à la fois, budget par
  jour de quota de Los Angeles, arrêts propres (D-78) ; vidéos disparues jamais demandées (D-80) ; champs `api`
  tirés du cache seul, dataset en version 2 (D-81) ; rapport des unités dépensées, ou de ce qui reste à demander ;
  `--no-api` pour `npm run ingest` et `npm start`, qui ne lisent alors pas `.env`.
- Couche de requêtes : colonnes de l'API dans `prepareDataset` ; couverture, catégories, langues, sujets,
  classes de vues et d'abonnés, classements par vues, pépites, part du catalogue, chaînes les plus explorées
  (`query/api.ts`, `query/classes.ts`) ; six tranches nouvelles, leur place dans l'adresse et leurs libellés.
- Interface : page « Thèmes et langues » ; cartes de l'API des pages des vidéos et des chaînes ; colonnes vues,
  abonnés et catalogue des listes ; chiffres de l'API des fiches, ou pourquoi ils manquent ; chapitre 6 de « Mon
  année » ; note « chiffres actuels » avec la couverture sur chaque figure ; sans aucune réponse de l'API, une
  seule note à la place des figures (D-83, D-84).
- Tests (47 de plus, 528 en tout), jamais le réseau : réponses synthétiques et faux `fetch` ; client (en-tête,
  lots de 50, nouvelles tentatives, réponse inconnue refusée), classement des erreurs, jour de quota (été et
  hiver), `.env`, champs du dataset (langue, sujets, abonnés masqués) ; enrichissement par le cache (une seule
  demande par identifiant, 0 unité au second passage, seuls les identifiants nouveaux d'une sauvegarde plus
  récente, budget, quota épuisé, clé refusée, clé absente de tout ce qui est écrit), préparation sans clé et avec
  `--no-api` ; calculs, tranches, adresse et libellés sur un dataset synthétique avec son cache ; pages, fiches
  et chapitre 6 ; garde-fous du dépôt (`.env.example` vide, `.env` lu par un seul fichier, aucune variable
  `VITE_`).
- Premier enrichissement réel, **lancé avec mon accord** sur l'estimation : dépense égale à l'estimation, sans
  nouvelle tentative, bien sous le budget ; quelques vidéos inconnues de YouTube, aucune chaîne. Second
  lancement : 0 unité, rien de réécrit. `npm run verify` : écart nul. Aucune chaîne en forme de clé Google dans
  `data/`, `private/` ni `dist/` (cherché sans lire `.env`). Comptes et rapports dans `private/`.
- En réel, sur ma sauvegarde enrichie (serveur de développement dans le navigateur intégré, thème sombre) :
  page « Thèmes et langues » (catégories, carte des années, grands thèmes, sujets précis, langues), cartes des
  pages des vidéos et des chaînes, fiche d'une vidéo, chapitre 6 d'une année ; sans réponse de l'API (avant
  l'enrichissement), une seule note par page ; aucune exception dans la console.
- Mesure (`private/p7-measure.ts`, Chrome sans interface sur le serveur de développement, à 1 500 et 1 100 px,
  21 changements par page : période, méthode du temps regardé, vidéos disparues) : « Thèmes et langues », la page
  d'une année (chapitre 6 compris) et la vue d'ensemble ont leurs médianes autour du quart de la cible, aucun
  échantillon au-delà ; « Les vidéos » et « Les chaînes » ont leurs médianes entre 120 et 150 ms, et 2 changements
  sur 84 un peu au-delà de 200 ms (au plus 216 ms), comme P5 en avait 1. Les calculs de P7 n'y coûtent que
  quelques millisecondes (`private/p7-query-time.ts`) : le reste est le dessin des graphiques.
- Thème clair des nouvelles figures vu en réel.

Problèmes rencontrés (et résolution ou contournement) :
- Des scripts d'édition passés par un heredoc de Bash perdaient leurs barres obliques inverses : deux
  expressions régulières faussées et deux remplacements manqués, vus au typecheck et aux tests, corrigés ; les
  éditions suivantes s'en passent.
- Un script de contrôle de la clé lisait `.env` pour la chercher dans mes fichiers : refusé, ma consigne
  l'interdit ; remplacé par la recherche de toute chaîne en forme de clé Google, sans lire `.env`.
- `.claude/launch.json` appartient à une autre session : pas de lancement `npm start -- --no-api` par l'outil
  d'aperçu ; vérification et mesure sur le serveur de développement, qui n'appelle jamais l'API. La vue
  d'ensemble, inchangée, y mesure comme sur le build de P6 : la comparaison tient.
- `.env.example`, renommé en `.env` pour y mettre la clé, avait quitté le dépôt : restauré depuis le commit, vide.
- Vu en réel et corrigé : le classement des catégories, à côté de la carte des années, était écrasé (première
  barre coupée) : les deux sont l'un sous l'autre ; des parts minuscules affichées « 0 % » (« < 0,1 % », « < 1 % »
  au chapitre 6) ; « ▲ 1 pts » ; un code de langue que Chrome ne nomme pas s'affichait tel quel ; le texte des
  langues les disait « souvent non déclarées », alors que toute vidéo enrichie en a une (parlée, sinon celle du
  titre) ; « la somme dépasse 100 % » était faux pour les grands thèmes (une vidéo peut n'avoir que des sujets
  précis) ; `--no-api` sans clé disait « pas de clé ».
- Première mesure : « Les vidéos » et « Les chaînes » dépassaient la cible 3 à 4 fois sur 21. Les répartitions
  par vues et par abonnés avaient chacune une carte année par année que la proposition validée ne prévoyait pas :
  retirées, deux graphiques de moins à redessiner ; il reste 2 dépassements légers sur 84.

Décisions : D-77 à D-84.

Non vérifié en réel :
- `npm start` (build, Chrome ouvert par lui) : l'outil d'aperçu ne lance que `npm start` sans `--no-api`.
- L'arrêt au budget, sur quota épuisé ou sur une clé refusée, et le passage au jour de quota suivant : testés sur
  des réponses synthétiques seulement (le premier enrichissement n'en a rencontré aucun).
- Les largeurs sous 1 100 px.
- Les clics des barres et des cases sur mes données (les tranches qu'ils ouvrent sont testées).
- La CI GitHub (rien n'est poussé).

Points ouverts pour la suite :
- Seuils des pépites (moins de 10 000 vues, revue ou finie) : proposés avant l'enrichissement, à revoir sur mes
  données (comptes dans `private/` : presque toutes le sont parce que finies).
- « Les vidéos » et « Les chaînes » frôlent la cible au pire : ne dessiner que les figures visibles (point ouvert
  depuis P2) les en éloignerait ; happy-dom n'implémente pas `IntersectionObserver` (il ne rappelle jamais), un
  graphique serait donc tenu pour visible tant que l'observateur n'a rien dit.
- Aucune chaîne de mon historique n'a ses abonnés masqués : la classe « masqués » reste vide ; la garder ?
- Un visionnage d'une vidéo qui n'a que des sujets précis ne compte pour aucun grand thème : rattacher chaque
  sujet précis à son grand thème ?
- Les chiffres de l'API ne sont jamais rafraîchis (D-14) ; les règles de YouTube demandent de rafraîchir ou
  d'effacer les données gardées plus de 30 jours.
- Une configuration `npm start -- --no-api` dans `.claude/launch.json` permettrait de vérifier et mesurer sur le
  build sans risque d'appel.
- Ouverts par P2 à P6, à décider : script de mesure comme outil du dépôt ; logos ronds dans les étiquettes
  d'ECharts ; un seul avertissement de couverture sur « Le temps » ; badges recalculés sur toutes les pages qui
  les lisent quand la méthode du temps regardé change.

## 2026-12-10 — Orchestration — revue de P7, consigne de P8

Branche / commits : `main`, un commit de documentation (consigne et phases), fait dans une copie de travail
temporaire de `main` (la copie partagée restait sur `feat/p7-data-api`, identique à `main`) ; pas encore
poussé (D-32).

Fait :
- Revue de P7 : fusion `cdaf02a` dans `main`, **pas encore poussée** (elle attend mon accord) ; tests,
  typecheck, lint et build relancés en local, verts ; diff de la phase relu : ni donnée personnelle, ni
  identifiant réel, ni chemin privé ; la seule chaîne en forme de clé est la fausse clé synthétique des tests ;
  rien de `data/` ni `.env` suivi par git.
- Consigne P8 relue avec ce que P0 à P7 ont livré : règle des jours couverts recopiée en P0, préparation et
  empreintes, dataset en version 2 (D-81), `npm run verify`, couverture de l'heure et ses figures (P3, P5),
  gardes du dépôt ; `--no-api` obligatoire (D-78). D'abord, sans Takeout, mesurer ce que la phase peut apporter
  et la période qu'un export doit couvrir (le dernier Takeout est déjà dans la sauvegarde ; pas encore de
  `data/takeout/`). À proposer avant de coder l'appariement : le jour d'un visionnage complété sans jamais en
  fusionner deux (D-16), le sens des champs de l'heure et la version du dataset, l'effet sur les doublons
  (D-30) et les séances (D-57). Décisions à partir de D-85. 02 §P8 mise à jour.

Problèmes rencontrés : aucun (même contournement que pour P5 et P6 : commit depuis une copie temporaire de
`main`).

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue ; la CI de `cdaf02a` (rien n'est poussé).

Points ouverts pour la suite :
- Ouverts par P7, à décider : seuils des pépites ; classe « abonnés masqués » vide sur mes données ;
  rattacher les sujets précis à leur grand thème ; rafraîchissement des chiffres de l'API (les règles de
  YouTube demandent de rafraîchir ou d'effacer les données gardées plus de 30 jours) ; une configuration
  `npm start -- --no-api` dans `.claude/launch.json`.
- Ouverts par P2 à P6, à décider : script de mesure comme outil du dépôt (chaque phase en recopie un dans
  `private/`) ; logos ronds dans les étiquettes d'ECharts ; un seul avertissement de couverture sur « Le
  temps » ; ne dessiner que les figures visibles (« Les vidéos » et « Les chaînes » frôlent la cible au pire) ;
  badges recalculés sur toutes les pages qui les lisent quand la méthode du temps regardé change ; largeurs
  sous 1 100 px non mesurées.
- `.claude/launch.json` : toujours ni ignoré ni commité.

## 2026-12-14 — P8 — L'heure par « Mon activité »

Branche / commits : `feat/p8-heures` (l'ancienne `feat/p8-takeout`, sans commit, renommée), deux commits ; la
fusion dans `main` revient à la revue de l'orchestration ; rien de poussé (D-32). Dans YT-Historian, à ma demande : branche `feat/mon-activite`, fusionnée
dans son `main` (`6555a40`), pas poussée.

Fait :
- P8 redéfinie à ma demande (relayée par l'orchestration) : YT-Historian lit « Mon activité » de Google, plutôt
  qu'un import Takeout dans YT-HD. Étude de faisabilité, puis code, tests et essais réels dans YT-Historian
  (consignés dans son propre journal) ; ici, l'étape YT-HD.
- Copie des schémas de YT-Historian au commit `6555a40` : format de sauvegarde 3 (`devices`, `historyDay`,
  source `my_activity`, synchros `activity_*`), conversion des formats 1 et 2, jours couverts selon
  `historyDay` ; en-têtes des copies mis à jour.
- Normalisation : un visionnage daté par « Mon activité » a son heure, sa minute, son instant et une ouverture ;
  le rapport compte `hourFromActivity` (et la ligne « heure par « Mon activité » » du rapport de préparation).
- Dataset en version 3 (D-86) : `my_activity` admis dans `sources`, `sources.takeout` retiré.
- Avertissements de couverture de « Le temps » et des chemins de découverte reformulés (D-59 par D-85).
- Tests synthétiques : lecture des formats 1 à 3 et refus du 4 ; `historyDay` exigé pour `my_activity` et
  seulement pour lui ; heure et ouverture ; visionnage de fin de soirée rangé par l'Historique sous son jour UTC ;
  une vidéo listée quatre jours pour trois heures (cas vu en réel) ; ouverture commune avec le suivi (D-35).
- Mesures sur mes données (comptes dans `private/`) : rejeu des entrées de « Mon activité » relevées par le build
  de dev sur ma dernière sauvegarde quotidienne, avec le code de YT-Historian, puis préparation par YT-HD :
  nombre de visionnages identique ; couverture de l'heure nettement en hausse sur les dernières semaines, de
  nouveau au-dessus du seuil de D-59, presque inchangée sur tout l'historique. Instants identiques à ceux
  du Takeout, à la seconde. `npm run ingest -- --no-api` et `npm run verify` sur la sauvegarde actuelle
  (format 2) : écart nul.

Problèmes rencontrés (et résolution ou contournement) :
- Les essais réels de YT-Historian ont montré trois défauts, corrigés là-bas avant sa fusion : des jours datés
  par le suivi comptés « hors de l'historique » ; une vidéo listée plusieurs jours dont deux entrées de fin de
  soirée retiraient un jour de trop (d'où `historyDay`) ; la date de la dernière lecture qui survivait à un
  import.
- La branche de YT-HD a été renommée sans changer de branche ; aucune branche n'a été changée dans le dossier
  partagé.

Décisions : D-85 (l'heure par « Mon activité », révise D-13), D-86 (dataset version 3).

Non vérifié en réel : les figures de « Le temps » et des chemins de découverte avec une sauvegarde en format 3
(ma sauvegarde quotidienne est encore en format 2 : l'extension quotidienne n'est pas encore mise à jour) ;
200 ms sur « Le temps » non remesurées (couche de requêtes inchangée) ; lecture complète de « Mon activité »
(« Synchro complète ») pas encore lancée.

Points ouverts pour la suite :
- Ordre : mettre à jour l'extension quotidienne de YT-Historian (`npm run install:local`, puis ⟳) seulement
  maintenant que YT-HD lit le format 3 ; puis, si je le veux, une « Synchro complète » pour dater aussi les
  anciens visionnages connus par leur jour.
- Après la première sauvegarde quotidienne en format 3 : relancer `npm start -- --no-api`, voir la couverture
  monter dans « Le temps », puis `npm run verify`.
- Une figure « par appareil » (`devices`, non repris dans le dataset).
- Revue et fusion de `feat/p8-heures` dans `main` par l'orchestration ; rien de poussé : `main` de YT-HD et de
  YT-Historian attendent mon accord.

## 2026-12-14 — Orchestration — revue de P8, fin des phases prévues

Branche / commits : `main`, fusion `--no-ff` de `feat/p8-heures` (faite à ma demande, dans une copie de travail
temporaire de `main` : la copie partagée restait sur `feat/p8-heures`) et ce commit de journal ; rien n'est
poussé (D-32).

Fait :
- P8 a changé de sujet à ma demande : plutôt qu'un import Takeout, YT-Historian lit « Mon activité » de Google,
  qui donne l'heure exacte des visionnages faits hors de Chrome (D-85, qui révise D-13 ; D-78 à D-80 de
  YT-Historian), et YT-HD lit ses sauvegardes en version 3 (D-86). Le travail dans YT-Historian, exception à la
  lecture seule de 01 §5.4, a été fait à ma demande dans son dépôt, selon ses propres règles.
- Revue de P8 : tests, typecheck, lint et build relancés sur `feat/p8-heures`, verts ; diff relu : ni donnée
  personnelle, ni identifiant réel, ni chemin privé ; arbre de la fusion identique à la branche vérifiée.
- Toutes les phases prévues (P0 à P8) sont faites.

Problèmes rencontrés : aucun.

Décisions : aucune nouvelle.

Non vérifié en réel : `npm start` n'a pas été relancé par cette revue ; la CI de P7 et P8 (rien n'est poussé) ;
la couverture de l'heure dans l'interface avec une sauvegarde quotidienne en version 3.

Points ouverts pour la suite :
- À faire, dans l'ordre : pousser `main` de YT-HD et celui de YT-Historian (avec mon accord) ; mettre à jour
  l'extension quotidienne (`npm run install:local` dans YT-Historian, que je lance moi-même) ; si je le veux,
  une « Synchro complète » ; après la première sauvegarde en version 3, `npm start -- --no-api` et
  `npm run verify`.
- Pour une session de finitions, après mes essais :
  - rafraîchissement des chiffres de l'API (les règles de YouTube demandent de rafraîchir ou d'effacer les
    données gardées plus de 30 jours) ;
  - seuils des pépites ; classe « abonnés masqués » ; sujets précis rattachés à leur grand thème ; figure
    « par appareil » ;
  - ne dessiner que les figures visibles (« Les vidéos » et « Les chaînes » frôlent les 200 ms au pire) ;
    largeurs sous 1 100 px ; script de mesure comme outil du dépôt ; logos ronds dans les étiquettes
    d'ECharts ; un seul avertissement de couverture sur « Le temps » ; badges recalculés quand la méthode du
    temps regardé change ;
  - `.claude/launch.json` : toujours ni ignoré ni commité.
