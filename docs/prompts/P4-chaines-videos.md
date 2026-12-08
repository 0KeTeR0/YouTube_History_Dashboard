# Consigne — Session P4 : les chaînes et les vidéos

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3 (barre, temps regardé, découverte), §4 (D-09, D-17, D-18), §6.2 ;
- `docs/02-PHASES.md` : la note commune et §P4 ;
- `docs/04-SOURCES.md` §2 et §3 (barre absente, durées absurdes, vidéos disparues) ;
- `docs/05-CATALOGUE.md` §5 et §7 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P3 et leurs points ouverts.

Travaille **dans ce dossier**, sur la branche `feat/p4-chaines-videos`.

## But

Les pages « Les chaînes » et « Les vidéos », pour tout ce que la sauvegarde permet. Badges (P5) et chiffres de
l'API (P7) viennent après.

## Contenu

1. **Les chaînes** (catalogue §5).
   - Liste complète, triable : vidéos vues, temps regardé, complétion (D-42),
     première et dernière vue (elle complète la liste de P1).
   - Nombre de chaînes dont j'ai vu au moins / plus de n vidéos.
   - Chaîne la plus regardée, année par année (vidéos et temps regardé).
   - Chaînes découvertes par année, et en moyenne sur une période.
   - Chaînes suivies depuis le plus longtemps (écart entre première et dernière vue).
   - Rétention : complétion moyenne, chaînes que je finis ou que j'abandonne. Seuils à me proposer, avec le
     nombre minimal de barres pour qu'une moyenne compte (le catalogue en demande 10 pour les badges).
   - Concentration : part du temps regardé qui va aux 10 premières chaînes, par année.
2. **Les vidéos** (catalogue §7).
   - Vidéos les plus revues et première vidéo vue.
   - Vidéo la plus longue, la plus courte, la plus ancienne (date de publication). Pour la plus longue, dis si le
     plafond s'applique (directs, 04-SOURCES §3 E).
   - Durée des vidéos regardées : répartition et évolution par année.
   - Âge d'une vidéo quand je la regarde.
   - Complétion : répartition de la barre, en rappelant que « 10 % » veut dire « de 0 à 10 % ».
3. Complétion d'une vidéo et d'une chaîne : la règle est fixée par P1 (D-42, barre de chaque visionnage) et
   calculée dans `src/core/query/lists.ts` ; réutilise-la. Les seuils de la rétention restent à me proposer.
4. Clic pour détailler partout ; calculs purs et testés.

## Vérification

- **Tests** :
  - calculs de chaque figure ;
  - complétion et nombre minimal de barres ;
  - vidéos disparues incluses ou non ;
  - âge négatif (visionnage avant la date de publication d'une première diffusion) traité.
- **En réel** :
  - figures et listes sur mes données ;
  - 200 ms tenues.

## Hors périmètre

Coups de foudre, chaînes délaissées et autres badges (P5) ; part du catalogue, petites et grandes chaînes,
vues globales et pépites (P7).

## Fin de session

Branche `feat/p4-chaines-videos`, décisions numérotées à la suite du journal. Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §3 (complétion) et §4 ;
- 02 : P4 cochée ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
