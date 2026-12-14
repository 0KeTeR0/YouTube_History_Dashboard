# 04 — Sources de données : ce qu'il faut savoir

> Tiré de la revue de la collecte de YT-Historian faite au cadrage (04 au 07/12/2026), **sans chiffres de mon
> historique** (D-25) : les mesures exactes restent dans mes notes locales. Format du fichier : 01 §6.1.

## 1. La sauvegarde de YT-Historian

- Écrite par la sauvegarde automatique de l'extension (au plus une par jour, quand les données ont changé) :
  trois fichiers en rotation, `yt-historian-auto-1` à `-3.yth-backup.json.gz`, dans
  `Téléchargements\YT-Historian\`, plus d'éventuels exports manuels `yt-historian-AAAA-MM-JJ….yth-backup.json.gz`.
  Quelques Mo compressés, une dizaine de fois plus une fois décompressés. Le build de dev de l'extension écrit
  dans `YT-Historian-dev\` : jamais lu ici.
- Tables utiles (schémas : `src/core/model.ts` de YT-Historian) :

| Table | Champs | À savoir |
|---|---|---|
| `videos` | `videoId`, `title`, `channelId`, `channelName` (dénormalisé), `durationS`, `publishedAt`, `kind` (`video`, `live`, `music`, `unknown`), `availability`, `metaSource`, `enrichedAt` | Durée et date de publication connues pour environ 90 % des vidéos ; les autres sont des **vidéos disparues**, sans chaîne non plus |
| `channels` | `channelId`, `name`, `avatarUrl`, `enrichedAt` | Logo connu pour toutes les chaînes |
| `watchEvents` | `videoId`, `watchedAt` (instant ou jour), `precision` (`exact`, `day`), `source` | Voir les sources ci-dessous |
| `progressObservations` | `videoId`, `observedAt`, `confirmedAt`, `percent` (entier ≥ 10, ou `null` = pas de barre), `positionS`, `durationS`, `source` | Une ligne seulement quand la valeur change ; sinon `confirmedAt` avance |

Sources des visionnages (`watchEvents.source`) :

| Source | Précision | Ce qu'elle apporte | Période |
|---|---|---|---|
| `takeout`, `portability` (importés par la v1 de YT-Historian) | instant exact | chaque ouverture d'une vidéo | tout l'historique jusqu'au dernier Takeout importé (fin novembre 2026) : l'immense majorité des visionnages |
| `history_scrape` (synchro de la v2) | jour | une entrée par vidéo **et par jour**, sous l'en-tête de section de l'Historique (« Aujourd'hui », « 12 mars »…) ; la barre du moment | toute la durée, mais ne s'ajoute que là où aucun visionnage exact ne couvre le jour (règle 5) |
| `watch_tracker` (lecture dans Chrome) | instant exact | position exacte toutes les 15 s | depuis décembre 2026 |
| `my_activity` (« Mon activité » de Google, lue par YT-Historian après chaque synchro, format 3) | instant exact | l'instant d'un visionnage que la synchro ne connaissait que par son jour, qu'il remplace ; `historyDay` = ce jour de synchro, `devices` = appareils | depuis le 14/12/2026 ; en arrière, autant que la page en garde (lecture complète à la demande) |
| `app` | instant exact | lecteur intégré de la v1 | ancien, rare |

- **Synchro** : incrémentale toutes les 30 min quand un onglet YouTube est ouvert ; complète à la demande.
- **Règle 5** (D-33 et D-76 de YT-Historian) : un jour de la synchro n'est pas ajouté si un visionnage exact de la
  même vidéo le couvre : son jour local, ou, pour un visionnage du Takeout, aussi son **jour UTC**, ou, pour un
  visionnage `my_activity`, le jour de synchro qu'il date (`historyDay`) (`src/core/watch-days.ts`).
- Pas de Shorts : ni collectés, ni migrés.

## 2. Ce que la collecte implique pour YT-HD

- **Heure** : YT-Historian n'importe plus de Takeout. Entre le dernier Takeout et le 14/12/2026, un visionnage
  fait hors de Chrome n'avait que le **jour** : l'heure manquait pour environ la moitié des visionnages récents,
  et ceux qui l'avaient venaient tous de Chrome (biais). Depuis, YT-Historian la tire de « Mon activité »
  (source `my_activity`, D-85) ; restent sans heure les visionnages que la page n'a pas (ou plus), d'où la
  couverture toujours affichée (D-13, D-59).
- **Jour UTC** : l'Historique de YouTube range environ 7 % des visionnages faits entre minuit local et minuit UTC
  (minuit–1 h en hiver, minuit–2 h en été) sous leur **jour UTC**, la veille. Un visionnage « jour » de ce créneau
  peut donc être daté de la veille ; ce n'est pas corrigeable sans l'heure.
- **Ouvertures** : le Takeout note chaque ouverture, la synchro une entrée par jour ; d'où l'unité commune
  « vidéo × jour local » (D-16).
- **Barre** : elle décrit la **dernière reprise** de la vidéo, pas chaque visionnage (D-17) ; « 10 % » veut dire
  « entre 0 et 10 % » ; `null` = YouTube n'affichait pas de barre.
- **Continuité** : aucune interruption de la collecte de plus de 8 jours sur tout l'historique ; un creux dans
  une figure est un vrai creux, pas un trou de données.

## 3. Anomalies connues

| | Anomalie | Ordre de grandeur | État, conséquence pour YT-HD |
|---|---|---|---|
| A | **Visionnages comptés deux fois** : un exact (Takeout) le jour J, un « jour » (synchro) le jour J−1 | < 1 % | Cause : le jour UTC (§2). Corrigée dans YT-Historian le 05/12/2026 (D-76, D-77 : base version 3, import nettoyé). Une sauvegarde écrite avant la mise à jour de l'extension les contient encore : comptés et signalés, pas retirés (D-30) |
| B | **Visionnages connus de la seule synchro** (absents du Takeout) | < 1 % | De vraies entrées de l'Historique de YouTube que le Takeout ne contient pas (cause côté Google) : gardés |
| C | **Plusieurs ouvertures** d'une vidéo le même jour | < 1 % des ouvertures du Takeout | Un visionnage = une vidéo × un jour (D-16) ; le nombre d'ouvertures reste dans le dataset (`opens`) |
| D | **Barre absente** | aucune barre pour les vidéos vues en dernier en 2018, une partie manque en 2019, presque toutes présentes ensuite | YouTube n'a pas de barre pour les vues anciennes : réglage « sans barre » (D-09) |
| E | **Durées absurdes** | quelques dizaines de visionnages de directs et de flux continus pèsent l'essentiel de la durée brute (durées jusqu'à des années) | La Data API donne la durée totale d'un flux ; la sorte `live` n'est posée que pendant le direct : plafond (D-09, D-18) |
| F | **Vidéos disparues**, sans chaîne ni durée | environ 10 % des vidéos | Supprimées ou privées ; certaines étaient peut-être des Shorts (impossible à savoir) : filtre global, temps regardé nul |

## 4. Le Takeout

- Contenu de l'historique des vidéos regardées : vidéos, Shorts, posts, publicités et quelques entrées diverses ;
  l'historique des recherches est un fichier à part (hors périmètre, D-10) ; pas les abonnements.
- Le dernier Takeout (fin novembre 2026) est déjà entièrement dans la sauvegarde ; YT-HD ne lit aucun Takeout
  (D-85) : « Mon activité », lue par YT-Historian, donne les mêmes instants, à la seconde, et davantage.
- Google Takeout peut programmer un export tous les 2 mois pendant un an.

## 5. Code à recopier de YT-Historian

Dépôt local `%USERPROFILE%\Desktop\Vrac_\YT-Historian_v2` (privé, **lecture seule**), commit `6555a40` (`main`,
14/12/2026 ; d'abord `fc9ade9` du 05/12). On recopie (D-26) ; l'en-tête de chaque copie cite le fichier et le commit d'origine.

| Fichier d'origine | Pour | Adaptations attendues |
|---|---|---|
| `src/core/model.ts` | Schémas zod des lignes (P0) | Garder les constantes et schémas des tables lues ; ceux des autres tables peuvent rester pour valider tout le fichier |
| `src/core/backup.ts` | Lecture et validation (`decodeBackup`, `parseBackup`, versions lues, contrôles d'intégrité) (P0) | Pas de `SettingsSchema` (réglages de l'extension) : `settings` lu sans être interprété ; pas d'écriture (`createBackup`, `encodeBackup`) ; jamais rien de `removalTokens` dans une sortie |
| `src/core/watch-days.ts`, `localDay` de `src/core/dates.ts` | Jours couverts, pour compter les doublons (D-30) (P0) | Fuseau Europe/Paris passé en paramètre (D-28) |
| `tools/backup-report.ts` (`independentStats`) | Méthode du recalcul indépendant (P0) | Pas de base IndexedDB ici : boucles simples sur les lignes brutes de la sauvegarde |
| `src/core/data-api.ts` | Client de la Data API (P7) | Parties `statistics` et `topicDetails`, `videoCategories.list`, clé lue de `.env`, `fetch` de Node |

Copies faites par P0 : `src/core/backup/model.ts` (sans `VideoStateRowSchema`), `src/core/backup/backup.ts`
(lecture seule, `settings` opaque), `src/core/backup/watch-days.ts` (sans `isDayCovered`), `localDay` dans
`src/core/time.ts` ; la méthode d'`independentStats` est reprise dans `tools/verify.ts` (D-40). Une évolution
du format chez YT-Historian se reporte dans ces fichiers, en citant le nouveau commit.

## 6. Le prototype (`v0-prototype`)

- React 19, Vite, Tailwind, shadcn/Radix, Recharts, idb ; lisait le Takeout dans le navigateur.
- Lenteur de l'onglet Timeline (2 à 3 s par filtre) : la date de chaque entrée reformatée par `date-fns` dans
  chacun des 6 calculs de la page, à chaque filtre ; Recharts dessinait des milliers d'éléments SVG.
- Rien à porter. Son code reste consultable dans ce dépôt : `git show v0-prototype:src/…`.
