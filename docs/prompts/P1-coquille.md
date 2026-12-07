# Consigne — Session P1 : coquille de l'interface

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` en entier (en particulier §2, §3, D-15, D-19 à D-25, D-33 à D-40, §5.1, §6.2,
  §6.3) ;
- `docs/02-PHASES.md` : la note commune et §P1 ;
- `docs/05-CATALOGUE.md` §1 et §2 ;
- dans `docs/03-JOURNAL.md` : l'entrée de P0 et ses points ouverts.

Ce que P0 a livré et que tu réutilises sans le réécrire :

- `src/core/dataset.ts` : `decodeDataset` (texte → dataset validé), `DatasetError` et ses codes ;
- `src/core/query/` : `prepareDataset`, `select`, `applySlices`, `SliceSchema`, `selectionKeyFigures` ;
- `src/core/settings.ts` : schémas et défauts des sections `watchTime` et `filters` ;
- `src/core/time.ts` : `localDay` et `TIME_ZONE` ;
- `src/ingest/ingest.ts` (`ingest`), `src/ingest/report-text.ts` (`ingestReportText`),
  `src/ingest/backup-file.ts` (`defaultBackupFolder`, `IngestError`) et `tools/ingest.ts` (`DATASET_PATH`).

Travaille **dans ce dossier**, sur la branche `feat/p1-coquille`.

## But

Une interface qui s'ouvre par `npm start`, montre mes données, et offre ce que toutes les pages partagent :
réglages et filtres globaux, navigation, clic pour détailler, listes, fiches. Les figures des sections viennent
ensuite (P2 à P7).

## Contenu

1. **À me proposer d'abord**, avant de tout construire (attends mon accord) :
   - **la mise en page** : la barre latérale, la navigation entre les pages de 01 §1, le panneau « détailler »,
     les fiches, le style (CSS natif, thème clair et sombre). Une maquette simple (HTML statique ou capture du
     squelette) me suffit ;
   - **la complétion des fiches** : la complétion moyenne d'une chaîne et la progression d'une vidéo se
     calculent-elles sur la barre de chaque visionnage (`bar`, D-17) ou sur la dernière barre de chaque vidéo
     (`lastBar`) ? P0 garde les deux. Montre-moi l'écart sur quelques chaînes (dans la conversation, pas dans
     le dépôt) ; mon choix devient une décision, reprise par P4.
2. **`npm start`** (`tools/start.ts`, D-15, 01 §2.1 étape 7).
   - Préparation par `ingest()` de P0 si une source a changé, avec son rapport (`ingestReportText`). Elle prend
     environ 2 s quand elle refait le dataset : dis ce qui se passe.
   - Si la préparation échoue (aucune sauvegarde, sauvegarde invalide) : ouvre quand même l'ancien dataset s'il
     existe, en le disant ; sinon arrête-toi sur le message de la préparation.
   - Build si les sources de l'interface ont changé (empreinte, comme celle du code de préparation de P0).
   - Service de `dist/` et du dataset sur `localhost` (D-20 : intergiciel Vite qui sert `data/dataset.json` et
     rien d'autre de `data/`, jamais copié dans `dist/`).
   - Ouverture de la page dans Chrome.
   - `npm run dev` et `npm run preview` servent aussi le dataset.
3. **Chargement**.
   - Lecture par `decodeDataset`. Un écran clair par code de `DatasetError` (`not_json`, `not_a_dataset`,
     `unsupported_version`, `invalid`) et si le dataset manque, avec quoi faire (« lance `npm run ingest` »).
   - La validation prend quelques centaines de ms dans Node : mesure-la dans Chrome, affiche un état de
     chargement.
   - `prepareDataset` une fois.
   - La sauvegarde lue et sa date (`sources.backup`), visibles dans la barre latérale.
4. **État** (D-22).
   - Signaux.
   - Réglages et filtres dans le `localStorage` (01 §6.3) : les schémas `watchTime` et `filters` de P0, plus
     `ui` et l'enveloppe versionnée ; lecture tolérante section par section, écriture stricte.
   - Page courante dans le fragment de l'URL, routage maison.
   - `today` est le jour local Europe/Paris (`localDay(Date.now(), TIME_ZONE)`), calculé dans l'interface et
     passé à `select`.
   - `select` refait le temps regardé et la sélection : sépare-les si la mesure des 200 ms le demande.
5. **Barre latérale** (catalogue §1) : tous les réglages et filtres globaux, une pastille par filtre actif (clic
   sur la pastille = retirer le filtre), thème.
6. **Clic pour détailler** (§2) : tranche (01 §2.3, `SliceSchema`) → panneau listant les vidéos et les chaînes
   correspondantes (`applySlices`). Composant ECharts commun (D-23) : import par modules, thème,
   redimensionnement, clic → tranche.
7. **Listes** des vidéos et des chaînes : tri par chaque colonne, filtre « exactement / au moins / au plus n
   vidéos vues », virtualisées (sans dépendance), recherche par nom, liens vers YouTube.
8. **Fiches** (partie sauvegarde ; « part du catalogue » et « vues globales » arrivent en P7) :
   - chaîne : logo, mes visionnages dans le temps (petite figure), temps regardé, complétion moyenne, première et
     dernière vidéo ;
   - vidéo : miniature, chaîne, mes visionnages, progression, date de publication.
9. **Accueil provisoire** : les chiffres clés de P0 (`selectionKeyFigures`). Le bandeau des doublons s'affiche
   quand `report.duplicateViewings` n'est pas nul (D-30).
10. **Tests de composants** : ajoute happy-dom et `@testing-library/preact` en dépendances de développement
    (D-24, versions de YT-Historian).

## Vérification

- **Tests** :
  - réglages (lecture tolérante, valeurs refusées) ;
  - routage ;
  - pastilles ;
  - tranches et panneau « détailler » ;
  - tri et filtres des listes ;
  - fiches, dont la complétion choisie ;
  - écrans d'erreur du chargement, un par code ;
  - le dataset n'est pas dans `dist/` après `npm run build` (test) ;
  - l'intergiciel ne sert que `data/dataset.json`.
- **En réel**, dans Chrome (navigateur intégré ou Claude in Chrome), sur `localhost` :
  - `npm start` depuis rien, puis une seconde fois sans préparation ni build ;
  - chaque réglage et filtre change les chiffres, sa pastille apparaît, et il survit à un rechargement ;
  - un changement de filtre en moins de 200 ms (mesure notée au journal, sans chiffres de mes données) ;
  - chargement validé du dataset (mesure notée au journal) ;
  - listes fluides sur toutes mes vidéos ;
  - thème clair et sombre.

## Hors périmètre

Les figures des sections du catalogue (P2 à P7), les badges (P5), la Data API (P7).

## Fin de session

Branche `feat/p1-coquille`, décisions numérotées à partir de **D-41** (01 §4). Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2.2, §3 (complétion), §4, §6.3 (réglages fixés) ;
- 02 : P1 cochée ;
- 03 : entrée complète ;
- README (installation, `npm start`, dépannage) et CLAUDE.md (commandes).

Termine par un court bilan pour moi : fait, pas fait, à décider.
