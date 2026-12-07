# YouTube History Dashboard (YoHiDa)

Un tableau de bord **local** de mon historique YouTube, sous Windows et dans Chrome : chiffres clés, calendrier
et heures, chaînes et badges de chaînes, vidéos, rétrospective par année, thèmes et langues.

Il lit la sauvegarde quotidienne de mon extension YT-Historian, en prépare un jeu de données sur le disque, et
l'affiche dans une page servie sur `localhost`. Rien ne quitte la machine, hormis les images de YouTube
(miniatures, logos) et, si je le veux, quelques appels en lecture seule à la YouTube Data API.

> **En construction.** Le squelette est en place ; les fonctions arrivent phase par phase
> ([docs/02-PHASES.md](docs/02-PHASES.md)). L'ancien prototype React de ce dépôt est conservé à l'étiquette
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

À venir (P0, P1) : prépare `data/dataset.json` depuis la dernière sauvegarde si elle a changé, puis ouvre le
tableau de bord dans Chrome.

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
