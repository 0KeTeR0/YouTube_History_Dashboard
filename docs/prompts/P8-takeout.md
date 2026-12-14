# Consigne — Session P8 : import Takeout facultatif (l'heure des visionnages)

> **Remplacée le 14/12/2026** : P8 est devenue « L'heure par « Mon activité » » (D-85, 02 §P8). Consigne
> gardée pour l'historique.

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2.1, §3 (visionnage, heure connue, couverture de l'heure), §4 (en particulier
  D-02, D-03, D-10, D-13, D-16, D-28, D-30, D-37, D-38, D-56 à D-59, D-69, D-78, D-81), §5, §6.2, §6.5 ;
- `docs/02-PHASES.md` : la note commune, le tableau « face à la période » de §P3, et §P8 ;
- `docs/04-SOURCES.md` §1, §2, §3 et §4 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0, P3 et P7 et leurs points ouverts.

Ce que P0 à P7 ont livré et que tu réutilises sans le réécrire :

- la règle des jours couverts de YT-Historian (D-76 de son journal), recopiée en P0 dans
  `src/core/backup/watch-days.ts`, qui sert déjà au compte des doublons (D-30) ;
- la préparation : `ingest()` (`src/ingest/`), ses empreintes (`sources.takeout` vaut `null` jusqu'ici, D-38) et
  son rapport ; le contrat du dataset, en version 2 depuis P7 (`src/core/dataset.ts`, schéma strict, D-81) ;
  `npm run verify`, le recalcul indépendant des chiffres clés ;
- la couverture de l'heure (`hourCoverage`, D-59) et les figures qui en dépendent : heures, carte heure × jour,
  séances (P3), chemins de découverte (P5) ;
- les gardes du dépôt (`test/repo-guards.test.ts`) : `data/`, `takeout*.zip` et `watch-history*.json` ne sont
  jamais commités ;
- `private/p6-measure.ts` : le dernier script de mesure (Chrome sans interface, adresse en argument), hors de
  git.

Lance toujours `npm start -- --no-api` et `npm run ingest -- --no-api` (D-78) : cette phase ne dépense aucune
unité de quota, et ne lit ni n'affiche `.env`.

Travaille **dans ce dossier**, sur la branche `feat/p8-takeout`.

## But

Donner l'heure exacte aux visionnages que la sauvegarde ne connaît qu'au jour, à partir d'un export Takeout que
je fournis, **sans ajouter un seul visionnage** (D-13).

## Contenu

1. **D'abord, sans Takeout** : mesure sur ma sauvegarde ce que la phase peut apporter (chiffres dans
   `private/`). Compte les visionnages « jour » par année et par source, et la couverture de l'heure, au total
   et par année. Dis-moi quelle période un export doit couvrir pour que ça vaille la peine : le dernier Takeout,
   de fin novembre 2026, est déjà dans la sauvegarde (04-SOURCES §4). Il n'y a pas encore de `data/takeout/` :
   je demanderai l'export à Google, ce qui peut prendre du temps. Attends-le sans coder la lecture à l'aveugle.
2. **Format** : relève le format réel du `watch-history.json` que je déposerai dans `data/takeout/` (entrées de
   vidéo, Short, post, publicité), en lecture seule, et décris-le dans 01 §6.5, sans aucune donnée.
   - Si je n'ai qu'une archive `.zip`, propose-moi : l'extraire moi-même, ou une lecture du zip (sans dépendance
     de préférence, sinon une décision).
3. **À me proposer avant de coder l'appariement**, avec une mesure sur mon export :
   - le jour d'un visionnage complété reste-t-il le jour de la synchro, ou devient-il le jour local de l'instant
     (cas du jour UTC) ? S'il change, deux visionnages de la même vidéo peuvent tomber le même jour local
     (D-16), et le nombre de visionnages ne doit pas changer ;
   - ce que deviennent `at`, `hour`, `minute`, `opens` et `sources` d'un visionnage complété ; si le sens d'un
     champ change, nouvelle version du dataset (01 §6.2) ;
   - l'effet sur le compte des doublons (D-30) et sur les séances (D-57), qui reposent aussi sur l'heure.
4. **Lecture** validée par zod ; Shorts, posts, publicités et recherches écartés (D-02, D-03, D-10).
5. **Appariement** : une entrée du Takeout donne son instant à un visionnage « jour » de la même vidéo dont le
   jour est son jour local, ou son jour UTC (règle de `watch-days.ts`). Quand plusieurs entrées tombent le même
   jour, la première donne l'heure et le nombre d'ouvertures suit.
   - Une entrée sans visionnage correspondant est **comptée, jamais ajoutée**.
   - Un visionnage qui a déjà l'heure n'est pas modifié.
6. **Dataset** : empreinte du Takeout dans `sources` (rien n'est réécrit si elle n'a pas changé) ; préparation
   inchangée sans Takeout.
7. **Rapport**, en console et dans le dataset :
   - visionnages « jour » complétés ;
   - entrées écartées, par sorte ;
   - entrées sans visionnage correspondant ;
   - couverture de l'heure avant et après.

## Vérification

- **Tests**, sur des exports synthétiques :
  - appariement : jour local, jour UTC autour de minuit, plusieurs ouvertures ;
  - visionnage qui avait déjà l'heure ;
  - entrées écartées ;
  - aucun visionnage ajouté ;
  - préparation sans Takeout ;
  - empreinte ;
  - Takeout illisible : signalé, préparation sans lui.
- **En réel**, sur mon export :
  - nombre de visionnages identique avant et après ;
  - `npm run verify` : écart nul ;
  - couverture en hausse, visible dans les figures de P3 et de P5 ;
  - 200 ms toujours tenues sur « Le temps » (copie du script de mesure dans `private/`).

## Hors périmètre

Ajouter des visionnages, lire l'historique des recherches, modifier YT-Historian ou sa sauvegarde, tout appel à
la Data API.

## Fin de session

Branche `feat/p8-takeout`, décisions numérotées à partir de **D-85** (01 §4). Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2.1, §4, §6.2, §6.5 ;
- 02 : P8 cochée ;
- 04-SOURCES : §4, avec le format relevé ;
- 03 : entrée complète ;
- README et liste des commandes de `CLAUDE.md` : programmer un export Takeout, où déposer le fichier, les
  options de la préparation.

Termine par un court bilan pour moi : fait, pas fait, à décider.
