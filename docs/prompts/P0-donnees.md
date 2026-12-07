# Consigne — Session P0 : données et couche de requêtes

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` en entier (en particulier §2.1, §2.3, §3, D-08, D-13, D-16 à D-21, D-25 à D-30,
  §5.1, §6.1, §6.2) ;
- `docs/02-PHASES.md` §P0 ;
- `docs/04-SOURCES.md` en entier ;
- `docs/05-CATALOGUE.md` §1 et §3 ;
- la fin de `docs/03-JOURNAL.md`.

Code de YT-Historian à recopier (pas à importer), au commit `fc9ade9`, dans
`%USERPROFILE%\Desktop\Vrac_\YT-Historian_v2` (**lecture seule**) : 04-SOURCES §5.

Travaille **dans ce dossier**, sur la branche `feat/p0-donnees` (pas de worktree : `data/` n'y serait pas).

## But

Transformer ma dernière sauvegarde de YT-Historian en `data/dataset.json`, et écrire la couche de requêtes qui
en tire les chiffres clés selon les réglages et les filtres, avec des chiffres **vérifiés par une autre voie**.
Pas d'interface dans cette phase (la page du squelette reste telle quelle), pas de Data API, pas de Takeout.

## Contenu

1. **Lecture de la sauvegarde** (`src/core/backup/`, `src/ingest/`).
   - Recopie les schémas et la lecture de YT-Historian (04-SOURCES §5), avec en en-tête le fichier et le commit
     d'origine, et les adaptations prévues : pas de `SettingsSchema`, pas d'écriture.
   - Trouve la plus récente par son `createdAt` interne dans `%USERPROFILE%\Downloads\YT-Historian\` (jamais
     `YT-Historian-dev\`) ; option `--backup <fichier>`. Messages clairs : dossier vide, fichier illisible,
     version de format inconnue.
   - `removalTokens` n'apparaît dans aucune sortie (test).
2. **Normalisation** selon 01 §3.
   - Visionnages : une vidéo × un jour local Europe/Paris (D-16, D-28). Pour chacun : heure de la première
     ouverture exacte (ou aucune), nombre d'ouvertures, sources.
   - Champs de date précalculés (D-19) : jour, numéro de jour, année, mois, jour de semaine, heure, minute.
   - Barre du visionnage selon D-17. Cas limites à trancher et tester :
     - un relevé le jour même d'un visionnage (avant ou après son heure, ou visionnage sans heure) ;
     - plusieurs relevés entre deux visionnages (je propose le plus récent) ;
     - un relevé `null` ;
     - une observation du suivi de lecture avec une position mais sans `percent`.
     Si un de ces choix change un chiffre de façon visible, propose-le-moi avant de le figer.
   - Vidéos disparues (01 §3) ; dernière barre connue par vidéo (pour la complétion des phases suivantes).
3. **Contrôles** (01 §2.1 étape 4).
   - Doublons comptés et signalés, pas retirés (D-30), avec les jours couverts de `watch-days.ts`. Ma dernière
     sauvegarde date peut-être d'avant la mise à jour de mon extension quotidienne : des doublons sont alors
     attendus.
   - Vidéos disparues, visionnages sans heure, visionnages au-delà du plafond, références orphelines.
4. **Dataset** (`src/core/dataset.ts`).
   - Fixe le contrat de 01 §6.2 (la forme proposée peut changer : dis pourquoi au journal) : schéma zod commun à
     l'écriture et à la lecture, version, empreintes des sources.
   - Écriture atomique (fichier temporaire puis renommage). Pas de réécriture si les empreintes n'ont pas
     changé ; `--force` pour tout refaire.
5. **`npm run ingest`** (`tools/ingest.ts`, qui remplace le message actuel) : rapport en français en console
   (sauvegarde lue, comptes de contrôle, durée).
6. **Couche de requêtes** (`src/core/query/`, D-21), pure et testée.
   - Réglages du temps regardé et filtres globaux, avec leurs défauts (01 §6.3, section `watchTime` et
     `filters` ; la persistance viendra en P1).
   - Temps regardé de chaque visionnage (D-04, D-09, D-18).
   - Visionnages retenus selon les filtres (§1 du catalogue).
   - Tranches : au moins jour, mois, année, chaîne, vidéo.
   - Chiffres clés du catalogue §3, au total et par année : vidéos vues, visionnages, temps regardé, chaînes
     distinctes, période couverte.
   - Mesure la durée de la sélection et des chiffres clés sur mon dataset : la cible de l'interface est de
     200 ms pour tout un redessin (01 §2.3).
7. **Recalcul indépendant** : un outil (`npm run verify`, nom libre).
   - Il relit la sauvegarde brute avec des boucles simples, sans la normalisation ni la couche de requêtes,
     refait les chiffres clés au total et par année pour les deux méthodes et les deux réglages « sans barre »
     (plafond par défaut), et les compare à ceux de la couche de requêtes sur le dataset.
   - Il affiche « écart nul » ou les différences. Méthode : `independentStats` de `tools/backup-report.ts` de
     YT-Historian.

## Vérification

- **Tests**, sur des sauvegardes **synthétiques** construites par des fonctions de test (gzip par `node:zlib`),
  jamais sur mes données (D-24, D-25) :
  - lecture : versions 1 et 2, version inconnue, fichier corrompu, choix de la plus récente ;
  - visionnages : changement d'heure, visionnage entre minuit local et minuit UTC, plusieurs ouvertures le même
    jour, entrée « jour » et ouverture exacte le même jour ;
  - barre : cas de D-17 et de l'étape 2 ;
  - temps regardé : deux méthodes, sans barre, plafond, durée inconnue ;
  - filtres et tranches ; doublons ; absence des jetons ; dataset invalide refusé.
- **En réel**, sur ma dernière sauvegarde :
  - `npm run ingest` (durée), puis un second lancement qui ne réécrit rien ;
  - `npm run verify` : écart nul.
  - Les chiffres obtenus vont dans `private/` ou dans ton bilan pour moi, **jamais** dans le dépôt.

## Hors périmètre

L'interface (P1), la Data API (P7), le Takeout (P8). Aucune écriture dans le dossier des sauvegardes, dans
YT-Historian ni dans l'ancien clone (01 §5.4).

## Fin de session

Branche `feat/p0-donnees`, décisions numérotées à partir de **D-33**. Avant de fusionner dans `main` :
`npm test`, `npm run typecheck`, `npm run lint`, `npm run build` verts. **Ne pousse pas** : demande-le-moi.

Puis la documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2 (code créé), §3 si le vocabulaire se précise, §4, §6.1 et §6.2 (contrat du dataset fixé) ;
- 02 : P0 cochée ;
- 03 : entrée complète ;
- README et CLAUDE.md (commandes `ingest` et du recalcul).

Termine par un court bilan pour moi : fait, pas fait, à décider, et les chiffres clés de ma sauvegarde (dans
le bilan seulement).
