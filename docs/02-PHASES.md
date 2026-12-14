# 02 — Phases de YT-HD

> Une session Claude Code par phase, dans l'ordre, une à la fois (D-31). Consigne de chaque session :
> `docs/prompts/`. Chaque phase se termine par la documentation exigée par CLAUDE.md et une fusion dans `main`
> (tests, typecheck, lint et build verts) ; le push attend mon accord. Les figures viennent de
> `05-CATALOGUE.md` (§ entre parenthèses). Tout critère chiffré se vérifie sur ma dernière sauvegarde, mais les
> chiffres eux-mêmes ne vont que dans `private/` (D-25).

| Phase | Contenu | Statut |
|---|---|---|
| P0 | Données : sauvegarde → `data/dataset.json`, couche de requêtes, chiffres clés vérifiés par un recalcul indépendant | Fait (07/12/2026) |
| P1 | Coquille de l'interface : `npm start`, barre latérale (réglages et filtres), navigation, clic pour détailler, listes, fiches | Fait (08/12/2026) |
| P2 | Accueil (§3) et le temps, partie calendrier (§4) | Fait (08/12/2026) |
| P3 | Heures et séances (§4), avec la couverture de l'heure | Fait (08/12/2026) |
| P4 | Les chaînes (§5) et les vidéos (§7), partie sauvegarde | Fait (08/12/2026) |
| P5 | Ma relation avec les chaînes (§6) : badges, histoires, vues d'ensemble | Fait (08/12/2026) |
| P6 | Rétrospective annuelle (§8) | Fait (09/12/2026) |
| P7 | Data API : client, cache, quota ; thèmes et langues (§9) et éléments API de §2, §5, §7 | Fait (10/12/2026) |
| P8 | L'heure des visionnages faits hors de Chrome, par « Mon activité » lue par YT-Historian (D-85) | Fait (14/12/2026) |

Pour toutes les phases à partir de P1 : chaque figure suit les réglages et filtres globaux (ou dit pourquoi
elle ne le fait pas), ouvre la liste « détailler » au clic sur ses éléments (§2), suit le thème clair et sombre,
et tient la cible de 200 ms par changement de filtre (01 §2.3).

## P0 — Données et couche de requêtes

- Copie des schémas de YT-Historian (04-SOURCES §5) et lecture de la dernière sauvegarde (01 §2.1, §6.1).
- Normalisation selon le vocabulaire (01 §3) : visionnages vidéo × jour local, heure de la première ouverture,
  ouvertures, barre du visionnage qu'elle suit (D-17), vidéos disparues ; champs de date précalculés (D-19).
- Contrat du dataset fixé (01 §6.2), `npm run ingest` (ne réécrit rien si les sources n'ont pas changé ;
  `--force`, `--backup <fichier>`), rapport de contrôle (doublons D-30, vidéos disparues, sans heure,
  au-delà du plafond).
- Couche de requêtes pure (01 §2.3, D-21) : temps regardé selon les réglages (D-04, D-09, D-18), filtres
  globaux (§1), tranches, chiffres clés (§3 : vidéos vues, visionnages, temps regardé, chaînes distinctes,
  période), au total et par année.
- Recalcul indépendant des chiffres clés depuis la sauvegarde brute, sans le code de la couche de requêtes
  (méthode de `backup-report.ts` de YT-Historian).

Terminé quand : ☑ `npm run ingest` produit un dataset valide depuis ma dernière sauvegarde (durée mesurée) et
ne réécrit rien au second lancement ☑ chiffres clés au total et par année, pour les deux méthodes et les deux
réglages « sans barre » : **écart nul** entre la couche de requêtes et le recalcul indépendant (`npm run verify`)
☑ doublons comptés et signalés ☑ aucun jeton ni réglage de YT-Historian dans le dataset (test) ☑ tests sur
fixtures synthétiques (changement d'heure, minuit UTC, plusieurs ouvertures, barre et visionnages multiples,
vidéos disparues, plafond) ☑ tests, typecheck, lint, build verts ☑ documentation.

Fait : décisions D-33 à D-40 ; mesures sur ma sauvegarde dans `private/` ; journal du 07/12/2026.

## P1 — Coquille de l'interface

- `npm start` complet (D-15, 01 §2.1 étape 7) : préparation de P0 si besoin, build si besoin, service, Chrome ;
  dataset servi par Vite depuis `data/` (D-20) ; écran clair si le dataset manque, est invalide ou d'une version
  inconnue ; sauvegarde lue et sa date visibles.
- À me proposer avant de construire : la maquette, et la complétion des fiches (barre de chaque visionnage ou
  dernière barre de chaque vidéo, `lastBar`), reprise par P4.
- État (D-22) : signaux, réglages et filtres persistés (01 §6.3), routage par le fragment de l'URL.
- Barre latérale : réglages et filtres globaux (§1), pastille par filtre actif, thème clair et sombre.
- Navigation entre les pages de 01 §1 (pages vides annoncées pour les phases suivantes).
- Clic pour détailler (§2) : tranche → panneau de liste ; composant ECharts commun (D-23).
- Listes triables et filtrables des vidéos et des chaînes (§2), virtualisées ; recherche ; liens vers YouTube.
- Fiches chaîne et vidéo, partie sauvegarde (§2) : sans « part du catalogue » ni « vues globales » (P7).
- Bandeau des doublons s'il y en a (D-30) ; chiffres clés simples sur l'accueil, en attendant P2.

Terminé quand : ☑ maquette et complétion validées par moi et consignées (01 §3, §4) ☑ `npm start` ouvre le
tableau de bord sur ma sauvegarde, sans autre commande, et ne refait ni préparation ni build au second
lancement ☑ chaque réglage
et filtre s'applique partout sans recharger, avec sa pastille, et survit à un rechargement ☑ changement de
filtre en moins de 200 ms (mesuré : recalcul et rendu ; le dessin du canvas, non mesurable panneau caché, est
écrit dans la console à chaque changement) ☑ listes fluides sur toutes mes vidéos ☑ clic → liste ☑ fiches ☑
tests de composants (happy-dom, Testing Library, D-24) ☑ vérifié en réel dans Chrome ☑ verts ☑ documentation.

Fait : décisions D-41 à D-49 ; réglages version 1 (01 §6.3) ; mesures dans `private/` ; journal du 08/12/2026.

## P2 — Accueil et calendrier

- Accueil (§3) : nuage des logos (50 ou 100, taille selon le temps ou le nombre de vidéos, année ou tout, bascule
  en histogramme), chiffres clés, moyennes par jour, mois et an, jour le plus actif, nombre de vidéos disparues.
- Le temps (§4) : calendrier d'activité d'une année avec survol ; chaîne la plus regardée de l'année, animée,
  intégrée au calendrier ; timeline zoomable (jour, semaine, mois) avec un axe lisible ; séries (plus longue
  suite de jours, plus longue pause) ; course des chaînes (classement cumulé mois après mois, animé).

Comportement de chaque figure face au filtre de période (D-50 ; toutes suivent aussi les autres filtres et les
réglages du temps regardé, sauf mention) :

| Figure | Face à la période |
|---|---|
| Chiffres clés | Les visionnages de la période ; « jours actifs » donne sa part des jours de la période |
| Moyennes | Divisées par les jours de la période (la période coupée à l'historique, du premier visionnage au jour de la sauvegarde) ou par les jours actifs ; base écrite sous le tableau ; les autres filtres ne changent pas la base |
| Jours les plus actifs | Le jour de la période qui a le plus de visionnages, et celui qui a le plus de temps regardé (le plus ancien à égalité) |
| Vidéos disparues | **La période seule** : les autres filtres écartent toutes les vidéos disparues par construction ; la tuile le dit |
| Nuage des logos (et histogramme) | Les visionnages de la période ; son choix d'année ne fait que la réduire (seules les années de la période sont proposées) |
| Par année | Les années de la période |
| Calendrier d'activité | Une année entière dessinée ; les jours hors période grisés, à part des jours vides ; années proposées : celles de la période (avec « 12 derniers mois », cette fenêtre d'abord) ; seuils des couleurs tirés des jours actifs de la période ; totaux de la vue sur ses jours dans la période |
| Chaîne de l'année | La fenêtre affichée par le calendrier, dans la période |
| Timeline | Les jours de la période ; une semaine ou un mois coupé par une borne n'en compte que la partie dedans |
| Séries | Dans les jours de la période ; une suite ou une pause coupée par une borne n'en compte que la partie dedans, et le dit ; une pause jusqu'au jour de la sauvegarde est « en cours » |
| Course des chaînes | Cumul depuis le début de la période, un mois après l'autre jusqu'à sa fin |

Terminé quand : ☑ toutes les figures listées, avec clic pour détailler ☑ totaux du calendrier et de la timeline
égaux aux chiffres clés de P0 pour la même sélection (test) ☑ animations fluides sur mes données (mesurées dans
Chrome sans interface, et vues dans le navigateur intégré à l'écran) ☑ vérifié en réel ☑ verts ☑ documentation.

Fait : décisions D-50 à D-55 ; tranche `days` ; mesures dans `private/` ; journal du 08/12/2026.

## P3 — Heures et séances

- Répartition sur la journée (par heure) et sur la semaine (par jour) ; carte heure × jour de la semaine.
- Temps regardé moyen par jour en % de 24 h et en % de la plage d'activité.
- Séances (visionnages à moins de 30 min d'écart) : plus longues séances, durée moyenne, heure de début
  typique.
- Toute figure qui dépend de l'heure n'utilise que les visionnages à l'heure connue et affiche sa couverture
  (D-13).
- À me proposer avant de coder : la définition de la « plage d'activité », celle d'une séance avec des
  visionnages dont on ne connaît que la première ouverture, le rattachement des visionnages de minuit à 2 h, et
  le seuil de l'avertissement de couverture faible.
- Aucune figure n'ignore la période (D-50) : comportement de chaque figure écrit ici, comme en §P2.

Définitions validées (01 §3) : **journée** de 5 h à 5 h pour les figures de l'heure (D-56), **séance** par la
fin estimée de chaque visionnage (D-57), **plage d'activité** de la première ouverture à la fin estimée la plus
tardive (D-58), avertissement de couverture sous **90 %** (D-59).

Comportement de chaque figure face au filtre de période (D-50 ; toutes suivent aussi les autres filtres et les
réglages du temps regardé ; celles qui dépendent de l'heure n'utilisent que les visionnages à l'heure connue) :

| Figure | Face à la période |
|---|---|
| Couverture de l'heure | Part des visionnages de la période qui ont l'heure, sur chaque carte qui en dépend ; avertissement sous 90 % |
| Répartition par heure | Part des visionnages (ou du temps regardé) de la période à chaque heure de l'horloge ; axe de 5 h à 4 h |
| Répartition par jour de la semaine | Tous les visionnages de la période, avec ou sans heure, divisés par le nombre de jours de ce type dans les jours de la période |
| Carte heure × jour de la semaine | Visionnages de la période, divisés par le nombre de jours du type de leur ligne dans les jours de la période ; seuils des couleurs : quartiles des cases non vides de la période |
| Part de 24 h | Les moyennes de l'accueil (D-50) : jours de la période et jours actifs, ÷ 24 h |
| Plage d'activité, part de la plage | Les journées de la période qui ont un visionnage à l'heure connue ; la période coupe sur le jour du calendrier : les visionnages de 0 h à 5 h de son premier jour forment à eux seuls une journée de la veille |
| Séances | Formées dans les visionnages de la période : une séance coupée par une borne n'en compte que la partie dedans (la carte le dit) ; les dix plus longues de la période |

Terminé quand : ☑ figures listées, avec clic pour détailler ☑ couverture affichée et testée ☑ définitions
validées par moi et consignées (01 §3, §4) ☑ vérifié en réel ☑ verts ☑ documentation.

Fait : décisions D-56 à D-60 ; tranches `hour`, `weekday` et `session` ; mesures dans `private/` ; journal du
08/12/2026.

## P4 — Les chaînes et les vidéos

- Chaînes (§5) : liste complète (vidéos vues, temps regardé, complétion, première et dernière vue), nombre de
  chaînes avec au moins / plus de n vidéos, chaîne la plus regardée année par année, découvertes par année et en
  moyenne, suivies depuis le plus longtemps, rétention (complétion moyenne, finies ou abandonnées),
  concentration (part des 10 premières, par année).
- Vidéos (§7) : plus revues, première vue, plus longue, plus courte, plus ancienne ; durée des vidéos regardées
  (répartition et évolution par année) ; âge au visionnage ; complétion (répartition de la barre).
- À me proposer avant de coder : seuils de la rétention et nombre minimal de barres ; découverte face aux
  filtres ; règle commune des égalités, si utile.
- Aucune figure n'ignore la période (D-50) : comportement de chaque figure écrit ici, comme en §P2 et §P3.
- Hors de cette phase : coups de foudre et délaissées (P5), éléments API (P7).

Définitions validées (01 §3) : **découverte** sur tout l'historique, les filtres ne choisissant que les chaînes
montrées (D-61) ; **rétention** : finie à partir de 90 %, abandonnée jusqu'à 35 %, à partir de 10 barres,
réglables dans « Réglages avancés » (D-62) ; **règle commune des égalités** : l'autre mesure, puis la première
vue, dite par chaque figure, avec le nombre d'ex aequo laissés à la coupe (D-63). Classes et tranches `duration`,
`age`, `bar`, `discovered` (D-64) ; plus longue sous le plafond (D-65).

Figures et comportement de chacune face au filtre de période (D-50 ; toutes suivent aussi les autres filtres et
les réglages du temps regardé ; un clic ouvre la liste « détailler », ou la fiche d'une vidéo) :

| Figure | Face à la période | Clic |
|---|---|---|
| Combien de chaînes ? | Chaînes de la sélection, par leurs vidéos distinctes vues dans la période : au moins n, part, plus de n | Une ligne : la liste complète, filtrée « au moins n » |
| Suivies depuis le plus longtemps | Chaînes vues dans la période, de leur découverte (tout l'historique, D-61) à leur dernière vue retenue dans la période ; les dix premières | La chaîne (ses visionnages retenus) |
| Chaîne la plus regardée, année par année | Années de la période, une année coupée par une borne réduite à ses jours dedans ; par temps regardé et par vidéos | La chaîne sur l'année |
| Découvertes | Chaînes de la sélection dont la découverte tombe dans les jours de la période, par année de découverte (années coupées aux bornes) ; moyennes par mois et par an sur les jours de la période | Une année : tranche `discovered` sur ses jours dans la période |
| Rétention | Barres des visionnages retenus de la période ; complétion et nombre de barres de chaque chaîne sur la période ; seuils des réglages | La chaîne (point du nuage ou ligne d'une liste) |
| Concentration | Part du temps regardé des 10 premières chaînes, sur la sélection et pour chaque année de la période | Une année : la tranche de l'année |
| Toutes les chaînes | La liste de P1 sur la sélection | La fiche |
| Les plus revues | Jours différents de la période où chaque vidéo a été vue (au moins deux) ; première vidéo vue de la période | La fiche de la vidéo |
| Extrêmes | Vidéos vues dans la période : plus longues sous le plafond, plus courtes, plus anciennes ; nombre au-delà du plafond | La fiche ; le nombre au-delà du plafond : leur liste |
| Durée, âge, complétion des visionnages | Visionnages de la période par classe ; carte années × classes sur les années de la période (durée et âge) ; médianes de la période | Une barre : la tranche de la classe ; une case : année + classe |
| Toutes les vidéos | La liste de P1 sur la sélection | La fiche |

Terminé quand : ☑ seuils et découverte validés par moi et consignés (01 §3, §4) ☑ figures et listes listées,
avec clic pour détailler ☑ complétion conforme à D-17 et D-42 (test) ☑ 200 ms tenues sur les deux pages
(mesuré) ☑ vérifié en réel ☑ verts ☑ documentation.

Fait : décisions D-61 à D-65 ; section `retention` des réglages (01 §6.3) ; tranches `duration`, `age`, `bar`,
`discovered` ; mesures dans `private/` ; journal du 08/12/2026.

## P5 — Ma relation avec les chaînes

- Badges (§6.1) : les 11 définitions, seuils réglables (section avancée des réglages, 01 §6.3), infobulle qui
  dit pourquoi, affichés partout où une chaîne apparaît (listes, nuage, fiches), filtre « chaînes ayant tel
  badge ».
- Mur des coups de foudre ; histoire d'une chaîne en tête de sa fiche ; fidélité ou passade ; ères ; anciennes
  et nouvelles amours ; durée de vie des relations ; chemins de découverte (heure exacte : couverture affichée).
- À me proposer avant de coder : si les badges suivent le filtre de période ou toute l'histoire ; 🎯 et 👋 par
  les seuils de la rétention (D-62) ou des seuils à part ; la règle du 🔁 Retour de flamme, à vérifier sur les
  données (catalogue ⚠) ; l'hypothèse des chemins de découverte ; l'histoire d'une chaîne face aux filtres.
- Aucune figure n'ignore la période (D-50) sans le dire : comportement des figures et des badges écrit ici.

Propositions validées (01 §3, §4) : les **badges** jugent toute la relation, quels que soient les filtres, 💔 au
jour de la sauvegarde ; les filtres ne choisissent que les chaînes montrées (D-66) ; 🎯 et 👋 sont les classes
de la rétention (D-67) ; 🔁 exige au moins 5 vidéos avant la pause (D-68) ; « Comment je découvre » place la
découverte dans les séances de la sélection, cascade comprise (D-69) ; l'**histoire** d'une chaîne raconte toute
la relation, mois hors période grisés, le reste de la fiche suivant les filtres (D-70) ; définitions précisées de
⚡❤️, 🗄️, 📅, ❤️, des ères, de fidélité ou passade et de la durée de vie (D-71). Décision de réalisation, prise
pour tenir les 200 ms : nuage de fidélité en mode « large » d'ECharts, tailles par classes (D-72).

Figures et comportement de chacune face au filtre de période (D-50). Deux familles : les figures de **toute la
relation** jugent chaque chaîne sur tous ses visionnages, la sélection (période et autres filtres) ne choisissant
que les chaînes montrées, et chaque carte le dit ; les figures **de la sélection** suivent tous les filtres. Un
clic ouvre la liste « détailler » (tous les visionnages retenus de ce qu'il désigne) :

| Figure | Face à la période | Clic |
|---|---|---|
| Badges (partout où une chaîne apparaît) | Toute la relation, jugée au jour de la sauvegarde ; identiques sous tous les filtres | — (infobulle : pourquoi) |
| Les badges (carte) | Chaînes de la sélection qui ont chaque badge, « sur n au total » quand il en manque | Une tuile : tranche `badge` |
| Le mur des coups de foudre | Les ⚡ de la sélection découverts dans les jours de la période, par année de découverte ; courbe des 60 premiers jours sur toute la relation | Une chaîne sur ses 60 premiers jours |
| Fidélité ou passade | Chaînes de la sélection d'au moins 2 vidéos ; années et visionnages de toute la relation, taille selon son temps regardé | La chaîne |
| Les ères | Trimestres de la période (coupés aux bornes), sur la sélection ; temps regardé ou vidéos | La chaîne sur le trimestre |
| Anciennes et nouvelles amours | Années de la période, par année de découverte des chaînes (tout l'historique, D-61) ; temps regardé ou vidéos | Une année × une année de découverte : tranches `year` + `discovered` |
| Durée de vie des relations | Chaînes de la sélection, durée de toute leur relation ; relations en cours au jour de la sauvegarde | Une classe : tranche `lifespan` |
| Comment je découvre | Chaînes de la sélection découvertes dans les jours de la période, placées dans les séances de la sélection ; couverture de l'heure (avertissement sous 90 %) | Une barre : tranches `path` + `discovered` (l'année dans la période) ; une chaîne : la chaîne |
| Histoire d'une chaîne (fiche) | Toute la relation, de la découverte à la sauvegarde, mois hors période grisés ; le reste de la fiche suit les filtres | Un mois : la chaîne sur ce mois |

Terminé quand : ☑ propositions validées par moi et consignées (01 §3, §4) ☑ nombre de chaînes par badge égal à
un recalcul indépendant sur ma sauvegarde (copie adaptée de `analyses/channels.mjs` dans `private/` : écart nul
pour les 11 badges, chaîne par chaîne) ☑ figures listées ☑ 200 ms tenues là où les badges apparaissent (mesuré :
quatre passes, médianes autour de la moitié de la cible, un échantillon isolé au-delà sur 84 pour « Ma relation »
et pour « Les vidéos ») ☑ vérifié en réel ☑ verts ☑ documentation.

Fait : décisions D-66 à D-72 ; section `badges` des réglages (01 §6.3) ; tranches `badge`, `lifespan`, `path` ;
mesures dans `private/` ; journal du 08/12/2026.

## P6 — Rétrospective annuelle

- Une page par année (§8) : chiffres clés, top chaînes, jour record, découvertes et coups de foudre, comparaison
  à l'année précédente. Elle réutilise les calculs des phases précédentes (chiffres clés, jours records,
  classements D-63, découvertes D-61, mur des coups de foudre et badges D-66) ; un calcul nouveau seulement pour
  la comparaison et ce que la mise en page validée demande.
- D'abord, un correctif à part (point ouvert de P5) : les noms insérés dans les infobulles d'ECharts sont
  échappés, partout d'un coup.
- À me proposer avant de coder, avec une maquette : la rétrospective face aux filtres (l'année de la page est la
  période globale, ou une année propre à la page qui l'ignore et le dit ; les autres filtres) ; les années
  incomplètes (la première, celle de la sauvegarde) et la base de la comparaison ; les chiffres comparés et la
  règle de « stable » ; le contenu au-delà de §8 ; la mise en page et la navigation d'une année à l'autre.
- Comportement de chaque élément face aux filtres : tableau écrit ici (D-50).

Correctif d'abord : les infobulles d'ECharts sont construites par une étiquette `html` qui échappe tout ce
qu'elle insère, et leur type l'exige (D-73).

Propositions validées (01 §3, §4) : **la rétrospective est la période** : l'année montrée est celle de la
période quand c'en est une de l'historique, choisir une année règle la période de toutes les pages, toute autre
période montre le sommaire des années ; les autres filtres et réglages s'appliquent, les badges restent ceux de
toute la relation (D-74). **Comparaison sur les mêmes jours** des deux années, seule lecture hors de la
période ; première année signalée et sans comparaison, année en cours signalée et comparée jusqu'au même jour ;
évolution en pour cent (différence pour les ⚡, points pour une part), flèches en couleur neutre (D-75).
**Cinq chapitres** sous une barre d'année qui reste en haut, et « Mois par mois » ; sommaire en cartes ; un clic
partout (D-76).

Éléments et comportement de chacun face aux filtres (D-50). La page suit tous les filtres et réglages, la
période étant l'année ; seule la comparaison lit l'année d'avant, sur les mêmes jours et avec les mêmes autres
filtres ; les badges jugent toute la relation (D-66). Un clic ouvre la liste « détailler » (tous les visionnages
retenus de ce qu'il désigne) ou choisit une année :

| Élément | Face aux filtres | Clic |
|---|---|---|
| Barre d'année | Les années de l'historique ; l'année montrée est la période ; dit si l'année est la première ou en cours, et sur quels jours elle est comparée | Une flèche, une année : la période de toutes les pages ; « Toutes » : la période « Tout » |
| Sommaire des années | Montré quand la période n'est pas une année de l'historique (une année hors de l'historique est signalée) ; chaque carte : l'année entière avec les autres filtres, temps regardé et son évolution sur les mêmes jours, vidéos, chaînes, découvertes, mois, n° 1 | Une carte : son année devient la période |
| 1. L'année en chiffres | Chiffres clés et moyennes de la vue d'ensemble pour la période ; évolution sur les mêmes jours de l'année d'avant | Une tuile : tranche `year` |
| 2. Mes chaînes de l'année | Les 10 premières de la sélection, temps regardé ou vidéos (D-63) ; « nouvelle » : découverte dans l'année (tout l'historique, D-61) ; « de retour » : pas vue l'année d'avant ; sinon son rang de l'année d'avant ; concentration | Une chaîne : tranches `channel` + `year` |
| Entrées et sorties, n° 1 | Le top 10 de l'année d'avant (mêmes jours) et le rang de ses chaînes dans l'année ; les n° 1 des deux années | Une chaîne : la chaîne dans l'année ; une sortie pas vue dans l'année : sa fiche |
| 3. Jour record | Les jours records de la vue d'ensemble pour la période, et la chaîne la plus vue ce jour-là (même mesure que le record) | Le jour : tranche `day` |
| Mois par mois | Temps regardé de chaque mois de la sélection ; l'année d'avant en pâle, sur les mêmes jours | Un mois de l'année : tranche `month` ; l'année d'avant : rien (hors de la période) |
| 4. Découvertes et coups de foudre | Chaînes de la sélection découvertes dans l'année (D-61), part du temps regardé de l'année sur elles, ⚡ découverts dans l'année ; évolution sur les mêmes jours ; les 5 découvertes les plus regardées | Tuiles : tranche `discovered`, ⚡ : `badge` + `discovered` ; une découverte : `channel` + `year` |
| Les coups de foudre de l'année | Le mur de « Ma relation » pour la période (courbe des 60 premiers jours sur toute la relation) ; sans ⚡ : le plus beau départ (le plus de vidéos dans ses 30 premiers jours, D-71) | Un ⚡ : la chaîne sur ses 60 premiers jours, dans l'année ; le plus beau départ : `channel` + `year` |
| 5. Par rapport à l'année d'avant | Les chiffres des deux années sur leurs mêmes jours ; à la place, pour la première année : « Pas d'année précédente » | « ← année » : l'année d'avant devient la période |

Terminé quand : ☑ propositions validées par moi et consignées (01 §4) ☑ infobulles échappées (test) ☑ une page
par année de mon historique (vérifié année par année sur ma sauvegarde) ☑ chiffres égaux à ceux des autres pages
pour la même année (test : chiffres clés, jours records, découvertes, n° 1, concentration et mois, avec et sans
filtre ; et en réel, chiffres clés de chaque année égaux à ceux de la vue d'ensemble) ☑ années incomplètes
signalées ☑ éléments listés avec leur comportement face aux filtres ☑ 200 ms tenues (changement d'année et de
filtre, mesuré : médianes autour du quart de la cible, aucun échantillon au-delà) ☑ vérifié en réel ☑ verts
☑ documentation.

Fait : décisions D-73 à D-76 ; mesures, maquette et propositions dans `private/` ; journal du 09/12/2026.

## P7 — Enrichissement par la Data API

- Client recopié de YT-Historian (04-SOURCES §5), clé dans `.env` (D-29, 01 §5.2), cache disque (01 §6.4),
  budget de quota (01 §5.3) ; la préparation fonctionne sans clé.
- Champs ajoutés au dataset (01 §6.2) : vues, likes, catégorie, sujets, langue des vidéos ; vidéos, abonnés,
  sujets des chaînes.
- Figures : thèmes et langues (§9) ; vues globales sur la fiche vidéo et part du catalogue vue (§2, §5) ;
  petites et grandes chaînes (§5) ; 10 vidéos ayant le plus et le moins de vues, pépites (§7). Chaque chiffre de
  l'API dit qu'il est actuel, pas celui de l'époque, et la part des vidéos et chaînes enrichies est affichée
  quand elle manque.
- À me proposer avant de coder, sans appel à l'API : le budget par défaut et l'estimation, comptée sans réseau,
  des unités du premier enrichissement (quota partagé ou non avec l'extension, qui enrichit déjà avec sa clé,
  D-40 de YT-Historian) ; quand l'API est appelée (`npm start` et `npm run ingest` pour les seuls identifiants
  nouveaux, ou une commande explicite ; un mode sans appel dans les deux cas) ; la version du dataset et si
  l'API complète les champs vides de la sauvegarde ; les définitions (langue, sujets, abonnés masqués, classes
  d'abonnés et de vues, pépites, part du catalogue au-delà de 100 %, éléments que l'API ne connaît plus) ; le
  comportement face aux filtres, et la place des thèmes et des langues dans la rétrospective (point ouvert de
  P6).
- Comportement de chaque figure face à la période : tableau écrit ici (D-50).

Propositions validées (01 §3, §4) : clé dans un en-tête, `.env` lu sans passer par `process.env` (D-77) ;
budget par jour de quota, API appelée par `npm run ingest` et `npm start` pour les seuls identifiants
nouveaux, `--no-api` pour l'empêcher (D-78) ; cache allégé (D-79) ; vidéos disparues jamais demandées (D-80) ;
dataset en version 2, l'API ne remplit aucun champ de la sauvegarde (D-81) ; définitions : langue, catégories,
sujets et grands thèmes, classes de vues et d'abonnés, abonnés masqués à part (D-82) ; pépites, part du
catalogue, chaînes les plus explorées, note « chiffres actuels » (D-83) ; un chapitre 6 dans la rétrospective
(D-84).

Éléments et comportement de chacun face aux filtres (D-50). Tous suivent tous les filtres et réglages, la période
comprise : ils décrivent les vidéos et les chaînes de la sélection par ce que YouTube en dit **aujourd'hui**
(D-83). Chaque figure le dit, avec le jour du relevé et, quand l'API ne couvre pas toute la sélection, la part
couverte et le reste (vidéos inconnues de YouTube, pas encore demandées, disparues). Sans aucune réponse de
l'API, une seule note dit comment en obtenir, à la place des figures. Un clic ouvre la liste « détailler » de ce
qu'il désigne, ou la fiche :

| Élément | Page | Face aux filtres | Clic |
|---|---|---|---|
| Catégories YouTube | Thèmes et langues | Part de chaque catégorie dans le temps regardé (ou les visionnages) de la sélection ; visionnages de catégorie inconnue comptés à part | Une barre : tranche `category` |
| Catégories année par année | Thèmes et langues | Part de chacune des 8 premières dans chaque année de la sélection, les autres réunies ; niveaux comme le calendrier | Une case : `year` + `category` |
| Sujets : grands thèmes, sujets précis | Thèmes et langues | Part des visionnages de vidéos à sujets de la sélection ; une vidéo compte pour chacun de ses sujets ; les 7 grands thèmes, les 15 premiers sujets précis | Une barre : tranche `topic` |
| Langues, et année par année | Thèmes et langues | Comme les catégories | `language` (+ `year`) |
| Les plus vues et les moins vues | Les vidéos | Les 10 vidéos de la sélection aux vues connues les plus vues, et les 10 les moins vues | Une vidéo : sa fiche |
| Vues des vidéos regardées | Les vidéos | Visionnages (ou temps regardé) de la sélection par classe de vues | Une barre : tranche `views` |
| Pépites | Les vidéos | Vidéos de la sélection de moins de 10 000 vues, vues au moins deux jours ou finies (barre ≥ 90) dans la sélection ; les moins vues d'abord | Une vidéo : sa fiche |
| Petites et grandes chaînes | Les chaînes | Visionnages (ou temps regardé) de la sélection par classe d'abonnés de leur chaîne ; nombre de chaînes de la sélection par classe dans l'infobulle ; « masqués » à part | Une barre : `subscribers` ou `hidden` |
| Les chaînes les plus explorées | Les chaînes | Les 10 chaînes de la sélection, parmi celles d'au moins 10 vidéos aujourd'hui, à la plus grande part de leur catalogue vue dans la sélection | Une chaîne : sa fiche |
| Colonnes vues, abonnés, catalogue | listes | Chiffres actuels ; « catalogue » : vidéos de la chaîne vues dans la sélection sur son catalogue d'aujourd'hui | — |
| Fiche d'une vidéo | panneau | Vues et j'aime, catégorie, langue et sujets actuels, ou pourquoi ils manquent (inconnue de YouTube, pas encore demandée, disparue) | — |
| Fiche d'une chaîne | panneau | Abonnés, part du catalogue (vidéos de la sélection, comme le reste de la fiche, D-44), pays, sujets | — |
| 6. Thèmes et langues de l'année | Mon année | Les 5 premières catégories et les 3 premières langues de l'année (part du temps regardé), et leur évolution en points sur les mêmes jours de l'année d'avant (D-75) | `category` ou `language` + `year` |

Terminé quand : ☑ propositions validées par moi et consignées (01 §4) ☑ unités du premier enrichissement
estimées sans réseau ☑ premier enrichissement dans le budget, **lancé avec mon accord** (dépense égale à
l'estimation) ☑ second lancement : 0 unité dépensée ☑ clé absente du dataset, du cache, des rapports et des
erreurs (test ; et sur mes fichiers, aucune chaîne en forme de clé) ☑ figures listées avec leur comportement
face aux filtres ☑ 200 ms tenues sur les pages qui gagnent une figure (mesuré sur le serveur de
développement : « Thèmes et langues » et l'année autour du quart de la cible ; « Les vidéos » et « Les chaînes »,
médianes de 120 à 150 ms, 2 changements sur 84 un peu au-delà, comme en P5) ☑ vérifié en réel ☑ verts
☑ documentation (dont le README : obtenir et restreindre une clé).

Fait : décisions D-77 à D-84 ; comptes, mesures et propositions dans `private/` ; journal du 10/12/2026.

## P8 — L'heure par « Mon activité »

Redéfinie le 14/12/2026 (D-85, à ma demande) : plutôt qu'un import Takeout dans YT-HD, YT-Historian lit
« Mon activité » de Google après chaque synchro et donne l'heure exacte aux visionnages qu'il ne connaissait que
par leur jour (ses D-78 à D-80, faites dans son dépôt). YT-HD lit sa sauvegarde en version 3 et traite ces
instants comme des ouvertures exactes.

- Copie des schémas de YT-Historian au commit `6555a40` (D-26) : format de sauvegarde 3 (`devices`,
  `historyDay`, source `my_activity`), versions 1 et 2 toujours lues ; jours couverts selon `historyDay`.
- Un visionnage daté par « Mon activité » reçoit `at`, `hour`, `minute` et une ouverture (D-35 entre sources) ;
  le rapport compte ces visionnages (`hourFromActivity`). Dataset en version 3 (D-86).
- Avertissement de couverture (D-59) de « Le temps » et des chemins de découverte reformulé.
- L'appareil n'entre pas dans le dataset (une figure « par appareil » pourra venir plus tard).

Terminé quand : ☑ propositions validées par moi et consignées (01 §4 : D-85, D-86) ☑ format relevé (01 §6.1,
04 §1) ☑ nombre de visionnages identique avant et après (tests ; et sur mes données, par un rejeu des entrées
de « Mon activité » sur ma sauvegarde) ☑ `npm run verify` : écart nul ☑ couverture de l'heure en hausse,
mesurée sur la préparation (dans `private/`) ☐ vue dans les figures de P3 et P5 : attend la première
sauvegarde quotidienne en version 3 ☐ 200 ms sur « Le temps » non remesurées (couche de requêtes et taille du
dataset inchangées) ☑ cas testés (minuit UTC et `historyDay`, une vidéo sur quatre jours pour trois heures,
heure déjà connue par le suivi) ☑ verts ☑ documentation.

Fait : décisions D-85 et D-86 ; mesures dans `private/` ; journal du 14/12/2026.

### Abandonné : import Takeout facultatif (consigne initiale)

- Lecture de `watch-history.json` d'un export Takeout (01 §6.5) ; posts, publicités et recherches écartés.
- Donne l'heure exacte aux visionnages « jour » qu'il retrouve (même vidéo, même jour local, ou jour UTC du
  Takeout comme D-76 de YT-Historian), **sans jamais ajouter de visionnage** (D-13).
- Rapport : visionnages « jour » complétés, entrées du Takeout sans visionnage correspondant (non ajoutées),
  couverture de l'heure avant et après.
- D'abord, sans Takeout : ce que la phase peut apporter (visionnages « jour » par année et par source,
  couverture de l'heure), et la période qu'un export doit couvrir ; le dernier Takeout est déjà dans la
  sauvegarde. Aucun appel à la Data API (`--no-api`, D-78).
- À me proposer avant de coder l'appariement, sur mon export : le jour d'un visionnage complété (jour de la
  synchro ou jour local de l'instant, sans jamais fusionner deux visionnages, D-16) ; ce que deviennent `at`,
  `hour`, `minute`, `opens` et `sources` (nouvelle version du dataset si un sens change) ; l'effet sur les
  doublons (D-30) et les séances (D-57).

Terminé quand : ☐ apport mesuré et période de l'export dite ☐ propositions validées par moi et consignées (01
§4) ☐ format relevé (01 §6.5, 04 §4) ☐ nombre de visionnages identique avant et après (test et sur mes données)
☐ `npm run verify` : écart nul ☐ couverture de l'heure en hausse, visible dans les figures de P3 et P5 ☐ règles
d'appariement testées (minuit UTC, plusieurs ouvertures, heure déjà connue) ☐ 200 ms tenues sur « Le temps » ☐
verts ☐ documentation.
