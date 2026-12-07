# Consigne — Session P3 : heures et séances

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3 (heure connue, couverture), §4 (D-13, D-16, D-28), §6.2 ;
- `docs/02-PHASES.md` : la note commune et §P3 ;
- `docs/04-SOURCES.md` §2 (heure, jour UTC) ;
- `docs/05-CATALOGUE.md` §4 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P2 et leurs points ouverts.

Travaille **dans ce dossier**, sur la branche `feat/p3-heures`.

## But

La seconde moitié de « Le temps » : à quelle heure et quel jour je regarde, et comment j'enchaîne les vidéos, en
disant toujours sur quelle part des visionnages la figure repose.

## Contenu

1. **D'abord, à me proposer avant de coder**, avec une mesure sur mes données (dans `private/`) :
   - la « plage d'activité » d'une journée (catalogue : « du premier au dernier visionnage de la journée ? ») ;
   - la définition d'une séance : on ne connaît que l'heure de la **première** ouverture d'un visionnage
     (et le nombre d'ouvertures), pas sa durée réelle ni sa fin ;
   - le traitement des visionnages de minuit à 2 h (rattachés à la journée précédente ou non).
2. **Figures** (catalogue §4) :
   - répartition sur la journée (par heure) et sur la semaine (par jour) ;
   - carte heure × jour de la semaine ;
   - temps regardé moyen par jour en % de 24 h et en % de la plage d'activité ;
   - séances : plus longues séances, durée moyenne, heure de début typique.
3. **Couverture** (D-13) :
   - toute figure qui dépend de l'heure n'utilise que les visionnages à l'heure connue ;
   - elle affiche sa couverture (« heure connue pour x % des visionnages de la période ») ;
   - un avertissement quand la couverture est faible : le seuil est à me proposer.
   - La répartition par jour de la semaine n'a pas besoin de l'heure : elle utilise tous les visionnages.
4. Clic pour détailler (une heure, une case, une séance) ; calculs purs et testés dans la couche de requêtes.

## Vérification

- **Tests** :
  - heure et jour de semaine aux changements d'heure ;
  - couverture ;
  - séances (écarts de 29 et 31 min, passage de minuit, visionnages sans heure ignorés) ;
  - plage d'activité.
- **En réel** :
  - figures cohérentes avec mes habitudes ;
  - couverture affichée ;
  - 200 ms tenues.

## Hors périmètre

Chemins de découverte (P5, qui réutilisera les séances), import Takeout (P8).

## Fin de session

Branche `feat/p3-heures`, décisions numérotées à la suite du journal. Avant de fusionner dans `main` : tests,
typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §3 (séance, plage d'activité) et §4 ;
- 02 : P3 cochée ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
