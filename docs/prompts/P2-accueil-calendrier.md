# Consigne — Session P2 : accueil et calendrier

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §1, §2, §3, §4 en entier (en particulier D-39, D-41, D-44, D-46, D-48), §6.2,
  §6.3 ;
- `docs/02-PHASES.md` : la note commune et §P2 ;
- `docs/05-CATALOGUE.md` §3 et §4 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 et P1 et leurs points ouverts.

Ce que P0 et P1 ont livré et que tu réutilises sans le réécrire :

- `src/core/query/` : sélection, tranches (`SliceSchema`, `applySlices`), chiffres clés, `lists.ts` ;
- `src/ui/state/` : l'état (`createAppState`, D-46 : temps regardé et sélection en deux `computed`, `today`) et
  la route (`route.ts` : tranches en `sorte:valeur` dans le fragment de l'URL) ;
- `src/ui/charts/` : le composant `Chart` (thème, redimensionnement, clic → tranches par `slicesAt`, `stack`
  dans le panneau), les thèmes, `barOption` comme modèle ; ECharts y est importé par modules (D-23) : ajoute
  ceux qu'il te faut (calendrier, ligne, zoom, échelle de couleurs…) au même endroit ;
- `src/ui/pages/Overview.tsx` : l'accueil provisoire, que tes figures remplacent (garde le bandeau des
  doublons) ; la page « Le temps » est encore vide (`src/ui/pages/`) ;
- le panneau « détailler » et les fiches (`src/ui/panel/`).

Travaille **dans ce dossier**, sur la branche `feat/p2-accueil-calendrier`.

## But

L'accueil complet et la première moitié de la page « Le temps » : ce que je regarde, en gros et au fil des jours.

## Contenu

1. **Accueil** (catalogue §3).
   - Nuage des logos des 50 ou 100 chaînes les plus regardées : taille selon le temps regardé ou le nombre de
     vidéos, année ciblée ou tout, bascule en histogramme.
   - Chiffres clés ; moyennes par jour, par mois et par an (temps regardé et vidéos) ; jour le plus actif
     (vidéos et temps regardé) ; nombre de vidéos disparues.
   - Pour les moyennes : dis sur quoi tu divises (jours de la période, ou jours avec au moins un visionnage) et
     écris-le à côté du chiffre.
   - Les logos viennent de `avatarUrl` : la politique de sécurité du contenu (D-48) n'autorise que
     `i.ytimg.com` et `yt3.ggpht.com`. Si un logo est servi par un autre hôte de YouTube, ajoute-le par une
     décision ; jamais une origine hors de YouTube.
2. **Le temps, partie calendrier** (catalogue §4).
   - Calendrier d'activité façon GitHub, une année à la fois, survol (vidéos et temps regardé).
   - Chaîne la plus regardée de l'année sélectionnée, animée, intégrée au calendrier.
   - Timeline zoomable (jour, semaine, mois) du temps regardé et du nombre de vidéos, axe lisible.
   - Séries : plus longue suite de jours avec au moins un visionnage, plus longue pause.
   - Course des chaînes : classement cumulé mois après mois, animé.
3. **Clic pour détailler** sur tout élément (jour, semaine, mois, logo, barre), par les tranches existantes. Une
   suite ou une pause désigne une plage de jours : si tu ajoutes une sorte de tranche, ajoute-la à
   `SliceSchema`, à la route et à leurs tests.
4. Les calculs sont des fonctions pures de la couche de requêtes (`src/core/query/`), testées ; pas d'analyse de
   date dans les boucles (D-19 : `dayNum`, `year`, `month`, `weekday` sont précalculés).
5. Le calendrier ignore la période globale pour montrer une année entière ? Propose-moi le comportement de
   chaque figure face au filtre de période, et écris-le dans 02.

## Vérification

- **Tests** :
  - calculs de chaque figure, sur fixtures synthétiques ;
  - totaux du calendrier et de la timeline égaux aux chiffres clés de P0 pour la même sélection ;
  - séries aux bords de la période ;
  - semaines ISO ;
  - nouvelles tranches, s'il y en a (schéma, route, `applySlices`).
- **En réel**, dans Chrome :
  - chaque figure suit les réglages et filtres ;
  - clic → liste ;
  - animations fluides sur mes données ;
  - 200 ms par changement de filtre tenues, dessin des figures compris.
- Pour les mesures et les animations, la page doit être **à l'écran** : dans un panneau caché du navigateur
  intégré, `requestAnimationFrame` ne vient pas et la mesure est fausse (journal de P1). La page écrit la durée
  jusqu'au dessin dans la console (« [YoHiDa] … »).

## Hors périmètre

Heures et séances (P3), chaînes et vidéos (P4), badges (P5), Data API (P7).

## Fin de session

Branche `feat/p2-accueil-calendrier`, décisions numérotées à partir de **D-50** (01 §4). Avant de fusionner
dans `main` : tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2 et §4 ;
- 02 : P2 cochée, avec le comportement des figures face à la période ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
