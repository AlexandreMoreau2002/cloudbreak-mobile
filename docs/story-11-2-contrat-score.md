# Story 11.2 — Mobile : afficher le nouveau contrat du score

Suite de la story backend 11.1 (« plus de faux zéro »). Le backend a changé le contrat de l'API score **sans compatibilité** avec les anciennes versions de l'app. Cette story aligne l'app.

## Ce qui change dans le contrat

| Avant | Après |
|-------|-------|
| `cloud_base` = 5000 quand aucun niveau saturé | `cloud_base: number \| null` (`null` = aucun niveau saturé, **pas** une indisponibilité) |
| Codes `none.cloud_base_above_summit`, `none.low_cloud_cover` | `none.clear_sky` (seul cas « soleil ») et `none.overcast_summit` (score 0, couche au niveau/au-dessus du sommet, pas de soleil) |
| Donnée météo manquante = valeurs par défaut (faux 0 %) | `/score/week` : cellule `{available: false, score: null, reason_code: "score.unavailable.weather_incomplete", missing_field}` ; `/score` : 503 `WEATHER_UNAVAILABLE` |

Le code de raison arrive dans `context_code` (`score.context.none.clear_sky`, `score.context.none.overcast_summit`).

## Ajout contrat 11.4 (backend)

- Codes ajoutés : `score.context.high.summit_emerges` (params `layer_top_m`, `margin_m`), `score.context.medium.ground_fog` (sans paramètre). Clés fr et en.
- Codes retirés : `score.context.high.stable_window`, `score.context.high.favorable_window` (types, i18n, mocks, tests).
- `conditions` gagne `layer_top_m` et `valley_inversion_c` (`number | null`) ; `context_params.cloud_base_gap_m` se mesure au haut de couche.
- `cloud_layer_viz` décrit désormais le profil de la **vallée** ; schéma inchangé.
- Mock `MOCK_SCORE_HIGH` : `high.summit_emerges`. Caches passés en `v7` (semaine) et `v4` (`useScore`).

## Comportement côté app

- **Cellule indisponible** : la `ScoreCard` n'affiche qu'un « — » discret (sans pourcentage, sans libellé, sans soleil, sans texte « indisponible »). Les chips d'heure restent utilisables. La section « Conditions » n'est pas rendue pour cette heure.
- **Meilleur créneau** : une heure indisponible est ignorée (`computeBestByDate` dans `useWeekData.ts` et `api/score.ts`). Un jour entièrement indisponible n'a pas de meilleur créneau (jamais 0 %).
- **Soleil** : `isSunny` = `verdict === 'none'` et `context_code === 'score.context.none.clear_sky'`, rien d'autre. Rien n'est déduit de `cloud_base` (ni `null`, ni `> altitude`). Fonctions dans `src/constants/scoreReasons.ts`.
- **`none.overcast_summit`** : pas de soleil, pastille « COUVERT » (clé `score.overcast`) au lieu de « PAS DE NUAGES », message contextuel dédié.
- **503 `WEATHER_UNAVAILABLE`** : `useScore` et `useWeekData` exposent l'erreur `WEATHER_UNAVAILABLE` ; l'écran Home affiche un `ErrorState` (titre + message + « Réessayer »). Aucun score fabriqué.
- **`cloud_base` null dans les vues** : la viz traite null comme une couche au niveau du sommet (écart 0), la légende détaillée et `ScoreDetails` affichent « — ».
- **`normalizeScoreResponse`** : plus aucune valeur par défaut inventée. `score`, `verdict` valide, `cloud_base` (nombre ou `null`, pas `undefined`), `peak_name`, `peak_altitude` et `conditions` sont obligatoires, sinon `Error('Réponse score invalide')`.

## Cache offline

- `useWeekData` : `CACHE_VERSION` v5 → **v6** (puis **v7** avec le contrat 11.4) (les anciennes entrées contiennent la sentinelle 5000 et des faux 0 %).
- `useScore` : `SCORE_CACHE_VERSION` v2 → **v3** (puis **v4**) (même raison).
- Choix : une semaine contenant au moins une cellule indisponible n'est réutilisée que **10 min** (au lieu de 3 h, aligné sur le TTL du cache météo serveur). Au-delà, nouvel appel silencieux au prochain chargement. Les semaines complètes gardent 3 h.

## Fichiers

- Types et normalisation : `src/services/mockData/types.ts` (`UnavailableScoreCell`, `WeekScoreCell`, `isUnavailableCell`), `src/services/mockData/score.ts`, `src/services/api/score.ts`
- Raisons : `src/constants/scoreReasons.ts`
- Hooks : `src/hooks/useWeekData.ts`, `src/hooks/useScore.ts`
- UI : `src/components/score-card/ScoreCard.tsx`, `src/app/(tabs)/index.tsx`, `src/components/cloud-layer-viz/{geometry.ts,DetailedCloudLayerViz.tsx}`, `src/components/score-details/ScoreDetails.tsx`, `src/app/sandbox.tsx`
- i18n : `src/locales/fr.ts`, `src/locales/en.ts` (ajout `score.context.none.clear_sky`, `score.context.none.overcast_summit`, `score.overcast`, `home.weatherUnavailableTitle/Message` ; suppression `cloud_base_above_summit`, `low_cloud_cover`)

## Tests

Tests co-localisés mis à jour ou ajoutés pour chaque fichier ci-dessus, plus le flux `src/__tests__/features/score-contract-flow.test.tsx` (semaine avec cellule indisponible, `none.clear_sky` = soleil, `none.overcast_summit` = pas de soleil, 503 sur `/score`) et deux cas dans `src/app/(tabs)/index.test.tsx`.

## Reste à faire

- **Heure de la prévision** : la `ScoreCard` n'affiche pas l'heure comme un libellé, mais la chip d'heure sélectionnée est mise en avant et l'heure est déjà visible. Rien d'ajouté.
- **« Zone concernée » (vallée)** : dépend des stories backend 11.3 / 11.4 (non faites). Non inventée ici ; à brancher quand le contrat l'expose.
- Le contrat étant sans compatibilité, cette version de l'app doit sortir **avant ou avec** le déploiement backend de la 11.1 (sinon une app plus ancienne verra un 503 ou des cellules inconnues).
- Le libellé de pastille « COUVERT » pour `none.overcast_summit` est un choix de cette story (le `label_code` backend reste `score.label.none` = « Pas de nuages »). À confirmer avec Alex.
