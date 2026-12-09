# Consigne — Session P6 : rétrospective annuelle

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3, §4 en entier (en particulier D-39, D-44, D-50, D-53, D-54, D-61, D-63,
  D-66, D-69 à D-72) ;
- `docs/02-PHASES.md` : la note commune, les tableaux « face à la période » de §P2 à §P5, et §P6 ;
- `docs/05-CATALOGUE.md` §8, et les sections qu'elle rassemble (§3 à §6) ;
- dans `docs/03-JOURNAL.md` : les entrées de P2 à P5 et leurs points ouverts.

Ce que P0 à P5 ont livré et que tu réutilises sans le réécrire :

- chiffres clés : `keyFigures` et `keyFiguresByYear` (`src/core/query/key-figures.ts`, vérifiés par
  `npm run verify`), `selectionKeyFigures` ;
- jours (`days.ts`) : `yearRange`, `periodRange`, `dailySeries`, `busiestDays` (jour record), `averages` (base
  des moyennes, D-50) ; suites et pauses (`streaks.ts`) ;
- chaînes : `channelRowsByYear`, `topChannelByYear`, `discoveries` (`channels.ts`, D-61) ; règle des égalités et
  `topBy` (`rank.ts`, D-63) ;
- relation (P5) : `crushWall` (les coups de foudre découverts dans une plage de jours), `eras`, `loves`,
  `discoveryFigure` (`relationship.ts`) ; les badges sur toute la relation (`badges.ts`, D-66), calculés une fois
  dans l'état (`createAppState`, `computed` `badges`) ;
- heures et séances (`hours.ts`) : `sessions`, `hourProfile`, `hourCoverage` (D-59), si une figure de l'heure
  entre dans la page ;
- interface : tuiles des chiffres clés et des jours records de `Overview.tsx` (`CountUp`), `Chart`, figures de
  `Relationship.tsx`, boutons de chaîne avec leurs badges, panneau et tranches (`year`, `day`, `channel`,
  `discovered`, `badge`, `path`…) ;
- la page `year` existe déjà dans la route et la navigation (`src/ui/pages/pages.ts`, « Mon année ») : elle est
  vide ;
- `private/p5-measure.ts` : le script de mesure de P5 (Chrome sans interface, adresse en argument), hors de git.

Travaille **dans ce dossier**, sur la branche `feat/p6-retrospective`.

## But

« Mon année YouTube » : une page par année qui se lit comme un récit, à partir de ce qui existe déjà.

## Contenu

1. **D'abord, un correctif à part** (point ouvert de P5) : les infobulles d'ECharts insèrent les noms de chaînes
   et de vidéos sans échappement HTML. Une fonction commune, testée, appliquée à toutes les infobulles, dans un
   commit `fix` séparé, avant d'en ajouter de nouvelles.
2. **À me proposer avant de coder**, avec une maquette de la page (comme en P1) et une mesure sur mes données
   (chiffres dans `private/`) :
   - la rétrospective face aux filtres. L'année de la page est-elle le filtre de période global (choisir une
     année règle la période, la barre latérale le montre), ou une année propre à la page, dans la route, qui
     ignore la période globale et le dit ? Les autres filtres (temps minimal, durée, vidéos disparues, méthode
     du temps regardé) suivent-ils ? Précédents : aucune figure n'ignore la période sans le dire (D-50) ;
     l'année du nuage ne fait que réduire la période (D-50) ; découverte et badges jugés sur toute la relation,
     les filtres ne choisissant que les chaînes montrées (D-61, D-66) ;
   - les années incomplètes : la première (l'historique commence en cours d'année) et celle de la sauvegarde.
     Comment le dire, et sur quelle base comparer à l'année précédente : totaux, par jour de la période (D-50),
     ou mêmes dates de l'année précédente ;
   - la comparaison : quels chiffres (chiffres clés, moyennes, chaînes qui entrent dans le top ou en sortent,
     découvertes…), hausse ou baisse en valeur et en pourcentage, et la règle de « stable » ; la première année
     n'en a pas ; une année précédente vide ;
   - le contenu au-delà du catalogue (§8 : chiffres clés, top chaînes, jour record, découvertes et coups de
     foudre, comparaison). P5 suggère d'y reprendre le mur des coups de foudre, les ères et « comment je
     découvre » de l'année ; d'autres calculs existent (plus longue suite, séance la plus longue, heure de
     pointe, vidéos les plus revues). Propose une liste courte, qui se lit en récit, sans refaire les autres
     pages ;
   - la mise en page : une page longue, des cartes, la navigation d'une année à l'autre (précédente, suivante,
     liste des années ; clavier).
3. **Calculs** : les chiffres viennent des fonctions existantes ; une fonction nouvelle seulement pour la
   comparaison et ce que la mise en page validée demande, pure et testée, dans la couche de requêtes, sans
   analyse de date dans les boucles (D-19).
4. **Face aux filtres** : écris le comportement de chaque élément de la page dans un tableau de 02 §P6, comme
   les tableaux de §P2 à §P5.
5. **Clic pour détailler** sur chaque élément. Une nouvelle sorte de tranche, ou une année dans la route de la
   page, s'ajoute à `SliceSchema`, à `applySlices`, à la route et aux libellés, avec leurs tests (aller-retour,
   refus).
6. **200 ms** pour changer d'année et pour changer un filtre, dessin compris. Les figures de toute la relation
   ne se recalculent que si l'ensemble des chaînes montrées change (précédent de D-72).

## Vérification

- **Tests** :
  - chiffres de la rétrospective égaux à ceux des autres pages pour la même année : chiffres clés, top
    chaînes, jour record, découvertes, coups de foudre, calculés par les mêmes fonctions sous la période de
    cette année ;
  - comparaison : hausse, baisse, stable ; première année (pas d'année précédente) ; année précédente vide ;
  - années incomplètes (la première, celle de la sauvegarde) signalées comme telles ;
  - route de la page et nouvelles tranches, s'il y en a.
- **En réel** :
  - chaque année de mon historique, thèmes clair et sombre, de 1 100 à 1 500 px ;
  - 200 ms tenues (changement d'année et de filtre), mesurées dans un Chrome à l'écran ou sans interface (une
    copie du script de P5 dans `private/`), pas dans le panneau caché du navigateur intégré.

## Hors périmètre

La Data API (P7) : la rétrospective pourra montrer les catégories plus tard, sur décision.

## Fin de session

Branche `feat/p6-retrospective`, décisions numérotées à partir de **D-73** (01 §4). Avant de fusionner dans
`main` : tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2 (page et fonctions de P6), §3 si un terme est nouveau, §4 ;
- 02 : P6 cochée, avec le comportement de chaque élément face aux filtres ;
- 05-CATALOGUE : §8 si le contenu validé diffère ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
