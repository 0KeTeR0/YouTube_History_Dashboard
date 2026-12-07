# Consigne — Session P6 : rétrospective annuelle

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §1, §2, §3, §4 ;
- `docs/02-PHASES.md` : la note commune et §P6 ;
- `docs/05-CATALOGUE.md` §8, et les sections qu'elle rassemble (§3, §5, §6) ;
- dans `docs/03-JOURNAL.md` : les entrées de P2 à P5 et leurs points ouverts.

Travaille **dans ce dossier**, sur la branche `feat/p6-retrospective`.

## But

« Mon année YouTube » : une page par année qui se lit comme un récit, à partir de ce qui existe déjà.

## Contenu

1. Une page par année de mon historique (catalogue §8) :
   - chiffres clés ;
   - top chaînes ;
   - jour record ;
   - découvertes et coups de foudre de l'année ;
   - comparaison à l'année précédente (hausse, baisse).
2. Les chiffres viennent des calculs existants (couche de requêtes, badges) ; un calcul nouveau seulement pour
   la comparaison.
3. La rétrospective ignore-t-elle la période globale (elle est déjà une année) ? Et les autres filtres ?
   Propose-le-moi.
4. Mise en page à me proposer : une page longue, des cartes, une navigation d'une année à l'autre.
5. Clic pour détailler sur chaque élément.

## Vérification

- **Tests** :
  - chiffres de la rétrospective égaux à ceux des autres pages pour la même année ;
  - première année (pas d'année précédente) ;
  - année incomplète (l'année en cours) signalée comme telle.
- **En réel** : chaque année de mon historique.

## Hors périmètre

Data API (P7) : la rétrospective pourra montrer les catégories plus tard, sur décision.

## Fin de session

Branche `feat/p6-retrospective`, décisions numérotées à la suite du journal. Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §4 ;
- 02 : P6 cochée ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
