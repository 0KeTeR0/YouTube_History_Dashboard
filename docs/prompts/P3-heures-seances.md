# Consigne — Session P3 : heures et séances

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2, §3 (heure connue, couverture, historique, jours de la période), §4 (D-13, D-16,
  D-19, D-28, D-35, D-50 à D-55), §6.2 ;
- `docs/02-PHASES.md` : la note commune, §P2 (comportement face à la période) et §P3 ;
- `docs/04-SOURCES.md` §2 (heure, jour UTC) ;
- `docs/05-CATALOGUE.md` §4 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P2 et leurs points ouverts.

Ce que P0 à P2 ont livré et que tu réutilises sans le réécrire :

- dataset (01 §6.2) : `hour`, `minute`, `weekday` (0 = lundi) et `at` sont précalculés en Europe/Paris ; `at`,
  `hour` et `minute` sont connus ensemble, exactement quand `opens` > 0 ;
- `src/core/query/days.ts` : jours de la période, historique, série quotidienne, moyennes (base de D-50) ;
- tranches (`SliceSchema`, `applySlices`, la route et les libellés), dont `days` (D-51) ;
- `src/ui/pages/Time.tsx` : la page « Le temps », dont P2 a fait la première moitié ; elle calcule déjà les jours
  de la période et la série quotidienne une fois pour la page ;
- `src/ui/charts/` : le composant `Chart` et ses règles (D-54 : fusion des options, `useLayoutEffect`), le module
  de carte de chaleur, l'échelle de couleurs du calendrier (D-53) ;
- `private/p2-measure.ts` : le script de mesure de P2 (Chrome sans interface, hors de git).

Travaille **dans ce dossier**, sur la branche `feat/p3-heures`.

## But

La seconde moitié de « Le temps » : à quelle heure et quel jour je regarde, et comment j'enchaîne les vidéos, en
disant toujours sur quelle part des visionnages la figure repose.

## Contenu

1. **D'abord, à me proposer avant de coder**, avec une mesure sur mes données (chiffres dans `private/`, pas dans
   le dépôt) :
   - la « plage d'activité » d'une journée (catalogue : « du premier au dernier visionnage de la journée ? ») ;
   - la définition d'une séance. Le dataset ne garde, par visionnage, que l'instant de la **première** ouverture
     (`at`) et le nombre d'ouvertures (`opens`), pas leur durée réelle ni leur fin. S'il te faut les instants des
     autres ouvertures, c'est un changement du contrat du dataset (01 §6.2, nouvelle version) : propose-le avec
     ce qu'il apporte ;
   - le traitement des visionnages de minuit à 2 h (rattachés à la journée précédente ou non). Un tel
     rattachement ne vaut que pour les figures de P3 qui le demandent : il ne change ni le `day` du dataset ni
     les autres pages ;
   - le seuil de l'avertissement de couverture faible (point 3).
2. **Figures** (catalogue §4), sous celles de P2 :
   - répartition sur la journée (par heure) et sur la semaine (par jour) ;
   - carte heure × jour de la semaine (reprends l'échelle de couleurs du calendrier, D-53, ou dis pourquoi pas) ;
   - temps regardé moyen par jour en % de 24 h et en % de la plage d'activité, sur la base des moyennes de D-50 ;
   - séances : plus longues séances, durée moyenne, heure de début typique.
3. **Couverture** (D-13) :
   - toute figure qui dépend de l'heure n'utilise que les visionnages à l'heure connue ;
   - elle affiche sa couverture (« heure connue pour x % des visionnages de la période ») ;
   - un avertissement quand la couverture est faible, au seuil validé.
   - La répartition par jour de la semaine n'a pas besoin de l'heure : elle utilise tous les visionnages.
4. **Face à la période** : aucune figure ne l'ignore (D-50). Ajoute tes figures au tableau de 02 §P2, ou un
   tableau semblable en §P3.
5. **Clic pour détailler** (une heure, un jour de la semaine, une case, une séance). Une séance peut s'ouvrir par
   ses visionnages ; une heure ou une case demandent une nouvelle sorte de tranche : ajoute-la à `SliceSchema`,
   à `applySlices`, à la route et aux libellés, avec leurs tests.
6. Calculs purs et testés dans la couche de requêtes ; pas d'analyse de date dans les boucles (D-19).

## Vérification

- **Tests** :
  - heure et jour de semaine aux changements d'heure ;
  - couverture ;
  - séances (écarts de 29 et 31 min, passage de minuit, visionnages sans heure ignorés) ;
  - plage d'activité ;
  - nouvelles tranches (schéma, `applySlices`, route).
- **En réel** :
  - figures cohérentes avec mes habitudes ;
  - couverture affichée ;
  - 200 ms tenues, dessin compris. Mesure dans un Chrome à l'écran ou sans interface (script de P2) : le panneau
    caché du navigateur intégré bride les minuteries et fausse la mesure (journaux de P1 et P2).

## Hors périmètre

Chemins de découverte (P5, qui réutilisera les séances), import Takeout (P8).

## Fin de session

Branche `feat/p3-heures`, décisions numérotées à partir de **D-56** (01 §4). Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §3 (séance, plage d'activité) et §4 ;
- 02 : P3 cochée, avec le comportement des figures face à la période ;
- 03 : entrée complète.

Termine par un court bilan pour moi : fait, pas fait, à décider.
