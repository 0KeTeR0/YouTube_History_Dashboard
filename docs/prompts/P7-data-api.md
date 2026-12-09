# Consigne — Session P7 : enrichissement par la YouTube Data API

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2 (en particulier §2.1), §3, §4 en entier (en particulier D-14, D-26, D-29,
  D-37, D-38, D-47, D-48, D-50, D-61, D-63, D-64, D-66, D-74), **§5 en entier**, §6.2, §6.4 ;
- `docs/02-PHASES.md` : la note commune, les tableaux « face à la période » de §P2 à §P6, et §P7 ;
- `docs/04-SOURCES.md` §1, §2 et §5 ;
- `docs/05-CATALOGUE.md` : les éléments marqués **API** de §2, §5, §7, et §9 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P6 et leurs points ouverts.

Code de YT-Historian à recopier (lecture seule, D-26) : `src/core/data-api.ts` au commit `fc9ade9`. Il a déjà
les schémas souples des réponses, le classement des erreurs (`quota`, `key`, `transient`, `unexpected`), un
`fetch` injectable, les lots de 50 et le jour de quota à l'heure du Pacifique. Son budget par défaut est de
5 000 unités, et D-40 de son `docs/01-ARCHITECTURE.md` décrit son propre enrichissement : l'extension appelle
déjà `videos.list` et `channels.list` avec sa clé, pour les vidéos et chaînes jamais enrichies.

Ce que P0 à P6 ont livré et que tu réutilises sans le réécrire :

- la préparation : `ingest()` (`src/ingest/ingest.ts`), les empreintes de `sources` (rien n'est réécrit si
  rien n'a changé, D-38 ; `sources.apiCache` vaut `null` jusqu'ici) et le rapport ; `npm start`
  (`tools/start.ts`, D-47), qui refait le dataset quand une source change ; le contrat du dataset
  (`src/core/dataset.ts`, schéma strict, 01 §6.2) ;
- les gardes du dépôt (`test/repo-guards.test.ts`) et la politique de sécurité du contenu (D-48) : l'interface
  ne fait aucune requête vers l'extérieur hormis les images ;
- la couche de requêtes : classes et répartitions (`classes.ts`, D-64), règle des égalités et classements
  (`rank.ts`, D-63), découvertes (D-61), lignes des listes (`lists.ts`) ; tranches, route et libellés ;
- l'interface : fiches et panneau (`src/ui/panel/Cards.tsx`), pages « Les chaînes » et « Les vidéos », listes,
  `Chart` ; la page `topics` existe déjà dans la route et la navigation (`src/ui/pages/pages.ts`, « Thèmes et
  langues ») : elle est vide ; la rétrospective (P6) ;
- `private/p6-measure.ts` : le script de mesure de P6 (Chrome sans interface, adresse en argument), hors de git.

Travaille **dans ce dossier**, sur la branche `feat/p7-data-api`.

## But

Compléter ce que la sauvegarde n'a pas (vues, likes, abonnés, nombre de vidéos d'une chaîne, catégorie, sujets,
langue), en dépensant le quota **une seule fois**, sans que la clé quitte jamais Node.

## Contenu

1. **D'abord, à me proposer avant de coder**, sans aucun appel à l'API (comptes sur ma sauvegarde dans
   `private/`) :
   - le **budget** par défaut (au plus la moitié du quota du jour), et l'estimation des unités du premier
     enrichissement, comptée sans réseau (identifiants à demander ÷ 50, plus les catégories). Le quota
     est-il partagé avec l'extension, qui enrichit avec sa propre clé ? Il l'est si les deux clés viennent du
     même projet Google Cloud, et c'est à moi de te le dire : le budget en tient compte ;
   - **quand l'API est appelée** : par `npm start` et `npm run ingest` pour les seuls identifiants nouveaux,
     dans le budget, ou seulement par une commande explicite (`npm run enrich`, par exemple). Dans les deux cas,
     un mode qui dit ce qui serait demandé et combien d'unités, sans appel ;
   - le **dataset** : champs `api` des vidéos et des chaînes et empreinte du cache dans `sources` (01 §6.2).
     Le schéma est strict : nouvelle version du format, ou champs facultatifs dans la version 1 ? L'API
     complète-t-elle aussi ce que la sauvegarde laisse vide (durée, date de publication, logo), sans jamais
     remplacer une valeur de la sauvegarde ?
   - les **définitions** :
     - langue (`defaultAudioLanguage` ou `defaultLanguage`) ;
     - sujets (libellés tirés des adresses Wikipédia de `topicDetails`) ;
     - abonnés masqués (`hiddenSubscriberCount`) ;
     - classes de « petites et grandes chaînes » (abonnés) et des vues ;
     - seuil des « pépites » ;
     - part du catalogue vue quand j'ai vu plus de vidéos que la chaîne n'en montre aujourd'hui (vidéos
       supprimées ou privées) ;
     - vidéos et chaînes que l'API ne connaît plus ;
   - le **comportement face aux filtres** de chaque figure (D-50), et si les thèmes et les langues d'une année
     rejoignent la rétrospective (point ouvert de P6, D-74 à D-76).
2. **Client** recopié et étendu.
   - Parties de 01 §6.4 ; `videos.list`, `channels.list`, `videoCategories.list` (noms des catégories en
     français) seulement ; toute autre méthode est refusée par le client.
   - Réponses validées par zod ; erreurs classées (quota épuisé, clé refusée, réseau) ; `fetch` injecté, si bien
     qu'aucun test n'atteint le réseau.
   - La clé n'apparaît dans aucune erreur ni aucun journal : l'URL est nettoyée avant tout message (01 §5.2).
3. **Clé** dans `.env` (`YOUTUBE_API_KEY`), lue par Node avec `process.loadEnvFile` ou équivalent (sans
   dépendance) ; un `.env.example` vide, commité (les gardes du dépôt l'admettent, `.env` reste refusé). Sans
   clé, la préparation marche et le dit.
4. **Cache disque** (01 §6.4, contrat à fixer) : une vidéo ou une chaîne n'est jamais redemandée, y compris
   celles que l'API ne connaît plus ; écriture sûre (fichier temporaire puis renommage) ; le cache est validé
   à la lecture, et un cache illisible est signalé, jamais effacé en silence.
5. **Budget de quota** (01 §5.3).
   - Compté par jour de quota (heure du Pacifique), dans `quota.json`.
   - Arrêt propre sur `quotaExceeded` ou clé refusée, en gardant ce qui est déjà en cache ; la suite reprend au
     lancement suivant.
   - Rapport des unités dépensées et restantes, en console et dans le rapport de la préparation.
6. **Figures et fiches** :
   - « Thèmes et langues » (catalogue §9) : catégories, sujets, langue, répartition et évolution par année ;
   - fiche vidéo : vues globales ;
   - fiche chaîne et §5 : part du catalogue vue (« n sur N vidéos ») ;
   - petites et grandes chaînes (abonnés) ;
   - 10 vidéos ayant le plus et le moins de vues, pépites ;
   - chaque chiffre de l'API dit qu'il est **actuel**, pas celui de l'époque, et la date de sa lecture ;
   - la part des vidéos et des chaînes enrichies, affichée comme la couverture de l'heure (D-59) quand elle
     manque.
7. **Face à la période** : écris le comportement de chaque figure dans un tableau de 02 §P7.
8. **Clic pour détailler** partout. Une nouvelle sorte de tranche (une catégorie, un sujet, une langue, une
   classe d'abonnés ou de vues) s'ajoute à `SliceSchema`, à `applySlices`, à la route et aux libellés, avec
   leurs tests.
9. Calculs purs et testés dans la couche de requêtes ; pas d'analyse de date dans les boucles (D-19) ; 200 ms
   tenues sur chaque page qui gagne une figure.

## Vérification

- **Tests**, avec des réponses enregistrées **synthétiques**, jamais le réseau :
  - client : méthodes refusées, lots de 50, parties ;
  - classement des erreurs ;
  - cache : rien n'est redemandé, les absents sont gardés, un cache illisible est signalé ;
  - budget, jour de quota du Pacifique, arrêt sur quota épuisé et reprise ;
  - clé absente de toute sortie (dataset, cache, rapport, message d'erreur, URL journalisée) ;
  - préparation sans clé ; mode sans appel (unités estimées) ;
  - figures, nouvelles tranches et route.
- **En réel, seulement avec mon accord explicite**, demandé avec l'estimation des unités :
  - un premier enrichissement dans le budget ;
  - un second lancement qui dépense 0 unité ;
  - les figures sur mes données, et 200 ms tenues (copie du script de P6 dans `private/`).

## Hors périmètre

OAuth, toute autre méthode de l'API, tout rafraîchissement automatique des chiffres déjà en cache (une idée pour
plus tard, sur décision) ; l'heure des visionnages « jour » (P8).

## Fin de session

Branche `feat/p7-data-api`, décisions numérotées à partir de **D-77** (01 §4). Avant de fusionner dans `main` :
tests, typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §2.1, §3 si un terme est nouveau, §4, §5.2, §5.3, §6.2, §6.4 ;
- 02 : P7 cochée, avec le comportement des figures face à la période ;
- 05-CATALOGUE : les éléments API si leur définition a changé ;
- 03 : entrée complète, avec les unités dépensées ;
- README et liste des commandes de `CLAUDE.md` : obtenir une clé, la restreindre à la YouTube Data API v3 dans
  la console Google Cloud, la mettre dans `.env`, la commande ou les options d'enrichissement.

Termine par un court bilan pour moi : fait, pas fait, à décider, et les unités dépensées.
