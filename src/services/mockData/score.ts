import type {
  ScoreCloudLayerViz,
  ScoreConditions,
  ScoreCloudLayerPoint,
  ScoreResponse,
  ForecastReliability,
} from '@/services/mockData/types';
import i18n from '@/utils/i18n';
import { getTodayISO, parseISODate } from '@/utils/dateUtils';

export const SCORE_VERDICT_LABELS: Record<ScoreResponse['verdict'], string> = {
  none: 'Pas de nuages',
  high: 'Élevée',
  medium: 'Moyenne',
  low: 'Faible',
};

function translateMaybe(
  key: string,
  params?: Record<string, string | number | boolean | null>,
): string | null {
  const translated = params ? i18n.t(key, params) : i18n.t(key);
  if (typeof translated === 'string' && translated !== key) {
    return translated;
  }
  return null;
}

function translateLabel(score: Partial<ScoreResponse>, verdict: ScoreResponse['verdict']): string {
  const candidates = [
    score.label_code,
    `score.label.${verdict}`,
    `score.${verdict}`,
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const key of candidates) {
    const translated = translateMaybe(key);
    if (translated) {
      return translated;
    }
  }

  return SCORE_VERDICT_LABELS[verdict];
}

function translateContext(
  score: Partial<ScoreResponse>,
): string | null {
  if (score.context_code) {
    return translateMaybe(score.context_code, score.context_params ?? {});
  }
  return null;
}

type RequiredConditionKeys = 'cloud_base_score' | 'humidity_score' | 'wind_score' | 'inversion_score';
type RequiredScoreKeys = 'score' | 'verdict' | 'cloud_base' | 'peak_name' | 'peak_altitude';

type ScoreConditionsInput = Partial<ScoreConditions> & Pick<ScoreConditions, RequiredConditionKeys>;

/**
 * Charge utile d'un score calculé. Les champs du cœur du contrat sont obligatoires :
 * aucun défaut n'est inventé (un score absent ne devient jamais un 0 %, une base
 * nuageuse absente reste `null`).
 */
export type ScoreInput = Pick<ScoreResponse, RequiredScoreKeys> &
  Partial<Omit<ScoreResponse, RequiredScoreKeys | 'conditions'>> & {
    conditions: ScoreConditionsInput;
  };

const VERDICTS: readonly ScoreResponse['verdict'][] = ['none', 'high', 'medium', 'low'];
const RELIABILITIES: readonly ForecastReliability[] = ['full', 'trend'];
/** Limite des mocks, alignée sur `FULL_RELIABILITY_MAX_DAYS` du backend (J+2). */
export const MOCK_FULL_RELIABILITY_MAX_DAYS = 2;

function buildConditions(conditions: ScoreConditionsInput): ScoreConditions {
  return {
    cloud_base_score: conditions.cloud_base_score,
    humidity_score: conditions.humidity_score,
    wind_score: conditions.wind_score,
    inversion_score: conditions.inversion_score,
    pressure_score: conditions.pressure_score,
    cloud_base_m: conditions.cloud_base_m ?? null,
    humidity: conditions.humidity ?? conditions.humidity_pct ?? null,
    humidity_pct: conditions.humidity_pct ?? conditions.humidity ?? null,
    wind_speed: conditions.wind_speed ?? conditions.wind_speed_kmh ?? null,
    wind_speed_kmh: conditions.wind_speed_kmh ?? conditions.wind_speed ?? null,
    inversion_delta: conditions.inversion_delta ?? conditions.inversion_delta_c ?? null,
    inversion_delta_c: conditions.inversion_delta_c ?? conditions.inversion_delta ?? null,
    inversion_present: conditions.inversion_present ?? conditions.inversion_detected ?? null,
    inversion_detected: conditions.inversion_detected ?? conditions.inversion_present ?? null,
    pressure_hpa: conditions.pressure_hpa ?? null,
    cloud_cover_low_pct: conditions.cloud_cover_low_pct ?? null,
    layer_top_m: conditions.layer_top_m ?? null,
    valley_inversion_c: conditions.valley_inversion_c ?? null,
  };
}

function normalizePressureLevels(
  levels: ScoreCloudLayerViz['pressure_levels'] | undefined,
): ScoreCloudLayerPoint[] {
  return (levels ?? []).map((level) => ({
    pressure_hpa: level.pressure_hpa,
    altitude_m: level.altitude_m,
    relative_humidity: level.relative_humidity,
    temperature_c: level.temperature_c,
    dew_point_spread: level.dew_point_spread,
  }));
}

export function normalizeScoreResponse(score: ScoreInput): ScoreResponse {
  const raw = score as Partial<ScoreResponse>;
  if (
    typeof raw.score !== 'number' ||
    !VERDICTS.includes(raw.verdict as ScoreResponse['verdict']) ||
    raw.cloud_base === undefined ||
    typeof raw.peak_name !== 'string' ||
    typeof raw.peak_altitude !== 'number' ||
    typeof raw.conditions !== 'object' ||
    raw.conditions === null
  ) {
    throw new Error('Réponse score invalide');
  }
  const verdict = score.verdict;

  return {
    score: score.score,
    verdict,
    label: translateLabel(score, verdict),
    label_code: score.label_code ?? null,
    cloud_base: score.cloud_base,
    peak_name: score.peak_name,
    peak_altitude: score.peak_altitude,
    peak_region: score.peak_region ?? null,
    peak_slug: score.peak_slug ?? null,
    prediction_id: score.prediction_id ?? null,
    context_message: translateContext(score),
    context_code: score.context_code ?? null,
    context_params: score.context_params ?? null,
    optimal_window_start: score.optimal_window_start ?? null,
    optimal_window_end: score.optimal_window_end ?? null,
    sunrise: score.sunrise ?? null,
    stability_hours: score.stability_hours ?? null,
    horizon_days: typeof score.horizon_days === 'number' ? score.horizon_days : null,
    forecast_reliability: RELIABILITIES.includes(score.forecast_reliability as ForecastReliability)
      ? (score.forecast_reliability as ForecastReliability)
      : null,
    conditions: buildConditions(score.conditions),
    cloud_layer_viz: score.cloud_layer_viz
      ? {
          summit_altitude: score.cloud_layer_viz.summit_altitude,
          cloud_base: score.cloud_layer_viz.cloud_base,
          pressure_levels: normalizePressureLevels(score.cloud_layer_viz.pressure_levels),
        }
      : null,
  };
}

export function localizeScoreResponse(score: ScoreResponse): ScoreResponse {
  return {
    ...score,
    label: translateLabel(score, score.verdict),
    context_message: translateContext(score),
  };
}

function buildCloudLayerViz(
  summit_altitude: number,
  cloud_base: number | null,
  pressure_levels: ScoreCloudLayerViz['pressure_levels'],
): ScoreCloudLayerViz {
  return {
    summit_altitude,
    cloud_base,
    pressure_levels: normalizePressureLevels(pressure_levels),
  };
}

/** Score "high" — conditions optimales de mer de nuage */
export const MOCK_SCORE_HIGH: ScoreResponse = normalizeScoreResponse({
  score: 84,
  verdict: 'high',
  label_code: 'score.label.high',
  cloud_base: 1200,
  peak_name: 'Croix de Chamrousse',
  peak_altitude: 2257,
  peak_region: 'Massif de Belledonne',
  peak_slug: 'croix-de-chamrousse',
  prediction_id: 'mock-prediction-high',
  context_message: null,
  context_code: 'score.context.high.summit_emerges',
  context_params: { layer_top_m: 2057, margin_m: 200 },
  optimal_window_start: '06:40',
  optimal_window_end: '08:15',
  sunrise: '07:02',
  stability_hours: 48,
  conditions: {
    cloud_base_score: 0.95,
    humidity_score: 0.88,
    wind_score: 0.82,
    inversion_score: 0.91,
    pressure_score: 0.86,
    cloud_base_m: 1200,
    humidity: 86,
    wind_speed: 7,
    inversion_delta: 4.8,
    inversion_present: true,
    pressure_hpa: 1028,
    layer_top_m: 2057,
    valley_inversion_c: 4.8,
  },
  cloud_layer_viz: buildCloudLayerViz(2257, 1200, [
    { pressure_hpa: 925, altitude_m: 730, relative_humidity: 92, temperature_c: 8.3 },
    { pressure_hpa: 850, altitude_m: 1460, relative_humidity: 95, temperature_c: 10.6 },
    { pressure_hpa: 700, altitude_m: 3010, relative_humidity: 64, temperature_c: 2.1 },
  ]),
});

/** Score "medium" — conditions incertaines */
export const MOCK_SCORE_MEDIUM: ScoreResponse = normalizeScoreResponse({
  score: 54,
  verdict: 'medium',
  label_code: 'score.label.medium',
  cloud_base: 1800,
  peak_name: 'Grand Veymont',
  peak_altitude: 2341,
  peak_region: 'Massif du Vercors',
  peak_slug: 'grand-veymont',
  prediction_id: 'mock-prediction-medium',
  context_message: null,
  optimal_window_start: '07:10',
  optimal_window_end: '09:00',
  sunrise: '07:08',
  stability_hours: 18,
  conditions: {
    cloud_base_score: 0.6,
    humidity_score: 0.55,
    wind_score: 0.7,
    inversion_score: 0.4,
    pressure_score: 0.58,
    cloud_base_m: 1800,
    humidity: 74,
    wind_speed: 12,
    inversion_delta: 0.7,
    inversion_present: false,
    pressure_hpa: 1018,
  },
  cloud_layer_viz: buildCloudLayerViz(2341, 1800, [
    { pressure_hpa: 925, altitude_m: 730, relative_humidity: 79, temperature_c: 6.8 },
    { pressure_hpa: 850, altitude_m: 1460, relative_humidity: 83, temperature_c: 4.9 },
    { pressure_hpa: 700, altitude_m: 3010, relative_humidity: 56, temperature_c: -0.8 },
  ]),
});

/** Score "low" — pas de nuages */
export const MOCK_SCORE_LOW: ScoreResponse = normalizeScoreResponse({
  score: 22,
  verdict: 'low',
  label_code: 'score.label.low',
  cloud_base: 3200,
  peak_name: 'Mont Blanc',
  peak_altitude: 4808,
  peak_region: 'Massif du Mont-Blanc',
  peak_slug: 'mont-blanc',
  prediction_id: 'mock-prediction-low',
  context_code: 'score.context.low.sunny_clear',
  context_params: { clear_sky_altitude_m: 2400 },
  optimal_window_start: null,
  optimal_window_end: null,
  sunrise: '07:06',
  stability_hours: 8,
  conditions: {
    cloud_base_score: 0.1,
    humidity_score: 0.3,
    wind_score: 0.2,
    inversion_score: 0.15,
    pressure_score: 0.28,
    cloud_base_m: 3200,
    humidity: 58,
    wind_speed: 24,
    inversion_delta: -1.2,
    inversion_present: false,
    pressure_hpa: 1008,
  },
  cloud_layer_viz: buildCloudLayerViz(4808, 3200, [
    { pressure_hpa: 925, altitude_m: 730, relative_humidity: 61, temperature_c: 5.4 },
    { pressure_hpa: 850, altitude_m: 1460, relative_humidity: 55, temperature_c: 1.9 },
    { pressure_hpa: 700, altitude_m: 3010, relative_humidity: 41, temperature_c: -5.1 },
  ]),
});

/** Horizon d'un mock, comme le serveur : `trend` au-delà de J+2 (`EXPO_PUBLIC_MOCK_API`). */
export function withMockHorizon(score: ScoreResponse, date: string, today: string = getTodayISO()): ScoreResponse {
  const days = Math.round((parseISODate(date).getTime() - parseISODate(today).getTime()) / 86_400_000);
  return {
    ...score,
    horizon_days: days,
    forecast_reliability: days > MOCK_FULL_RELIABILITY_MAX_DAYS ? 'trend' : 'full',
  };
}

/** Map peak_id → score mock (utilise high par défaut) */
export function getMockScore(peak_id: string): ScoreResponse {
  if (peak_id === 'peak-mont-blanc') return MOCK_SCORE_LOW;
  if (peak_id === 'peak-grand-veymont') return MOCK_SCORE_MEDIUM;
  return MOCK_SCORE_HIGH;
}
