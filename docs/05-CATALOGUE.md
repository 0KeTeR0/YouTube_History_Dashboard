# 05 — Catalogue des figures et données

> **Validé le 07/12/2026** (D-12). Version sans données personnelles de mon catalogue local : mêmes sections et
> même numérotation, sans mes chiffres ni noms de chaînes (D-25). **Ce fichier fait foi pour les phases.**
> Vocabulaire (visionnage, temps regardé, barre…) : 01 §3.

**Légende**
- Origine : **N** = ma note de projet d'origine · **R** = mes retours sur le prototype · **P** = nouvelle
  proposition.
- Données : **S** = déjà dans la sauvegarde · **API** = un appel à la Data API en plus (quelques centaines
  d'unités en tout sur 10 000 par jour, une seule fois, puis cache) · ⚠ = limite à connaître.

## 1. Réglages et filtres globaux (barre latérale)

Ils s'appliquent à toutes les pages et se voient en permanence (une pastille par filtre actif).

- [x] **Période** : tout, une année, les 12 derniers mois, ou une plage libre. *R* · S
- [x] **Temps regardé minimal par visionnage** (curseur, ex. 2 min) : en dessous, le visionnage est ignoré. *N, R* · S
- [x] **Durée des vidéos** (curseur min–max) : exclure les très courtes ou très longues. *N* · S
- [x] **Méthode du temps regardé** : durée de la vidéo, ou effectivement regardé (barre rouge). *D-04* · S
- [x] **Visionnage sans barre** : compté en entier (défaut) ou non regardé. *D-09* · S ⚠ aucune barre pour les
  vues anciennes
- [x] **Plafond par visionnage** (3 h par défaut). *D-09* · S
- [x] **Vidéos disparues** (environ 10 % des vidéos, sans durée ni chaîne) : incluses ou non. *P* · S
- [x] **Thème clair / sombre**. *P*

## 2. Navigation commune à toutes les pages

- [x] **Clic pour détailler** : tout élément d'une figure (un jour, une barre, une chaîne, une case) ouvre la liste
  des vidéos et des chaînes correspondantes. *R* · S
- [x] **Listes triables et filtrables** (vidéos, chaînes) : tri par chaque colonne, filtre « exactement / au moins
  / au plus n vidéos vues ». *N, R* · S
- [x] **Fiche chaîne** : logo, mes visionnages dans le temps, temps regardé, complétion moyenne, première et
  dernière vidéo, part de son catalogue que j'ai vue (« n sur N vidéos »). *P (+N pour la part)* · S + API pour
  le catalogue
- [x] **Fiche vidéo** : miniature, chaîne, mes visionnages, progression, date de publication, vues globales. *P* ·
  S + API
- [x] **Recherche** d'une vidéo ou d'une chaîne par son nom. *P* · S
- [x] **Lien direct vers YouTube** depuis une fiche ou une liste. *P* · S

## 3. Vue d'ensemble (accueil)

- [x] **Nuage des logos** des 50 (ou 100) chaînes les plus regardées, taille ∝ temps regardé ou nombre de
  vidéos, année ciblée ou tout ; bascule en histogramme. *N, R* · S
- [x] **Chiffres clés** : vidéos vues, visionnages, temps regardé, chaînes distinctes, période couverte. *N* · S
- [x] **Moyennes** par jour, par mois et par an (temps regardé et vidéos). *N* · S
- [x] **Jour le plus actif** (vidéos et temps regardé). *N, R* · S
- [x] **Vidéos disparues** : leur nombre. *N* · S

## 4. Le temps

- [x] **Calendrier d'activité** façon GitHub, une année à la fois ; au survol, vidéos et temps regardé. *R* · S
- [x] **Chaîne la plus regardée de l'année sélectionnée**, animée, intégrée au calendrier. *N, R* · S
- [x] **Timeline zoomable** (jour, semaine, mois) du temps regardé et du nombre de vidéos, avec un axe lisible. *N,
  R* · S
- [x] **Répartition sur la journée** (par heure) et **sur la semaine** (par jour). *R* · S ⚠ heure inconnue pour
  les visionnages récents hors de Chrome
- [x] **Carte heure × jour de la semaine** (quand je regarde). *P* · S ⚠ idem
- [x] **Temps regardé moyen par jour en % de 24 h** et **en % de ma plage d'activité** (du premier au dernier
  visionnage de la journée ?). *N* · S ⚠ « plage d'activité » à définir
- [x] **Séances** : visionnages enchaînés (moins de 30 min d'écart) ; plus longues séances, durée moyenne, heure
  de début typique. *P* · S ⚠ même limite d'heure
- [x] **Séries** : plus longue suite de jours avec au moins un visionnage, plus longue pause. *P* · S
- [x] **Course des chaînes** : classement cumulé des chaînes qui évolue mois après mois (animation). *P* · S

## 5. Les chaînes

- [x] **Liste de toutes les chaînes**, triable : vidéos vues, temps regardé, complétion, première et dernière
  vue. *N, R* · S
- [x] **Nombre de chaînes dont j'ai vu au moins / plus de n vidéos**. *N* · S
- [x] **Chaîne la plus regardée, année par année** (vidéos et temps regardé). *N* · S
- [x] **Chaînes découvertes** par année, et en moyenne sur une période. *N* · S
- [x] **Chaînes suivies depuis le plus longtemps** (écart entre première et dernière vue). *N* · S
- [x] **Part de chaque chaîne déjà vue** (« n sur N vidéos, x % »). *N* · API ⚠ catalogue actuel, pas celui de
  l'époque
- [x] **Rétention par chaîne** : complétion moyenne, chaînes que je finis ou que j'abandonne. *N* · S ⚠ barre
  rouge
- [x] **Coups de foudre** et **chaînes délaissées** : voir les badges du §6. *N, P* · S
- [x] **Concentration** : part du temps regardé qui va aux 10 premières chaînes, par année. *P* · S
- [x] **Petites et grandes chaînes** : répartition selon le nombre d'abonnés. *P* · API ⚠ chiffre actuel

## 6. Ma relation avec les chaînes

Le « petit cœur » de ma note d'origine, élargi. Toutes ces analyses n'utilisent que la sauvegarde (S).

### 6.1 Badges

Affichés à côté du logo, partout où une chaîne apparaît (listes, nuage, boutons de chaîne, fiches), avec une
infobulle qui dit pourquoi (« 14 vidéos dans les 30 jours après la découverte »). Testés le 07/12/2026 sur ma
sauvegarde par un script local hors de git (`analyses/channels.mjs`), puis fixés par P5 après mesure (01 §4,
D-66 à D-68, D-71) : chaque badge concerne de quelques chaînes à une centaine. Un badge juge **toute la
relation** (tous les visionnages, quels que soient les filtres ; 💔 au jour de la sauvegarde) ; les seuils sont
réglables dans « Réglages avancés » (01 §6.3). Le **départ** d'une chaîne : ses vidéos distinctes des 30 jours
à partir de sa découverte, ce jour compris.

| Badge | Définition (P5) |
|---|---|
| ❤️ **De cœur** | Les 10 premières de tout l'historique selon la mesure choisie (temps regardé par défaut, ou vidéos ; règle des égalités, D-63), et la n° 1 de chaque année |
| ⚡ **Coup de foudre** | Un départ d'au moins 10 vidéos, qui fait au moins 40 % de toutes ses vidéos vues |
| ⚡❤️ **Coup de foudre durable** | Un départ d'au moins 10 vidéos, puis vue sur au moins 3 années civiles (sans la part de 40 % : indépendant de ⚡) |
| 🏛️ **Fidèle** | Vue sur au moins 5 années civiles différentes |
| 🔥 **Marathon** | Au moins 10 vidéos de la chaîne le même jour |
| 🔁 **Retour de flamme** | Au moins 5 vidéos vues, puis au moins 1 an sans rien, puis au moins 5 vidéos dans les 30 jours du retour (D-68) |
| 💔 **Délaissée** | Au moins 30 vidéos vues, aucune depuis au moins 1 an au jour de la sauvegarde |
| 📅 **Dès la sortie** | Au moins 10 visionnages de date de publication connue, dont au moins 50 % à 2 jours ou moins de la publication |
| 🗄️ **Rattrapage** | Un coup de foudre dont au moins 60 % des vidéos du départ (de date connue) avaient plus d'un an |
| 🎯 **Je finis tout** | Chaîne « finie » de la rétention : complétion arrondie ≥ 90 %, au moins 10 barres (seuils de la rétention, D-67) |
| 👋 **Zappée** | Chaîne « abandonnée » de la rétention : complétion arrondie ≤ 35 %, au moins 10 barres (D-67) |

Exemples de lecture : un coup de foudre sur de vieilles vidéos porte ⚡ et 🗄 ; une chaîne découverte d'un coup
puis suivie des années porte ⚡❤ ; une chaîne très regardée puis plus du tout porte 💔 ; une chaîne dont j'ai
enchaîné des dizaines de vidéos un même jour porte 🔥.

- [x] **Badges** ci-dessus, avec un filtre « chaînes ayant tel badge » dans les listes. *N, P* · S
- [x] **Mur des coups de foudre** : les coups de foudre sur une frise, chacun avec sa courbe des 60 jours qui
  suivent la découverte. *N* · S

### 6.2 Histoires et vues d'ensemble

- [x] **Histoire d'une chaîne**, en tête de sa fiche : une frise et une phrase (« Découverte le 03/03/2020 · coup
  de foudre : 14 vidéos en 30 jours · pic en avril 2020 · délaissée depuis 2023 »). *P* · S
- [x] **Fidélité ou passade** : un nuage de logos, en abscisse le nombre d'années où je l'ai regardée, en
  ordonnée le nombre de visionnages, taille selon le temps regardé. Les coups de foudre sans lendemain et les
  fidèles se voient d'un coup d'œil. *P* · S
- [x] **Ères** : la ou les chaînes dominantes de chaque trimestre, sur une frise (« l'ère X », « l'ère Y »…).
  *P* · S
- [x] **Anciennes et nouvelles amours** : temps regardé par année, découpé selon l'année de découverte de la
  chaîne (aires empilées). Montre si je regarde surtout des chaînes connues depuis longtemps ou des nouvelles. *P* · S
- [x] **Durée de vie de mes relations** : combien de temps je reste avec une chaîne (première → dernière vue),
  médiane et répartition. *P* · S
- [x] **Chemins de découverte** (figure « Comment je découvre », P5) : la chaîne que je regardais juste avant d'en
  découvrir une nouvelle, dans la même séance ; une découverte peut aussi être seule dans sa séance, l'ouvrir,
  suivre une chaîne déjà connue ou une autre découverte (en cascade) ; couverture de l'heure affichée (D-69). *P* · S

## 7. Les vidéos

- [x] **Vidéos les plus revues**, et **première vidéo vue**. *N* · S
- [x] **Vidéo la plus longue, la plus courte, la plus ancienne** (date de publication). *N* · S
- [x] **10 vidéos regardées ayant le plus et le moins de vues** sur YouTube. *N* · API ⚠ vues actuelles
- [x] **Durée des vidéos que je regarde** : répartition, et son évolution année par année. *N (diversité), P* · S
- [x] **Âge d'une vidéo quand je la regarde** (date du visionnage − date de publication) : est-ce que je
  regarde du frais ou du vieux ? *P* · S
- [x] **Complétion** : répartition de la barre rouge (abandonnées tôt, à moitié, finies). *P* · S ⚠ « 10 % »
  veut dire « de 0 à 10 % »
- [x] **Pépites** : vidéos regardées ayant très peu de vues. *P* · API

## 8. Rétrospective annuelle

- [x] **Mon année YouTube** : une page par année qui rassemble chiffres clés, top chaînes, jour record, découvertes
  et coups de foudre, comparée à l'année précédente. *P* · S

## 9. Thèmes et langues

- [x] **Catégories YouTube** (Jeux vidéo, Divertissement, Musique…) : répartition et évolution par année. *N
  (note « thème »)* · API ⚠ catégorie choisie par le créateur, assez grossière
- [x] **Sujets** (Wikipédia : « jeux vidéo », « humour »…) par vidéo ou par chaîne. *N* · API ⚠ pas toujours
  renseignés
- [x] **Langue des vidéos** (français, anglais…) et son évolution. *P* · API ⚠ souvent vide

## 10. Précisions

- « **petit cœur** » de ma note d'origine : un badge de chaîne de cœur, ou la marque d'un coup de foudre ; devenu
  le §6.
- **Section analyse** (choisir une plage puis lancer une analyse) : couverte par le filtre de période global (§1).

## 11. Hors périmètre (décidé)

- Shorts (D-02), posts et publicités (D-03), historique des recherches (D-10).

## 12. Ajouts

Nouvelles idées à faire valider avant d'entrer dans une phase.

-
