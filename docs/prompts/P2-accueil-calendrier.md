# Consigne — Session P2 : accueil et calendrier

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §1, §2, §3, §4 en entier, §6.2, §6.3 ;
- `docs/02-PHASES.md` : la note commune et §P2 ;
- `docs/05-CATALOGUE.md` §3 et §4 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 et P1 et leurs points ouverts.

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
2. **Le temps, partie calendrier** (catalogue §4).
   - Calendrier d'activité façon GitHub, une année à la fois, survol (vidéos et temps regardé).
   - Chaîne la plus regardée de l'année sélectionnée, animée, intégrée au calendrier.
   - Timeline zoomable (jour, semaine, mois) du temps regardé et du nombre de vidéos, axe lisible.
   - Séries : plus longue suite de jours avec au moins un visionnage, plus longue pause.
   - Course des chaînes : classement cumulé mois après mois, animé.
3. **Clic pour détailler** sur tout élément (jour, semaine, mois, logo, barre), par les tranches de P1.
4. Les calculs sont des fonctions pures de la couche de requêtes (`src/core/query/`), testées.
5. Le calendrier ignore la période globale pour montrer une année entière ? Propose-moi le comportement de
   chaque figure face au filtre de période et écris-le dans 02.

## Vérification

- **Tests** :
  - calculs de chaque figure, sur fixtures synthétiques ;
  - totaux du calendrier et de la timeline égaux aux chiffres clés de P0 pour la même sélection ;
  - séries aux bords de la période ;
  - semaines ISO.
- **En réel**, dans Chrome :
  - chaque figure suit les réglages et filtres ;
  - clic → liste ;
  - animations fluides sur mes données ;
  - 200 ms par changement de filtre tenues.

## Hors périmètre

Heures et séances (P3), chaînes et vidéos (P4), badges (P5), Data API (P7).

## Fin de session

Branche `feat/p2-accueil-calendrier`, décisions numérotées à la suite du journal. Avant de fusionner dans
`main` : tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2 et §4 ;
- 02 : P2 cochée, avec le comportement des figures face à la période ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
