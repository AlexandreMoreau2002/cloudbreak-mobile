/** Types partagés entre les mocks et les services réels. */

export interface AsyncState<T> {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: T;
  error?: string;
}

export interface FavoriteResponse {
  id: string;
  peak_id: string;
  peak: Peak;
  created_at: string;
}

export interface Peak {
  id: string;
  name: string;
  slug: string;
  lat: number;
  lng: number;
  altitude: number;
  region?: string | null;
}

export interface ScoreConditions {
  cloud_base_score: number;
  humidity_score: number;
  wind_score: number;
  inversion_score: number;
  pressure_score?: number;
  cloud_base_m?: number | null;
  humidity?: number | null;
  humidity_pct?: number | null;
  wind_speed?: number | null;
  wind_speed_kmh?: number | null;
  inversion_delta?: number | null;
  inversion_delta_c?: number | null;
  inversion_present?: boolean | null;
  inversion_detected?: boolean | null;
  pressure_hpa?: number | null;
  cloud_cover_low_pct?: number | null;
  /** Haut de la couche de vallée (m), null si inconnu. */
  layer_top_m?: number | null;
  /** Inversion dans la vallée (°C), null si inconnue. */
  valley_inversion_c?: number | null;
}

export interface ScoreCloudLayerPoint {
  pressure_hpa: number;
  altitude_m: number;
  relative_humidity: number;
  temperature_c: number;
  dew_point_spread?: number;
}

export interface ScoreCloudLayerViz {
  summit_altitude: number;
  /** null = aucun niveau saturé détecté (contrat 11.1) : ce n'est pas une indisponibilité. */
  cloud_base: number | null;
  pressure_levels: ScoreCloudLayerPoint[];
}

/** Fiabilité annoncée par le serveur selon l'horizon (story 12.6). */
export type ForecastReliability = 'full' | 'trend';

export interface ScoreResponse {
  /** Cellule calculée. Absent des anciens mocks : seul `false` marque une cellule indisponible. */
  available?: true;
  score: number;
  verdict: 'none' | 'high' | 'medium' | 'low';
  label_code?: string | null;
  /** null = aucun niveau saturé détecté, jamais une valeur par défaut. */
  cloud_base: number | null;
  peak_name: string;
  peak_altitude: number;
  peak_region?: string | null;
  peak_slug?: string | null;
  prediction_id?: string | null;
  label?: string | null;
  context_message?: string | null;
  context_code?: string | null;
  context_params?: Record<string, string | number | boolean | null> | null;
  optimal_window_start?: string | null;
  optimal_window_end?: string | null;
  sunrise?: string | null;
  stability_hours?: number | null;
  /** Jours calendaires (Paris) depuis aujourd'hui ; null si le backend ne l'envoie pas (story 12.6). */
  horizon_days?: number | null;
  /** `trend` au-delà de J+2 : le verdict reste, l'app avertit ; null = pas d'information. */
  forecast_reliability?: ForecastReliability | null;
  conditions: ScoreConditions;
  cloud_layer_viz?: ScoreCloudLayerViz | null;
}

/** Cellule horaire non calculable : une donnée météo critique manque (contrat 11.1). */
export interface UnavailableScoreCell {
  available: false;
  score: null;
  reason_code: string;
  missing_field: string;
}

export type WeekScoreCell = ScoreResponse | UnavailableScoreCell;

export function isUnavailableCell(cell: WeekScoreCell | null | undefined): cell is UnavailableScoreCell {
  return cell != null && cell.available === false;
}

/**
 * Cellule calculée annoncée comme simple tendance (au-delà de J+2). Sans information du serveur
 * (ancien backend, ancien cache), aucun avertissement : c'est le serveur qui fixe la limite.
 */
export function isTrendForecast(cell: WeekScoreCell | null | undefined): boolean {
  return cell != null && !isUnavailableCell(cell) && cell.forecast_reliability === 'trend';
}

export interface MockUser {
  id: string;
  email: string;
  push_token: string | null;
  notif_favorites: boolean;
  notif_regional: boolean;
  notif_terrain: boolean;
}

export interface MockSubscription {
  user_id: string;
  plan: 'free' | 'premium';
  status: 'active' | 'expired' | 'cancelled';
  expires_at: string | null;
}

export interface NotificationPreferences {
  notif_favorites: boolean;
  notif_regional: boolean;
  notif_terrain: boolean;
}
