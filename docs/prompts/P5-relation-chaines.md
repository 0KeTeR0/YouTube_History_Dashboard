# Consigne — Session P5 : ma relation avec les chaînes

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3, §4 en entier (en particulier D-42, D-44, D-50, D-57, D-59, D-61 à D-63),
  §6.3 (sections `retention` et `badges`) ;
- `docs/02-PHASES.md` : la note commune, les tableaux « face à la période » de §P2 à §P4, et §P5 ;
- `docs/05-CATALOGUE.md` §5 et §6 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P4 et leurs points ouverts.

Ce que P0 à P4 ont livré et que tu réutilises sans le réécrire :

- `src/core/query/channels.ts` : chaîne la plus regardée par année, découvertes, suivies depuis le plus
  longtemps, `retention` et `retentionClass` (D-62) ; `rank.ts` : règle des égalités (D-63), `topBy` ;
- `prepareDataset` : découverte de chaque chaîne sur tout le dataset (`channelDiscovery`, D-61) et jour de
  publication des vidéos ; `classes.ts` : âge au visionnage ;
- `src/core/query/hours.ts` : `sessions()` (D-57) et la couverture de l'heure (`hourCoverage`, D-59) ;
- les endroits où une chaîne apparaît : listes (`src/ui/lists/`), nuage des logos (P2, logos en HTML), fiches et
  panneau (`src/ui/panel/`), listes de la rétention (P4) ; la page « Ma relation avec les chaînes »
  (`relationship`) est encore vide ;
- réglages (01 §6.3) : ajout d'une section sans changer de version, comme `retention` en P4 ;
- `private/p4-measure.ts` : le script de mesure de P4 (Chrome sans interface, adresse en argument), hors de git.

Référence locale, **hors de git** : `analyses/channels.mjs`, le script qui a testé les badges le 07/12/2026 sur
ma sauvegarde. Il affiche des noms de chaînes : ne recopie ni ses sorties ni ses exemples dans le dépôt (D-25).
Pour le recalcul, adapte-en une copie dans `private/` ; ne modifie pas `analyses/`.

Travaille **dans ce dossier**, sur la branche `feat/p5-relation`.

## But

Le cœur du projet : les badges de chaînes, visibles partout, et les vues qui racontent ma relation avec chaque
chaîne.

## Contenu

1. **D'abord, à me proposer avant de coder**, avec une mesure sur mes données (chiffres dans `private/`) :
   - les badges face aux filtres : suivent-ils la période et les autres filtres, ou toujours tout l'historique
     (« délaissée » se juge-t-elle au jour de la sauvegarde ou à la fin de la période) ? Précédents : la
     découverte est calculée sur tout le dataset, les filtres ne choisissant que les chaînes montrées (D-61) ;
     les fiches suivent les filtres (D-44) ;
   - 🎯 « Je finis tout » et 👋 « Zappée » sont les chaînes finies et abandonnées de la rétention (D-62, section
     `retention`, réglable depuis P4). Propose de reprendre ces seuils plutôt que d'en créer d'autres dans
     `badges`, ou dis pourquoi les séparer ;
   - la règle du 🔁 Retour de flamme, à vérifier sur mes données (le test du cadrage en trouvait beaucoup la même
     année) ;
   - l'hypothèse des chemins de découverte, mesurée sur mes données, avec la couverture de l'heure ;
   - l'histoire d'une chaîne en tête de sa fiche : suit-elle les filtres comme le reste de la fiche (D-44), ou
     raconte-t-elle toute la relation ?
2. **Badges** (catalogue §6.1).
   - Les 11 définitions, en fonctions pures testées ; ❤ « De cœur » classe selon D-63.
   - Seuils réglables dans « Réglages avancés » (01 §6.3, nouvelle section `badges`), avec pastille hors des
     défauts comme `retention`.
   - Infobulle qui dit pourquoi.
   - Affichés partout où une chaîne apparaît : listes, nuage des logos, fiches, panneau « détailler », listes de
     la rétention.
   - Filtre « chaînes ayant tel badge » dans les listes.
   - Calculés une fois par dataset ou par sélection, selon la règle validée, jamais par ligne ni par figure : la
     marge des 200 ms est mince sur « Les vidéos » et « Le temps » (journaux de P3 et P4).
3. **Figures** (catalogue §6.1 et §6.2), sur la page « Ma relation avec les chaînes » :
   - mur des coups de foudre (frise, courbe des 60 jours après la découverte) ;
   - histoire d'une chaîne en tête de sa fiche (frise et phrase) ;
   - fidélité ou passade ;
   - ères ;
   - anciennes et nouvelles amours (année de découverte, D-61) ;
   - durée de vie des relations ;
   - chemins de découverte (séances de P3, couverture de l'heure affichée, avertissement sous 90 %, D-59).
4. **Face à la période** : écris le comportement de chaque figure et des badges dans un tableau de 02 §P5.
5. **Clic pour détailler** partout. Une nouvelle sorte de tranche (un badge, un trimestre d'une ère…) s'ajoute à
   `SliceSchema`, à `applySlices`, à la route et aux libellés, avec leurs tests.
6. Calculs purs et testés dans la couche de requêtes ; pas d'analyse de date dans les boucles (D-19).

## Vérification

- **Tests** :
  - chaque badge à ses seuils (juste en dessous, juste au-dessus) ;
  - « De cœur » selon la mesure choisie, égalités comprises ;
  - badges face aux filtres, selon la règle validée ;
  - phrase de l'histoire ;
  - ères ;
  - chemins de découverte sur fixtures synthétiques ;
  - nouvelles tranches (schéma, `applySlices`, route) ; section `badges` des réglages (absente, invalide).
- **En réel** :
  - nombre de chaînes par badge égal à un recalcul indépendant sur ma sauvegarde (la copie adaptée du script
    local) : écart nul, chiffres dans `private/` ;
  - 200 ms tenues sur chaque page où les badges apparaissent, dessin compris, mesurées dans un Chrome à l'écran
    ou sans interface (script de P4), pas dans le panneau caché du navigateur intégré.

## Hors périmètre

La rétrospective (P6), la Data API (P7).

## Fin de session

Branche `feat/p5-relation`, décisions numérotées à partir de **D-66** (01 §4). Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §3 (badges), §4, §6.3 ;
- 02 : P5 cochée, avec le comportement des figures et des badges face à la période ;
- 05-CATALOGUE : définitions finales des badges si elles ont changé ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
