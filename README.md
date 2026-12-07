# YouTube History Dashboard (YoHiDa)

Un tableau de bord **local** de mon historique YouTube, sous Windows et dans Chrome : chiffres clés, calendrier
et heures, chaînes et badges de chaînes, vidéos, rétrospective par année, thèmes et langues.

Il lit la sauvegarde quotidienne de mon extension YT-Historian, en prépare un jeu de données sur le disque, et
l'affiche dans une page servie sur `localhost`. Rien ne quitte la machine, hormis les images de YouTube
(miniatures, logos) et, si je le veux, quelques appels en lecture seule à la YouTube Data API.

> **En construction.** La préparation des données et leur vérification sont en place (P0) ; l'interface arrive
> phase par phase ([docs/02-PHASES.md](docs/02-PHASES.md)). L'ancien prototype React de ce dépôt est conservé à l'étiquette
> `v0-prototype`.

## Prérequis

- Windows et Chrome.
- Node.js 26 ou plus (`.nvmrc`).
- Les sauvegardes de YT-Historian dans `Téléchargements\YT-Historian\` (sauvegarde automatique de l'extension).
- Facultatif, plus tard (P7) : une clé de la YouTube Data API dans un fichier `.env`.

## Installation

```
npm install
```

## Utilisation

```
npm start
```

À venir (P1) : prépare `data/dataset.json` depuis la dernière sauvegarde si elle a changé, puis ouvre le
tableau de bord dans Chrome.

Préparer les données seulement (disponible) :

```
npm run ingest
```

Lit la plus récente des sauvegardes de `Téléchargements\YT-Historian\` (d'après la date écrite dedans, pas son
nom), la valide, en tire `data/dataset.json` et affiche un rapport de contrôle (doublons, vidéos disparues,
visionnages sans heure…). Si ni la sauvegarde ni le code n'ont changé, rien n'est réécrit.

- `npm run ingest -- --backup <fichier>` : lire une autre sauvegarde.
- `npm run ingest -- --force` : tout refaire.

Vérifier les chiffres clés par une autre voie :

```
npm run verify
```

Recalcule les chiffres clés (vidéos, visionnages, temps regardé, chaînes, période ; au total et par année)
directement depuis la sauvegarde du dataset, et les compare à ceux du tableau de bord : il doit afficher « écart
nul ». `-- --details` affiche aussi les chiffres.

## Dépannage

- « Aucune sauvegarde » ou « dossier introuvable » : activer la sauvegarde automatique de YT-Historian, ou
  désigner un fichier avec `--backup`.
- « YT-Historian a changé son format » : la version du fichier n'est pas lue par ce code ; mettre à jour la
  copie des schémas (`docs/04-SOURCES.md` §5).
- « Sauvegarde invalide, aucun dataset écrit » : le fichier ne passe pas la validation ; l'ancien dataset reste
  en place.
- « Le dataset ne vient pas de … » (`verify`) : relancer `npm run ingest`, ou désigner la bonne sauvegarde avec
  `--backup`.

## Développement

```
npm run dev            serveur de développement de l'interface (localhost)
npm run build          build de l'interface dans dist/ (sans aucune donnée)
npm test               npm run typecheck      npm run lint
```

Documentation : [CLAUDE.md](CLAUDE.md) (consignes), [architecture](docs/01-ARCHITECTURE.md),
[phases](docs/02-PHASES.md), [journal](docs/03-JOURNAL.md), [sources de données](docs/04-SOURCES.md),
[catalogue des figures](docs/05-CATALOGUE.md).

## Données personnelles

Le dépôt est public et ne contient aucune donnée de mon historique : `data/` (jeu de données, cache de l'API),
les sauvegardes, les exports Takeout et `.env` sont ignorés par git, et les tests n'utilisent que des données
inventées.
