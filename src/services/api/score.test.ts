import { fetchScore, fetchWeekScores } from '@/services/api/score';
import { MOCK_SCORE_HIGH, MOCK_SCORE_LOW } from '@/services/mockData/score';

jest.mock('@/utils/i18n', () => ({
  t: (key: string, params?: Record<string, string | number>) => {
    const map: Record<string, string> = {
      'score.label.high': 'Élevée',
      'score.label.medium': 'Moyenne',
      'score.label.low': 'Faible',
      'score.label.none': 'Pas de nuages',
      'score.context.high.summit_emerges': `Le sommet dépasse la couche d'environ ${params?.margin_m} m.`,
    };
    return map[key] ?? key;
  },
}));

const mockDevConfigState = { MOCK_API: false, DEBUG: false };
const mockApiFetch = jest.fn();
const mockDelay = jest.fn((_ms: number) => Promise.resolve());
const WEEK_DATES = ['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29'];
const WEEK_HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22];

jest.mock('@/constants/devConfig', () => ({
  get MOCK_API() { return mockDevConfigState.MOCK_API; },
  get DEBUG() { return mockDevConfigState.DEBUG; },
}));

jest.mock('@/services/fetchService', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  _delay: (ms: number) => mockDelay(ms),
}));

function makeWeekPayload(): { by_date: Record<string, Record<number, typeof MOCK_SCORE_HIGH>> } {
  return {
    by_date: Object.fromEntries(
      WEEK_DATES.map((date) => [date, Object.fromEntries(WEEK_HOURS.map((hour) => [hour, MOCK_SCORE_HIGH]))]),
    ),
  };
}

describe('api/score', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDevConfigState.MOCK_API = false;
    mockDevConfigState.DEBUG = false;
  });

  it('appelle /api/v1/score avec les paramètres attendus', async () => {
    mockApiFetch.mockResolvedValueOnce(MOCK_SCORE_HIGH);

    const result = await fetchScore('token-123', 'peak-1', '2026-03-23', 8);

    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/score', 'token-123', {
      peak_id: 'peak-1',
      date: '2026-03-23',
      hour: '8',
    });
    expect(result).toEqual(MOCK_SCORE_HIGH);
  });

  it('utilise l’heure par défaut à 6', async () => {
    mockApiFetch.mockResolvedValueOnce(MOCK_SCORE_HIGH);

    await fetchScore('token-123', 'peak-1', '2026-03-23');

    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/score', 'token-123', {
      peak_id: 'peak-1',
      date: '2026-03-23',
      hour: '6',
    });
  });

  it('calls the weekly endpoint once and normalizes every returned score', async () => {
    mockApiFetch.mockResolvedValueOnce(makeWeekPayload());

    const result = await fetchWeekScores('token-123', 'peak-1', '2026-03-23');

    expect(mockApiFetch).toHaveBeenCalledTimes(1);
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/score/week', 'token-123', {
      peak_id: 'peak-1',
      start_date: '2026-03-23',
    });
    expect(result.byDate['2026-03-23'][6]).toMatchObject({
      score: MOCK_SCORE_HIGH.score,
      prediction_id: MOCK_SCORE_HIGH.prediction_id,
    });
    expect(Object.keys(result.byDate)).toHaveLength(7);
  });

  it('rejects an incomplete weekly payload instead of fabricating forecast cells', async () => {
    mockApiFetch.mockResolvedValueOnce({ by_date: { '2026-03-23': { 6: MOCK_SCORE_HIGH } } });

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire incomplète');
  });

  it('rejects a weekly payload containing an out-of-range date', async () => {
    const payload = makeWeekPayload();
    delete payload.by_date['2026-03-29'];
    payload.by_date['2026-04-02'] = Object.fromEntries(WEEK_HOURS.map((hour) => [hour, MOCK_SCORE_HIGH]));
    mockApiFetch.mockResolvedValueOnce(payload);

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire invalide');
  });

  it('rejects a non-object day or hour instead of normalizing it', async () => {
    mockApiFetch.mockResolvedValueOnce({ by_date: null });

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire invalide');

    const dayPayload = makeWeekPayload() as { by_date: Record<string, unknown> };
    dayPayload.by_date['2026-03-23'] = null;
    mockApiFetch.mockResolvedValueOnce(dayPayload);

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire incomplète');

    const hourPayload = makeWeekPayload() as { by_date: Record<string, Record<string, unknown>> };
    hourPayload.by_date['2026-03-23']['6'] = 'not-a-score';
    mockApiFetch.mockResolvedValueOnce(hourPayload);

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire incomplète');
  });

  it('rejects an out-of-range hour', async () => {
    const payload = makeWeekPayload() as { by_date: Record<string, Record<string, unknown>> };
    payload.by_date['2026-03-23']['7'] = MOCK_SCORE_HIGH;
    mockApiFetch.mockResolvedValueOnce(payload);

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire invalide');
  });

  it('rejects a missing expected hour', async () => {
    const payload = makeWeekPayload();
    delete payload.by_date['2026-03-23'][6];
    mockApiFetch.mockResolvedValueOnce(payload);

    await expect(fetchWeekScores('token-123', 'peak-1', '2026-03-23')).rejects.toThrow('Réponse hebdomadaire incomplète');
  });

  it('returns a complete mock batch without calling the API', async () => {
    mockDevConfigState.MOCK_API = true;
    mockDevConfigState.DEBUG = true;
    const debugSpy = jest.spyOn(console, 'debug').mockImplementation(() => undefined);

    const result = await fetchWeekScores('token-123', 'peak-mont-blanc', '2026-03-23');

    expect(mockDelay).toHaveBeenCalledWith(400);
    expect(mockApiFetch).not.toHaveBeenCalled();
    expect(debugSpy).toHaveBeenCalledWith('[api/score] MOCK fetchWeekScores', {
      peakId: 'peak-mont-blanc',
      startDate: '2026-03-23',
    });
    expect(Object.keys(result.byDate)).toHaveLength(7);
    expect(Object.keys(result.byDate['2026-03-23'])).toHaveLength(9);
    expect(result.byDate['2026-03-23'][6]).toMatchObject({
      ...MOCK_SCORE_LOW,
      horizon_days: expect.any(Number),
      forecast_reliability: expect.any(String),
    });
    debugSpy.mockRestore();
  });

  it('selects the higher score then the tie-break hour in a weekly batch', async () => {
    const payload = makeWeekPayload();
    for (const date of WEEK_DATES) {
      payload.by_date[date][6] = { ...MOCK_SCORE_HIGH, score: 0 };
      payload.by_date[date][8] = { ...MOCK_SCORE_HIGH, score: 0 };
      payload.by_date[date][10] = { ...MOCK_SCORE_HIGH, score: 90 };
      payload.by_date[date][14] = { ...MOCK_SCORE_HIGH, score: 90 };
    }
    mockApiFetch.mockResolvedValueOnce(payload);

    const result = await fetchWeekScores('token-123', 'peak-1', '2026-03-23');

    expect(result.bestByDate['2026-03-23']).toMatchObject({ score: 90, hour: 14 });
  });

  it('retourne le score mock en mode MOCK_API', async () => {
    mockDevConfigState.MOCK_API = true;

    await expect(fetchScore('token-123', 'peak-mont-blanc', '2026-03-23')).resolves.toEqual({
      ...MOCK_SCORE_LOW,
      horizon_days: expect.any(Number),
      forecast_reliability: 'full',
    });
    expect(mockDelay).toHaveBeenCalledWith(400);
    expect(mockApiFetch).not.toHaveBeenCalled();
  });

  it('normalise un payload backend ancien avec les champs 3.5 manquants', async () => {
    mockApiFetch.mockResolvedValueOnce({
      score: 61,
      verdict: 'medium',
      cloud_base: 1800,
      peak_name: 'Grand Veymont',
      peak_altitude: 2341,
      conditions: {
        cloud_base_score: 0.6,
        humidity_score: 0.55,
        wind_score: 0.7,
        inversion_score: 0.4,
        pressure_score: 0.58,
      },
    });

    const result = await fetchScore('token-123', 'peak-grand-veymont', '2026-03-23');

    expect(result).toMatchObject({
      label: 'Moyenne',
      label_code: null,
      peak_region: null,
      optimal_window_start: null,
      optimal_window_end: null,
      sunrise: null,
      stability_hours: null,
      conditions: {
        cloud_base_score: 0.6,
        humidity: null,
        wind_speed: null,
        inversion_delta: null,
        inversion_present: null,
        pressure_hpa: null,
      },
      cloud_layer_viz: null,
    });
  });

  it('normalise le payload backend 3.5 enrichi', async () => {
    mockApiFetch.mockResolvedValueOnce({
      score: 84,
      verdict: 'high',
      label_code: 'score.label.high',
      cloud_base: 1200,
      peak_name: 'Croix de Chamrousse',
      peak_altitude: 2257,
      peak_region: 'Massif de Belledonne',
      peak_slug: 'croix-de-chamrousse',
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
        humidity_pct: 86,
        wind_speed_kmh: 7,
        inversion_delta_c: 4.8,
        inversion_detected: true,
        pressure_hpa: 1028,
        cloud_cover_low_pct: 74,
      },
      cloud_layer_viz: {
        summit_altitude: 2257,
        cloud_base: 1200,
        pressure_levels: [
          {
            pressure_hpa: 925,
            altitude_m: 730,
            relative_humidity: 92,
            temperature_c: 8.3,
            dew_point_spread: 1.2,
          },
        ],
      },
    });

    const result = await fetchScore('token-123', 'peak-1', '2026-03-23');

    expect(result).toMatchObject({
      label: 'Élevée',
      label_code: 'score.label.high',
      peak_slug: 'croix-de-chamrousse',
      peak_region: 'Massif de Belledonne',
      context_message: "Le sommet dépasse la couche d'environ 200 m.",
      context_code: 'score.context.high.summit_emerges',
      optimal_window_start: '06:40',
      optimal_window_end: '08:15',
      sunrise: '07:02',
      stability_hours: 48,
      conditions: {
        humidity: 86,
        humidity_pct: 86,
        wind_speed: 7,
        wind_speed_kmh: 7,
        inversion_delta: 4.8,
        inversion_delta_c: 4.8,
        inversion_present: true,
        inversion_detected: true,
        cloud_cover_low_pct: 74,
      },
      cloud_layer_viz: {
        summit_altitude: 2257,
        cloud_base: 1200,
        pressure_levels: [
          {
            pressure_hpa: 925,
            altitude_m: 730,
            relative_humidity: 92,
            temperature_c: 8.3,
            dew_point_spread: 1.2,
          },
        ],
      },
    });
  });

  it('normalise une cloud layer sans niveaux explicites', async () => {
    mockApiFetch.mockResolvedValueOnce({
      score: 42,
      verdict: 'medium',
      cloud_base: 1500,
      peak_name: 'Test Peak',
      peak_altitude: 2200,
      peak_region: null,
      conditions: {
        cloud_base_score: 0.5,
        humidity_score: 0.5,
        wind_score: 0.5,
        inversion_score: 0.5,
      },
      cloud_layer_viz: {
        summit_altitude: 2200,
        cloud_base: 1500,
      },
    });

    const result = await fetchScore('token-123', 'peak-test', '2026-03-23');
    expect(result.cloud_layer_viz?.pressure_levels).toEqual([]);
  });

  it('rejette un payload score sans score ni verdict au lieu de fabriquer un faux 0 %', async () => {
    mockApiFetch.mockResolvedValueOnce({
      cloud_base: 0,
      peak_name: 'Sommet inconnu',
      peak_altitude: 0,
      peak_region: null,
    });

    await expect(fetchScore('token-123', 'peak-unknown', '2026-03-23')).rejects.toThrow('Réponse score invalide');
  });

  it('rejette un payload vide', async () => {
    mockApiFetch.mockResolvedValueOnce({});

    await expect(fetchScore('token-123', 'peak-unknown', '2026-03-23')).rejects.toThrow('Réponse score invalide');
  });

  it('rejette un payload dont cloud_base est absent (null est le seul « aucun niveau »)', async () => {
    mockApiFetch.mockResolvedValueOnce({
      score: 40,
      verdict: 'medium',
      peak_name: 'Test',
      peak_altitude: 1500,
      conditions: { cloud_base_score: 0.5, humidity_score: 0.5, wind_score: 0.5, inversion_score: 0.5 },
    });

    await expect(fetchScore('token-123', 'peak-test', '2026-03-23')).rejects.toThrow('Réponse score invalide');
  });

  it('conserve cloud_base null (aucun niveau saturé) sans le transformer en valeur', async () => {
    mockApiFetch.mockResolvedValueOnce({
      score: 0,
      verdict: 'none',
      context_code: 'score.context.none.clear_sky',
      cloud_base: null,
      peak_name: 'Test',
      peak_altitude: 1500,
      conditions: { cloud_base_score: 0, humidity_score: 0.2, wind_score: 0.5, inversion_score: 0, cloud_base_m: null },
      cloud_layer_viz: { summit_altitude: 1500, cloud_base: null, pressure_levels: [] },
    });

    const result = await fetchScore('token-123', 'peak-test', '2026-03-23');

    expect(result.cloud_base).toBeNull();
    expect(result.cloud_layer_viz?.cloud_base).toBeNull();
    expect(result.conditions.cloud_base_m).toBeNull();
  });

  it('propage le 503 WEATHER_UNAVAILABLE de /score sans fabriquer de score', async () => {
    const error = Object.assign(new Error('Données météo incomplètes'), { code: 'WEATHER_UNAVAILABLE' });
    mockApiFetch.mockRejectedValueOnce(error);

    await expect(fetchScore('token-123', 'peak-test', '2026-03-23')).rejects.toMatchObject({
      code: 'WEATHER_UNAVAILABLE',
    });
  });

  it('conserve une cellule horaire indisponible et l\'ignore dans le meilleur créneau', async () => {
    const payload = makeWeekPayload() as { by_date: Record<string, Record<number, unknown>> };
    const unavailable = {
      available: false,
      score: null,
      reason_code: 'score.unavailable.weather_incomplete',
      missing_field: 'cloud_cover_low',
    };
    payload.by_date['2026-03-23'][6] = unavailable;
    payload.by_date['2026-03-23'][8] = { ...MOCK_SCORE_HIGH, score: 30 };
    for (const hour of [10, 12, 14, 16, 18, 20, 22]) {
      payload.by_date['2026-03-23'][hour] = unavailable;
    }
    payload.by_date['2026-03-24'] = Object.fromEntries(WEEK_HOURS.map((hour) => [hour, unavailable]));
    mockApiFetch.mockResolvedValueOnce(payload);

    const result = await fetchWeekScores('token-123', 'peak-1', '2026-03-23');

    expect(result.byDate['2026-03-23'][6]).toEqual(unavailable);
    expect(result.byDate['2026-03-23'][8]).toMatchObject({ score: 30 });
    expect(result.bestByDate['2026-03-23']).toMatchObject({ score: 30, hour: 8 });
    // Un jour entier indisponible n'a pas de meilleur créneau (jamais 0 %).
    expect(result.bestByDate['2026-03-24']).toBeUndefined();
  });

  it('marque le meilleur créneau d\'un jour annoncé en tendance (story 12.6)', async () => {
    const payload = makeWeekPayload() as { by_date: Record<string, Record<number, unknown>> };
    for (const [index, date] of WEEK_DATES.entries()) {
      const reliability = index > 2 ? 'trend' : 'full';
      payload.by_date[date] = Object.fromEntries(
        WEEK_HOURS.map((hour) => [
          hour,
          { ...MOCK_SCORE_HIGH, horizon_days: index, forecast_reliability: reliability },
        ]),
      );
    }
    mockApiFetch.mockResolvedValueOnce(payload);

    const result = await fetchWeekScores('token-123', 'peak-1', '2026-03-23');

    expect(result.bestByDate['2026-03-25']).toMatchObject({ trend: false });
    expect(result.bestByDate['2026-03-26']).toMatchObject({ trend: true, verdict: MOCK_SCORE_HIGH.verdict });
    expect(result.byDate['2026-03-26'][8]).toMatchObject({ horizon_days: 3, forecast_reliability: 'trend' });
  });

  it('sans champ d\'horizon (ancien backend), aucun jour n\'est en tendance', async () => {
    mockApiFetch.mockResolvedValueOnce(makeWeekPayload());

    const result = await fetchWeekScores('token-123', 'peak-1', '2026-03-23');

    expect(Object.values(result.bestByDate).every((day) => day.trend === false)).toBe(true);
  });

  it('le mock semaine passe en tendance à partir de J+3', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-23T10:00:00Z'));
    mockDevConfigState.MOCK_API = true;

    try {
      const result = await fetchWeekScores('token-123', 'peak-mont-blanc', '2026-03-23');

      expect(result.byDate['2026-03-25'][6]).toMatchObject({ horizon_days: 2, forecast_reliability: 'full' });
      expect(result.byDate['2026-03-26'][6]).toMatchObject({ horizon_days: 3, forecast_reliability: 'trend' });
      expect(result.bestByDate['2026-03-25']?.trend).toBe(false);
      expect(result.bestByDate['2026-03-29']?.trend).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('log le fetch mock en mode debug', async () => {
    const consoleSpy = jest.spyOn(console, 'debug').mockImplementation(() => {});
    mockDevConfigState.MOCK_API = true;
    mockDevConfigState.DEBUG = true;

    await fetchScore('token-123', 'peak-1', '2026-03-23', 7);

    expect(consoleSpy).toHaveBeenCalledWith('[api/score] MOCK fetchScore', {
      peak_id: 'peak-1',
      date: '2026-03-23',
      hour: 7,
    });
    consoleSpy.mockRestore();
  });
});
