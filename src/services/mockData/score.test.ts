import {
  getMockScore,
  MOCK_SCORE_HIGH,
  MOCK_SCORE_LOW,
  MOCK_SCORE_MEDIUM,
  localizeScoreResponse,
  normalizeScoreResponse,
  withMockHorizon,
} from '@/services/mockData/score';

function mockDefaultTranslate(key: string, params?: Record<string, string | number>): string {
  const map: Record<string, string> = {
    'score.label.high': 'Élevée',
    'score.label.medium': 'Moyenne',
    'score.label.low': 'Faible',
    'score.label.none': 'Pas de nuages',
    'score.context.low.sunny_clear': `Pas de nuages, ciel parfaitement dégagé au-dessus de ${params?.clear_sky_altitude_m} m ☀️`,
  };
  return map[key] ?? key;
}

let mockTranslateImpl = mockDefaultTranslate;

jest.mock('@/utils/i18n', () => ({
  t: (key: string, params?: Record<string, string | number>) =>
    (typeof mockTranslateImpl === 'function' ? mockTranslateImpl : mockDefaultTranslate)(key, params),
}));

describe('mockData/score', () => {
  beforeEach(() => {
    mockTranslateImpl = mockDefaultTranslate;
  });

  it('expose les champs 3.5 riches sur le score high', () => {
    expect(MOCK_SCORE_HIGH.label_code).toBe('score.label.high');
    expect(MOCK_SCORE_HIGH.label).toBe('Élevée');
    expect(MOCK_SCORE_HIGH.peak_slug).toBe('croix-de-chamrousse');
    expect(MOCK_SCORE_HIGH.optimal_window_start).toBe('06:40');
    expect(MOCK_SCORE_HIGH.sunrise).toBe('07:02');
    expect(MOCK_SCORE_HIGH.stability_hours).toBe(48);
    expect(MOCK_SCORE_HIGH.conditions.humidity).toBe(86);
    expect(MOCK_SCORE_HIGH.cloud_layer_viz?.pressure_levels).toHaveLength(3);
  });

  it('utilise high.summit_emerges et les nouvelles conditions 11.4 sur le mock high', () => {
    expect(MOCK_SCORE_HIGH.context_code).toBe('score.context.high.summit_emerges');
    expect(MOCK_SCORE_HIGH.context_params).toEqual({ layer_top_m: 2057, margin_m: 200 });
    expect(MOCK_SCORE_HIGH.conditions.layer_top_m).toBe(2057);
    expect(MOCK_SCORE_HIGH.conditions.valley_inversion_c).toBe(4.8);
    expect(MOCK_SCORE_LOW.conditions.layer_top_m).toBeNull();
  });

  it('expose un message contextuel sur le score low', () => {
    expect(MOCK_SCORE_LOW.context_code).toBe('score.context.low.sunny_clear');
    expect(MOCK_SCORE_LOW.context_message).toContain('Pas de nuages');
  });

  it('retourne le score low pour Mont Blanc', () => {
    expect(getMockScore('peak-mont-blanc')).toEqual(MOCK_SCORE_LOW);
  });

  it('retourne le score medium pour Grand Veymont', () => {
    expect(getMockScore('peak-grand-veymont')).toEqual(MOCK_SCORE_MEDIUM);
  });

  it('retourne le score high par défaut', () => {
    expect(getMockScore('peak-other')).toEqual(MOCK_SCORE_HIGH);
  });

  it('retourne le libellé par défaut quand aucune traduction nest disponible', () => {
    mockTranslateImpl = (key: string) => key;

    expect(
      normalizeScoreResponse({
        verdict: 'medium',
        label_code: 'score.label.custom_missing',
        score: 51,
        cloud_base: 1800,
        peak_name: 'Test',
        peak_altitude: 1234,
        conditions: {
          cloud_base_score: 0,
          humidity_score: 0,
          wind_score: 0,
          inversion_score: 0,
        },
      }).label,
    ).toBe('Moyenne');

    expect(localizeScoreResponse(MOCK_SCORE_MEDIUM).label).toBe('Moyenne');
  });

  it('conserve cloud_base null au lieu de le remplacer par une valeur par défaut', () => {
    const result = normalizeScoreResponse({
      score: 0,
      verdict: 'none',
      cloud_base: null,
      peak_name: 'Test',
      peak_altitude: 1200,
      conditions: { cloud_base_score: 0, humidity_score: 0.1, wind_score: 0.5, inversion_score: 0 },
      cloud_layer_viz: { summit_altitude: 1200, cloud_base: null, pressure_levels: [] },
    });

    expect(result.cloud_base).toBeNull();
    expect(result.cloud_layer_viz?.cloud_base).toBeNull();
  });

  it("conserve l'horizon et la fiabilité, et met null sur une valeur inconnue (story 12.6)", () => {
    const base = { ...MOCK_SCORE_HIGH };
    expect(normalizeScoreResponse({ ...base, horizon_days: 3, forecast_reliability: 'trend' })).toMatchObject({
      horizon_days: 3,
      forecast_reliability: 'trend',
    });
    const odd = normalizeScoreResponse({
      ...base,
      horizon_days: '3',
      forecast_reliability: 'uncertain',
    } as unknown as Parameters<typeof normalizeScoreResponse>[0]);
    expect(odd.horizon_days).toBeNull();
    expect(odd.forecast_reliability).toBeNull();
  });

  it('withMockHorizon applique la limite J+2 du serveur', () => {
    const today = '2026-03-23';
    expect(withMockHorizon(MOCK_SCORE_HIGH, '2026-03-23', today)).toMatchObject({
      horizon_days: 0,
      forecast_reliability: 'full',
    });
    expect(withMockHorizon(MOCK_SCORE_HIGH, '2026-03-25', today)).toMatchObject({
      horizon_days: 2,
      forecast_reliability: 'full',
    });
    expect(withMockHorizon(MOCK_SCORE_HIGH, '2026-03-26', today)).toMatchObject({
      horizon_days: 3,
      forecast_reliability: 'trend',
      verdict: MOCK_SCORE_HIGH.verdict,
      score: MOCK_SCORE_HIGH.score,
    });
  });

  it('withMockHorizon compte en jours calendaires au changement d\'heure', () => {
    expect(withMockHorizon(MOCK_SCORE_LOW, '2026-03-30', '2026-03-27').horizon_days).toBe(3);
  });

  it('refuse un payload sans score, sans verdict valide ou sans cloud_base', () => {
    const base = {
      score: 10,
      verdict: 'low',
      cloud_base: 1000,
      peak_name: 'Test',
      peak_altitude: 1200,
      conditions: { cloud_base_score: 0, humidity_score: 0, wind_score: 0, inversion_score: 0 },
    };
    const bad = (patch: Record<string, unknown>) =>
      normalizeScoreResponse({ ...base, ...patch } as unknown as Parameters<typeof normalizeScoreResponse>[0]);

    expect(() => bad({ score: undefined })).toThrow('Réponse score invalide');
    expect(() => bad({ verdict: 'unknown' })).toThrow('Réponse score invalide');
    expect(() => bad({ cloud_base: undefined })).toThrow('Réponse score invalide');
    expect(() => bad({ conditions: undefined })).toThrow('Réponse score invalide');
    expect(() => bad({ peak_name: undefined })).toThrow('Réponse score invalide');
    expect(() => bad({ peak_altitude: undefined })).toThrow('Réponse score invalide');
    expect(() => bad({})).not.toThrow();
  });
});
