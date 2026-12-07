# Consigne — Session P7 : enrichissement par la YouTube Data API

Tu travailles sur **YouTube History Dashboard (YT-HD)**, dans ce dépôt. Lis d'abord :

- `CLAUDE.md` ;
- `docs/01-ARCHITECTURE.md` : §2.1, §4 (D-14, D-26, D-29), **§5.2 et §5.3** en entier, §6.2, §6.4 ;
- `docs/02-PHASES.md` : la note commune et §P7 ;
- `docs/04-SOURCES.md` §5 ;
- `docs/05-CATALOGUE.md` : les éléments marqués **API** de §2, §5, §7, et §9 ;
- dans `docs/03-JOURNAL.md` : les entrées de P0 à P6 et leurs points ouverts.

Code de YT-Historian à recopier : `src/core/data-api.ts` (commit `fc9ade9`, lecture seule), D-40 de son
journal pour le quota.

Travaille **dans ce dossier**, sur la branche `feat/p7-data-api`.

## But

Compléter ce que la sauvegarde n'a pas (vues, likes, abonnés, nombre de vidéos d'une chaîne, catégorie, sujets,
langue), en dépensant le quota **une seule fois**, sans que la clé quitte jamais Node.

## Contenu

1. **Client** recopié et étendu.
   - Parties de 01 §6.4 ; `videos.list`, `channels.list`, `videoCategories.list` (noms des catégories en
     français) seulement.
   - Réponses validées par zod ; erreurs classées (quota épuisé, clé refusée, réseau).
   - La clé n'apparaît dans aucune erreur ni aucun journal (01 §5.2).
2. **Clé** dans `.env` (`YOUTUBE_API_KEY`), lue par Node avec `process.loadEnvFile` ou équivalent (sans
   dépendance) ; un `.env.example` vide, commité. Sans clé, la préparation marche et le dit.
3. **Cache disque** (01 §6.4) : une vidéo ou une chaîne n'est jamais redemandée, y compris celles que l'API ne
   connaît plus.
4. **Budget de quota** (01 §5.3).
   - Valeur par défaut à me proposer (au plus la moitié du quota du jour), comptée par jour de quota (heure du
     Pacifique).
   - Arrêt propre sur `quotaExceeded` ou clé refusée, en gardant ce qui est déjà en cache.
   - Rapport des unités dépensées.
5. **Dataset** : champs `api` des vidéos et des chaînes (01 §6.2, nouvelle version du format si le sens change),
   empreinte du cache dans `sources`.
6. **Figures et fiches** :
   - thèmes et langues (catalogue §9) : catégories, sujets, langue, répartition et évolution ;
   - fiche vidéo : vues globales ;
   - fiche chaîne et §5 : part du catalogue vue (« n sur N vidéos ») ;
   - petites et grandes chaînes (abonnés) ;
   - 10 vidéos ayant le plus et le moins de vues, pépites ;
   - chaque chiffre de l'API dit qu'il est **actuel**, pas celui de l'époque.

## Vérification

- **Tests**, avec des réponses enregistrées **synthétiques**, jamais le réseau :
  - client ;
  - classement des erreurs ;
  - cache (rien redemandé, absents gardés) ;
  - budget et arrêt sur quota épuisé ;
  - clé absente de toute sortie (dataset, cache, rapport, message d'erreur) ;
  - préparation sans clé.
- **En réel, seulement avec mon accord explicite** (le premier enrichissement dépense quelques centaines
  d'unités) :
  - un premier lancement dans le budget ;
  - un second lancement qui dépense 0 unité ;
  - les figures sur mes données.

## Hors périmètre

OAuth, toute autre méthode de l'API, tout rafraîchissement automatique des chiffres déjà en cache (une idée pour
plus tard, sur décision).

## Fin de session

Branche `feat/p7-data-api`, décisions numérotées à la suite du journal. Avant de fusionner dans `main` : tests,
typecheck, lint, build verts. **Ne pousse pas** : demande-le-moi.

Documentation exigée par CLAUDE.md, sans donnée personnelle :

- 01 : §4, §5.2, §5.3, §6.2, §6.4 ;
- 02 : P7 cochée ;
- 03 : entrée complète ;
- README : obtenir une clé, la restreindre à la YouTube Data API v3 dans la console Google Cloud, la mettre
  dans `.env`.

Termine par un court bilan pour moi : fait, pas fait, à décider, et les unités dépensées.
