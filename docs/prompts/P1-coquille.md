# Consigne — Session P1 : coquille de l'interface

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` en entier (en particulier §2, §3, D-15, D-19 à D-25, §5.1, §6.2, §6.3) ;
- `docs/02-PHASES.md` : la note commune et §P1 ;
- `docs/05-CATALOGUE.md` §1 et §2 ;
- dans `docs/03-JOURNAL.md` : l'entrée de P0 et ses points ouverts.

Travaille **dans ce dossier**, sur la branche `feat/p1-coquille`.

## But

Une interface qui s'ouvre par `npm start`, montre mes données, et offre ce que toutes les pages partagent :
réglages et filtres globaux, navigation, clic pour détailler, listes, fiches. Les figures des sections viennent
ensuite (P2 à P7).

## Contenu

1. **Mise en page à me proposer d'abord** : la barre latérale, la navigation entre les pages de 01 §1, le
   panneau « détailler », les fiches, le style (CSS natif, thème clair et sombre). Une maquette simple (HTML
   statique ou capture du squelette) me suffit ; attends mon accord avant de tout construire.
2. **`npm start`** (`tools/start.ts`, D-15, 01 §2.1 étape 7).
   - Préparation si une source a changé (fonction de P0).
   - Build si les sources de l'interface ont changé.
   - Service de `dist/` et du dataset sur `localhost` (D-20 : intergiciel Vite qui sert `data/dataset.json`,
     jamais copié dans `dist/`).
   - Ouverture de la page dans Chrome.
   - `npm run dev` sert aussi le dataset.
3. **Chargement** : validation zod du dataset (schéma de P0), écran clair si le dataset manque, est invalide ou
   d'une version inconnue (« lance `npm run ingest` »).
4. **État** (D-22) : signaux ; réglages et filtres dans le `localStorage` (01 §6.3, lecture tolérante section
   par section, écriture stricte) ; page courante dans le fragment de l'URL, routage maison.
5. **Barre latérale** (catalogue §1) : tous les réglages et filtres globaux, une pastille par filtre actif (clic
   sur la pastille = retirer le filtre), thème.
6. **Clic pour détailler** (§2) : tranche (01 §2.3) → panneau listant les vidéos et les chaînes correspondantes.
   Composant ECharts commun (D-23) : import par modules, thème, redimensionnement, clic → tranche.
7. **Listes** des vidéos et des chaînes : tri par chaque colonne, filtre « exactement / au moins / au plus n
   vidéos vues », virtualisées (sans dépendance), recherche par nom, liens vers YouTube.
8. **Fiches** (partie sauvegarde ; « part du catalogue » et « vues globales » arrivent en P7) :
   - chaîne : logo, mes visionnages dans le temps (petite figure), temps regardé, complétion moyenne, première et
     dernière vidéo ;
   - vidéo : miniature, chaîne, mes visionnages, progression, date de publication.
9. **Accueil provisoire** : les chiffres clés de P0, et le bandeau des doublons s'il y en a (D-30).
10. **Tests de composants** : ajoute happy-dom et `@testing-library/preact` en dépendances de développement
    (D-24, versions de YT-Historian).

## Vérification

- **Tests** :
  - réglages (lecture tolérante, valeurs refusées) ;
  - routage ;
  - pastilles ;
  - tranches et panneau « détailler » ;
  - tri et filtres des listes ;
  - fiches ;
  - écran d'erreur du chargement ;
  - le dataset n'est pas dans `dist/` après `npm run build` (test).
- **En réel**, dans Chrome (navigateur intégré ou Claude in Chrome), sur `localhost` :
  - `npm start` depuis rien ;
  - chaque réglage et filtre change les chiffres, sa pastille apparaît, et il survit à un rechargement ;
  - un changement de filtre en moins de 200 ms (mesure notée au journal, sans chiffres de mes données) ;
  - listes fluides sur toutes mes vidéos ;
  - thème clair et sombre.

## Hors périmètre

Les figures des sections du catalogue (P2 à P7), les badges (P5), la Data API (P7).

## Fin de session

Branche `feat/p1-coquille`, décisions numérotées à la suite du journal (01 §4). Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2.2, §4, §6.3 (réglages fixés) ;
- 02 : P1 cochée ;
- 03 : entrée complète ;
- README (installation, `npm start`, dépannage) et CLAUDE.md (commandes).

Termine par un court bilan pour moi : fait, pas fait, à décider.
