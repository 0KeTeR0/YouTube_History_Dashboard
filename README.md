# YouTube History Dashboard (YoHiDa)

Un tableau de bord **local** de mon historique YouTube, sous Windows et dans Chrome : chiffres clés, calendrier
et heures, chaînes et badges de chaînes, vidéos, rétrospective par année, thèmes et langues.

Il lit la sauvegarde quotidienne de mon extension YT-Historian, en prépare un jeu de données sur le disque, et
l'affiche dans une page servie sur `localhost`. Rien ne quitte la machine, hormis les images de YouTube
(miniatures, logos) et, si je le veux, quelques appels en lecture seule à la YouTube Data API.

> Toutes les pages sont en place, la YouTube Data API comprise, et l'heure des visionnages faits hors de Chrome
> vient de « Mon activité », lue par YT-Historian (P0 à P8, [docs/02-PHASES.md](docs/02-PHASES.md)). L'ancien
> prototype React de ce dépôt est conservé à l'étiquette `v0-prototype`.

## Prérequis

- Windows et Chrome.
- Node.js 26 ou plus (`.nvmrc`).
- Les sauvegardes de YT-Historian dans `Téléchargements\YT-Historian\` (sauvegarde automatique de l'extension).
- Facultatif : une clé de la YouTube Data API dans un fichier `.env` (voir « La YouTube Data API »).

## Installation

```
npm install
```

## Utilisation

```
npm start
```

Ouvre le tableau de bord dans Chrome, en enchaînant :

1. la préparation de `data/dataset.json` depuis la dernière sauvegarde, si la sauvegarde ou le code ont changé
   (environ 2 s ; la console le dit), avec son rapport ;
2. le build de l'interface dans `dist/`, si ses sources ont changé ;
3. le service de la page et du dataset sur `http://localhost:4173/` (le port suivant s'il est pris), sur cette
   machine seulement ;
4. l'ouverture de la page dans Chrome (le navigateur par défaut si Chrome est introuvable).

`Ctrl+C` arrête le serveur. Au second lancement, sans nouvelle sauvegarde, il n'y a ni préparation ni build.
Options : `npm start -- --backup <fichier>`, `-- --force` (tout refaire), `-- --no-api` (aucun appel à la Data
API), `-- --no-open` (ne pas ouvrir Chrome), `-- --port <n>`.

Dans le tableau de bord :

- la **barre latérale** porte tous les réglages et filtres (période, temps regardé minimal, durée des vidéos,
  vidéos disparues, méthode du temps regardé, visionnage sans barre, plafond), des **réglages avancés** repliés
  (seuils de la rétention et des badges des chaînes) et le thème ; chaque filtre ou réglage actif y a sa pastille (un clic la
  retire). Ils s'appliquent à toutes les pages et sont gardés d'une visite à l'autre ;
- **clic** sur une barre d'une figure ou une ligne d'un tableau : la liste des vidéos et des chaînes
  correspondantes s'ouvre à droite ; un clic sur une vidéo ou une chaîne ouvre sa fiche ;
- la **Vue d'ensemble** donne chiffres clés, moyennes (la base du calcul est écrite dessous), jours les plus
  actifs, vidéos disparues et le nuage des logos des chaînes les plus regardées (ou leur histogramme) ;
  **Le temps** montre le calendrier d'activité d'une année, la timeline (zoom par la glissière du bas), les
  séries et la course des chaînes (Lecture, Pause, glissière du mois), puis les heures et les jours de la
  semaine, la carte heure × jour, la part de la journée regardée et les séances (journées de 5 h à 5 h). Toutes
  ces figures suivent les filtres, période comprise ; celles qui dépendent de l'heure disent pour quelle part des
  visionnages l'heure est connue, et préviennent en dessous de 90 %. L'heure des visionnages faits hors de
  Chrome (téléphone, télévision) vient de « Mon activité » de Google, que YT-Historian lit après chaque synchro
  (toute entière après une « Synchro complète ») ;
- **Les chaînes** montre combien de chaînes ont au moins n vidéos, celles suivies depuis le plus longtemps, la
  plus regardée de chaque année, les découvertes, la rétention (chaînes finies ou abandonnées, seuils réglables)
  et la concentration, puis, par la Data API, les petites et grandes chaînes (abonnés) et les chaînes les plus
  explorées (part de leur catalogue vue) ; **Les vidéos**, les plus revues, les extrêmes (la plus longue sous le
  plafond), la durée et l'âge des vidéos regardées et la complétion des visionnages, puis les plus et les moins
  vues sur YouTube, les vues des vidéos regardées et les pépites. À égalité, chaque figure dit ce qui départage.
  Les deux pages finissent par la liste complète, triable par chaque colonne, avec recherche et filtre
  « exactement / au moins / au plus n » (et, pour les chaînes, « ayant tel badge ») ; la recherche du haut
  cherche une vidéo ou une chaîne par son nom ;
- **Ma relation** montre les badges des chaînes (❤️ de cœur, ⚡ coup de foudre, 🏛️ fidèle, 💔 délaissée… :
  onze en tout, jugés sur tout l'historique quels que soient les filtres, seuils réglables ; une infobulle dit
  pourquoi), le mur des coups de foudre, fidélité ou passade, les ères, les anciennes et nouvelles amours, la
  durée de vie des relations et comment je découvre les chaînes. Les badges apparaissent aussi partout où une
  chaîne apparaît, et la fiche d'une chaîne commence par son histoire ;
- **Mon année** raconte une année civile en six chapitres : chiffres clés, chaînes de l'année (et leur rang
  l'année d'avant), jour record et mois par mois, découvertes et coups de foudre, comparaison à l'année d'avant
  sur les mêmes jours (l'année en cours jusqu'au jour de la sauvegarde), thèmes et langues de l'année. L'année montrée est la **période** de la
  barre latérale : choisir une année (flèches, années du haut, cartes du sommaire) règle la période de toutes les
  pages, « Toutes » la remet à « Tout » et montre le sommaire des années ;
- **Thèmes et langues** répartit le temps regardé par catégorie YouTube, par sujet (grands thèmes et sujets
  précis) et par langue, au total et année par année. Comme toutes les figures de la Data API, elle dit que ses
  chiffres sont ceux d'aujourd'hui, pas ceux de l'époque, et pour quelle part des visionnages l'API répond ;
- l'adresse de la page (fragment après `#`) garde la page et le panneau ouverts : Précédent et F5 les
  retrouvent.

Préparer les données seulement :

```
npm run ingest
```

Lit la plus récente des sauvegardes de `Téléchargements\YT-Historian\` (d'après la date écrite dedans, pas son
nom), la valide, en tire `data/dataset.json` et affiche un rapport de contrôle (doublons, vidéos disparues,
visionnages sans heure…). Avec une clé de la Data API, elle demande d'abord les vidéos et chaînes nouvelles (voir
ci-dessous). Si ni la sauvegarde, ni le cache de l'API, ni le code n'ont changé, rien n'est réécrit.

- `npm run ingest -- --backup <fichier>` : lire une autre sauvegarde.
- `npm run ingest -- --force` : tout refaire.
- `npm run ingest -- --no-api` : aucun appel à la Data API (le cache est lu ; le rapport dit ce qui reste à
  demander et pour combien d'unités).

## La YouTube Data API (facultatif)

Elle ajoute ce que la sauvegarde n'a pas : vues et j'aime des vidéos, abonnés et catalogue des chaînes,
catégories, sujets et langues. Sans clé, tout le reste marche ; les pages le disent.

1. Dans la [console Google Cloud](https://console.cloud.google.com/), choisir ou créer un projet, activer la
   **YouTube Data API v3**, puis créer une **clé API** (Identifiants → Créer des identifiants → Clé API).
2. **Restreindre la clé** : restrictions d'API → « YouTube Data API v3 » seulement. Aucune restriction
   d'application (la clé sert depuis Node, pas depuis une page ni une adresse fixe).
3. Copier `.env.example` en `.env` (ignoré par git) et mettre la clé après `YOUTUBE_API_KEY=`. Ne jamais la
   coller ailleurs : ni dans le code, ni dans un message.
4. Lancer `npm run ingest` (ou `npm start`) : la préparation demande une fois chaque vidéo et chaîne, et garde
   les réponses dans `data/api-cache/`. Le premier enrichissement d'un gros historique coûte quelques centaines
   d'unités ; ensuite, seules les vidéos et chaînes nouvelles sont demandées, quelques unités par jour.

Un appel coûte 1 unité pour 50 vidéos ou chaînes au plus ; un projet Google Cloud a 10 000 unités par jour,
remises à zéro à minuit, heure du Pacifique (9 h à Paris). YoHiDa s'arrête au **budget** de 2 000 unités par jour
de quota, réglable par `YOUTUBE_API_BUDGET=` dans `.env` (de 1 à 5 000), et note les unités dépensées dans
`data/api-cache/quota.json`. Les appels sont en lecture seule (pas de connexion à un compte). Une vidéo
supprimée ou disparue n'est jamais redemandée. Les chiffres ne sont pas rafraîchis : ce sont ceux du jour où
chaque vidéo a été demandée, et les figures le disent.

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
  copie des schémas (`docs/04-SOURCES.md` §5). Les formats 1 à 3 sont lus (le 3 apporte l'heure par « Mon
  activité »).
- « Sauvegarde invalide, aucun dataset écrit » : le fichier ne passe pas la validation ; l'ancien dataset reste
  en place.
- « Le dataset ne vient pas de … » (`verify`) : relancer `npm run ingest`, ou désigner la bonne sauvegarde avec
  `--backup`.
- `npm start` dit « Préparation impossible … On ouvre le dataset déjà préparé » : la sauvegarde manque ou est
  invalide (voir ci-dessus) ; le tableau de bord montre les données de la préparation précédente.
- La page affiche « Pas encore de données », « Dataset illisible », « Dataset d'une autre version » ou « Dataset
  invalide » : lancer la commande qu'elle indique (`npm run ingest`, ou `npm run ingest -- --force`), puis
  recharger la page (F5).
- « Serveur local injoignable » : la fenêtre de `npm start` a été fermée ; le relancer.
- « Clé d'API invalide » ou « n'a pas la forme d'une clé » : vérifier `YOUTUBE_API_KEY` dans `.env`, et que la
  YouTube Data API v3 est activée dans le projet de la clé. Rien n'est perdu : ce qui est déjà en cache reste.
- « Budget du jour atteint » ou « quota épuisé » : la suite viendra au prochain lancement après minuit, heure du
  Pacifique ; en attendant, les figures disent quelle part des visionnages l'API couvre.
- Des chiffres inattendus : regarder les pastilles de la barre latérale (un filtre ou un réglage oublié) ; « Tout
  retirer » revient aux réglages par défaut.
- La durée de chaque changement de réglage s'affiche dans la console de Chrome (F12), en messages de débogage
  « [YoHiDa] ».

## Développement

```
npm run dev            serveur de développement de l'interface (localhost, sert aussi le dataset)
npm run build          build de l'interface dans dist/ (sans aucune donnée)
npm run preview        sert dist/ et le dataset sur localhost
npm test               npm run typecheck      npm run lint
```

Documentation : [CLAUDE.md](CLAUDE.md) (consignes), [architecture](docs/01-ARCHITECTURE.md),
[phases](docs/02-PHASES.md), [journal](docs/03-JOURNAL.md), [sources de données](docs/04-SOURCES.md),
[catalogue des figures](docs/05-CATALOGUE.md).

## Données personnelles

Le dépôt est public et ne contient aucune donnée de mon historique : `data/` (jeu de données, cache de l'API),
les sauvegardes, les exports Takeout et `.env` sont ignorés par git, et les tests n'utilisent que des données
inventées.
