# Consigne — Session P4 : les chaînes et les vidéos

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3 (barre, temps regardé, découverte, historique), §4 (D-09, D-17, D-18, D-41,
  D-42, D-44, D-45, D-50 à D-55), §6.2 ;
- `docs/02-PHASES.md` : la note commune, les tableaux « face à la période » de §P2 et §P3, et §P4 ;
- `docs/04-SOURCES.md` §2 et §3 (barre absente, durées absurdes, vidéos disparues) ;
- `docs/05-CATALOGUE.md` §5 et §7 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P3 et leurs points ouverts.

Ce que P0 à P3 ont livré et que tu réutilises sans le réécrire :

- les pages « Les chaînes » et « Les vidéos » portent déjà les listes complètes (D-41, `src/ui/lists/` : tri,
  filtre « n » de D-45, recherche, virtualisation) : tes figures s'ajoutent à ces pages ;
- `src/core/query/lists.ts` : lignes des listes et des fiches, `completion` (D-42) ;
- `src/core/query/days.ts` : jours de la période et base des moyennes (D-50) ; `race.ts` et `cloud.ts` :
  classements de chaînes ;
- tranches (`SliceSchema`, `applySlices`, route, libellés), dont `days` (D-51) ;
- `src/ui/charts/` : le composant `Chart` et ses règles (D-54) ;
- dataset (01 §6.2) : `durationS`, `publishedDayNum` (âge au visionnage : `dayNum − publishedDayNum`, sans
  analyse de date), `kind`, `gone`, `bar` ;
- `private/p3-measure.ts` : le script de mesure de P3 (Chrome sans interface, hors de git).

Travaille **dans ce dossier**, sur la branche `feat/p4-chaines-videos`.

## But

Les pages « Les chaînes » et « Les vidéos », pour tout ce que la sauvegarde permet. Badges (P5) et chiffres de
l'API (P7) viennent après.

## Contenu

1. **D'abord, à me proposer avant de coder**, avec une mesure sur mes données (chiffres dans `private/`, pas dans
   le dépôt) :
   - les seuils de la rétention (chaînes que je finis ou que j'abandonne) et le nombre minimal de barres pour
     qu'une moyenne compte (le catalogue en demande 10 pour les badges) ;
   - la découverte face aux filtres : elle est définie sur tout l'historique (01 §3) ; dis comment « découvertes
     par année » et « suivies depuis le plus longtemps » se comportent avec une période et avec les autres
     filtres (aucune figure n'ignore la période, D-50) ;
   - une règle commune pour les égalités des classements, si tu la juges utile (P2 départage la course par la
     chaîne arrivée la première à sa valeur, les listes par l'autre mesure puis la découverte).
2. **Les chaînes** (catalogue §5).
   - Liste complète, triable : vidéos vues, temps regardé, complétion (D-42), première et dernière vue (elle
     complète la liste de P1).
   - Nombre de chaînes dont j'ai vu au moins / plus de n vidéos.
   - Chaîne la plus regardée, année par année (vidéos et temps regardé).
   - Chaînes découvertes par année, et en moyenne sur une période (base de D-50).
   - Chaînes suivies depuis le plus longtemps (écart entre première et dernière vue).
   - Rétention : complétion moyenne, chaînes que je finis ou que j'abandonne, aux seuils validés.
   - Concentration : part du temps regardé qui va aux 10 premières chaînes, par année.
3. **Les vidéos** (catalogue §7).
   - Vidéos les plus revues et première vidéo vue.
   - Vidéo la plus longue, la plus courte, la plus ancienne (date de publication). Pour la plus longue, dis si le
     plafond s'applique (directs, 04-SOURCES §3 E).
   - Durée des vidéos regardées : répartition et évolution par année.
   - Âge d'une vidéo quand je la regarde.
   - Complétion : répartition de la barre, en rappelant que « 10 % » veut dire « de 0 à 10 % ».
4. **Complétion** d'une vidéo et d'une chaîne : règle fixée par P1 (D-42, barre de chaque visionnage), calculée
   par `completion` dans `src/core/query/lists.ts` ; réutilise-la.
5. **Face à la période** : écris le comportement de chaque figure dans un tableau de 02 §P4, comme en §P2 et §P3.
6. **Clic pour détailler** partout. Une classe de durée, d'âge ou de barre demande une nouvelle sorte de
   tranche : ajoute-la à `SliceSchema`, à `applySlices`, à la route et aux libellés, avec leurs tests.
7. Calculs purs et testés dans la couche de requêtes ; pas d'analyse de date dans les boucles (D-19).

## Vérification

- **Tests** :
  - calculs de chaque figure ;
  - complétion et nombre minimal de barres ;
  - vidéos disparues incluses ou non ;
  - âge négatif (visionnage avant la date de publication d'une première diffusion) traité ;
  - découverte face à la période ;
  - nouvelles tranches (schéma, `applySlices`, route).
- **En réel** :
  - figures et listes sur mes données ;
  - 200 ms tenues sur les deux pages, dessin compris. Mesure dans un Chrome à l'écran ou sans interface (script
    de P3) : le panneau caché du navigateur intégré fausse la mesure (journaux de P1 à P3). La marge de « Le
    temps » est réduite (journal de P3) : ne l'alourdis pas.

## Hors périmètre

Coups de foudre, chaînes délaissées et autres badges (P5) ; part du catalogue, petites et grandes chaînes,
vues globales et pépites (P7).

## Fin de session

Branche `feat/p4-chaines-videos`, décisions numérotées à partir de **D-61** (01 §4). Avant de fusionner dans
`main` : tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §3 (rétention, découverte face aux filtres) et §4 ;
- 02 : P4 cochée, avec le comportement des figures face à la période ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
