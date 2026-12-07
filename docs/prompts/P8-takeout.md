# Consigne — Session P8 : import Takeout facultatif (l'heure des visionnages)

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §3 (heure connue, couverture), §4 (D-03, D-10, D-13, D-16, D-28, D-30), §6.2,
  §6.5 ;
- `docs/02-PHASES.md` §P8 ;
- `docs/04-SOURCES.md` §2 et §4 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 et P3 et leurs points ouverts.

Règle de jour à reprendre : `src/core/watch-days.ts` de YT-Historian (D-76 de son journal), déjà recopiée en P0.

Travaille **dans ce dossier**, sur la branche `feat/p8-takeout`.

## But

Donner l'heure exacte aux visionnages que la sauvegarde ne connaît qu'au jour, à partir d'un export Takeout que
je fournis, **sans ajouter un seul visionnage** (D-13).

## Contenu

1. **Format** : relève le format réel d'un `watch-history.json` que je déposerai dans `data/takeout/` (entrées de
   vidéo, Short, post, publicité), en lecture seule, et décris-le dans 01 §6.5, sans aucune donnée.
   - Si je n'ai qu'une archive `.zip`, propose-moi : l'extraire moi-même, ou une lecture du zip (sans dépendance
     de préférence, sinon une décision).
2. **Lecture** validée par zod ; posts, publicités et recherches écartés (D-03, D-10).
3. **Appariement** : une entrée du Takeout donne son instant à un visionnage « jour » de la même vidéo dont le
   jour est son jour local, ou son jour UTC (D-76 de YT-Historian). Plusieurs entrées le même jour : la première
   donne l'heure, le nombre d'ouvertures suit.
   - Une entrée sans visionnage correspondant est **comptée, jamais ajoutée**.
   - Le jour d'un visionnage complété reste-t-il le jour de la synchro, ou devient-il le jour local de l'instant
     (cas du jour UTC) ? Propose-le-moi.
4. **Dataset** : empreinte du Takeout dans `sources` ; préparation inchangée sans Takeout.
5. **Rapport** :
   - visionnages « jour » complétés ;
   - entrées sans visionnage correspondant ;
   - couverture de l'heure avant et après.

## Vérification

- **Tests**, sur des exports synthétiques :
  - appariement (jour local, jour UTC, plusieurs ouvertures) ;
  - entrées écartées ;
  - aucun visionnage ajouté ;
  - préparation sans Takeout.
- **En réel**, sur mon export :
  - nombre de visionnages identique avant et après ;
  - couverture en hausse, visible dans les figures de P3.

## Hors périmètre

Ajouter des visionnages, lire l'historique des recherches, modifier YT-Historian ou sa sauvegarde.

## Fin de session

Branche `feat/p8-takeout`, décisions numérotées à la suite du journal. Avant de fusionner dans `main` : tests,
typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §4, §6.2, §6.5 ;
- 02 : P8 cochée ;
- 03 : entrée complète ;
- README : programmer un export Takeout, où déposer le fichier.

Termine par un court bilan pour moi : fait, pas fait, à décider.
