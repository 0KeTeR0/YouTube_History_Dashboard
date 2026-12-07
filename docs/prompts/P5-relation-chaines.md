# Consigne — Session P5 : ma relation avec les chaînes

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3, §4 en entier, §6.3 (section `badges`) ;
- `docs/02-PHASES.md` : la note commune et §P5 ;
- `docs/05-CATALOGUE.md` §5 et §6 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P4 et leurs points ouverts (séances de P3, complétion de P4).

Référence locale, **hors de git** : `analyses/channels.mjs`, le script qui a testé les badges le 07/12/2026 sur
ma sauvegarde. Il affiche des noms de chaînes : ne recopie ni ses sorties ni ses exemples dans le dépôt (D-25).

Travaille **dans ce dossier**, sur la branche `feat/p5-relation`.

## But

Le cœur du projet : les badges de chaînes, visibles partout, et les vues qui racontent ma relation avec chaque
chaîne.

## Contenu

1. **D'abord, à me proposer avant de coder** :
   - les badges suivent-ils le filtre de période, ou toujours toute l'histoire (« délaissée » se juge-t-elle à
     aujourd'hui ou à la fin de la période) ?
   - la règle du 🔁 Retour de flamme, à vérifier sur mes données (le test du cadrage en trouvait beaucoup la même
     année) ;
   - l'hypothèse des chemins de découverte, mesurée sur mes données (dans `private/`).
2. **Badges** (catalogue §6.1).
   - Les 11 définitions, en fonctions pures testées.
   - Seuils réglables dans une section avancée des réglages (01 §6.3, section `badges`).
   - Infobulle qui dit pourquoi.
   - Affichés partout où une chaîne apparaît : listes, nuage des logos, fiches, panneau « détailler ».
   - Filtre « chaînes ayant tel badge » dans les listes.
3. **Figures** (catalogue §6.1 et §6.2) :
   - mur des coups de foudre (frise, courbe des 60 jours après la découverte) ;
   - histoire d'une chaîne en tête de sa fiche (frise et phrase) ;
   - fidélité ou passade ;
   - ères ;
   - anciennes et nouvelles amours ;
   - durée de vie des relations ;
   - chemins de découverte (séances de P3, couverture de l'heure affichée).
4. Clic pour détailler partout.

## Vérification

- **Tests** :
  - chaque badge à ses seuils (juste en dessous, juste au-dessus) ;
  - « De cœur » selon la mesure choisie ;
  - phrase de l'histoire ;
  - ères ;
  - chemins de découverte sur fixtures synthétiques.
- **En réel** :
  - nombre de chaînes par badge égal à un recalcul indépendant sur ma sauvegarde (le script local, adapté si les
    définitions ont changé) : écart nul, chiffres dans `private/` ;
  - 200 ms tenues.

## Hors périmètre

La rétrospective (P6), la Data API (P7).

## Fin de session

Branche `feat/p5-relation`, décisions numérotées à la suite du journal. Avant de fusionner dans `main` : tests,
typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §3 (badges), §4, §6.3 ;
- 02 : P5 cochée ;
- 05-CATALOGUE : définitions finales des badges si elles ont changé ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
