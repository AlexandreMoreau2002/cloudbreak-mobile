/**
 * Feature test — nouveau contrat du score (story 11.2).
 *
 * Chaîne réelle : apiFetch (seul mocké) → fetchWeekScores / fetchScore → useWeekData /
 * useScore → ScoreCard. Vérifie qu'une donnée météo absente n'est jamais présentée
 * comme un 0 % ni comme un ciel dégagé.
 */
import React from 'react';
import { Text } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { render, renderHook, screen, waitFor } from '@testing-library/react-native';

import { addDays, getTodayISO } from '@/utils/dateUtils';
import { useScore } from '@/hooks/useScore';
import { useWeekData } from '@/hooks/useWeekData';
import { ScoreCard } from '@/components/score-card';
import { isUnavailableCell } from '@/services/mockData/types';

const mockApiFetch = jest.fn();

jest.mock('@/services/fetchService', () => ({
  ...jest.requireActual('@/services/fetchService'),
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));
jest.mock('@/services/analytics', () => ({ track: jest.fn() }));
jest.mock('@/constants/devConfig', () => ({ DEBUG: false, MOCK_API: false }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));
jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ locale: 'fr', toggleLocale: jest.fn() }),
}));
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ scheme: 'light' }) }));

const TODAY = getTodayISO();
const HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22];

const CONDITIONS = {
  cloud_base_score: 0,
  humidity_score: 0.2,
  wind_score: 0.8,
  inversion_score: 0,
  pressure_score: 0.5,
  cloud_base_m: null,
  humidity_pct: 40,
  wind_speed_kmh: 8,
  inversion_delta_c: -1,
  inversion_detected: false,
  pressure_hpa: 1020,
  cloud_cover_low_pct: 10,
};

function makeNone(contextCode: string, cloudBase: number | null) {
  return {
    available: true,
    score: 0,
    verdict: 'none',
    label_code: 'score.label.none',
    context_code: contextCode,
    context_params: {},
    cloud_base: cloudBase,
    peak_slug: 'mont-test',
    prediction_id: 'p-1',
    stability_hours: 12,
    conditions: { ...CONDITIONS, cloud_base_m: cloudBase },
    cloud_layer_viz: { summit_altitude: 1500, cloud_base: cloudBase, pressure_levels: [] },
    peak_name: 'Mont Test',
    peak_altitude: 1500,
  };
}

const UNAVAILABLE = {
  available: false,
  score: null,
  reason_code: 'score.unavailable.weather_incomplete',
  missing_field: 'cloud_cover_low',
};

function weekPayload(overrides: Record<number, unknown>) {
  const by_date: Record<string, Record<number, unknown>> = {};
  for (let i = 0; i < 7; i += 1) {
    by_date[addDays(TODAY, i)] = Object.fromEntries(HOURS.map((h) => [h, overrides[h] ?? UNAVAILABLE]));
  }
  return { by_date };
}

function Harness({ hour }: { hour: number }) {
  const { data } = useWeekData('peak-1', 'token');
  const cell = data?.byDate[TODAY]?.[hour];
  if (!cell) return <Text>loading</Text>;
  return <ScoreCard score={cell} date={TODAY} selectedHour={hour} onSelectHour={() => {}} />;
}

describe('feature — contrat du score 11.2', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  });

  it('semaine avec une cellule indisponible : « — » sans score, jamais exclue à tort du meilleur créneau', async () => {
    mockApiFetch.mockResolvedValueOnce(
      weekPayload({ 8: { ...makeNone('score.context.none.clear_sky', null), score: 0 } }),
    );

    const { result } = renderHook(() => useWeekData('peak-1', 'token'));
    await waitFor(() => expect(result.current.data).not.toBeNull());

    const day = result.current.data!.byDate[TODAY];
    expect(isUnavailableCell(day[6])).toBe(true);
    expect(isUnavailableCell(day[8])).toBe(false);
    // Seule l'heure disponible entre dans le meilleur créneau, même à 0 %.
    expect(result.current.data!.bestByDate[TODAY]).toMatchObject({ hour: 8, score: 0 });
  });

  it('une cellule indisponible affiche « — » sans pourcentage, sans libellé ni soleil', async () => {
    mockApiFetch.mockResolvedValueOnce(weekPayload({}));

    render(<Harness hour={6} />);

    expect(await screen.findByTestId('score-unavailable-dash')).toBeTruthy();
    expect(screen.queryByText('%')).toBeNull();
    expect(screen.queryByText(/pas de nuages/i)).toBeNull();
    expect(screen.queryByTestId('cloud-layer-viz-sunny')).toBeNull();
  });

  it('none.clear_sky affiche le soleil', async () => {
    mockApiFetch.mockResolvedValueOnce(weekPayload({ 6: makeNone('score.context.none.clear_sky', null) }));

    render(<Harness hour={6} />);

    expect(await screen.findByTestId('cloud-layer-viz-sunny')).toBeTruthy();
  });

  it('none.overcast_summit n\'affiche pas de soleil, même avec une base nuageuse numérique', async () => {
    mockApiFetch.mockResolvedValueOnce(weekPayload({ 6: makeNone('score.context.none.overcast_summit', 1600) }));

    render(<Harness hour={6} />);

    expect(await screen.findByTestId('score-card')).toBeTruthy();
    expect(screen.queryByTestId('cloud-layer-viz-sunny')).toBeNull();
    expect(screen.queryByText(/pas de nuages/i)).toBeNull();
  });

  it('none.overcast_summit avec cloud_base null n\'affiche pas non plus de soleil', async () => {
    mockApiFetch.mockResolvedValueOnce(weekPayload({ 6: makeNone('score.context.none.overcast_summit', null) }));

    render(<Harness hour={6} />);

    expect(await screen.findByTestId('score-card')).toBeTruthy();
    expect(screen.queryByTestId('cloud-layer-viz-sunny')).toBeNull();
  });

  it('503 WEATHER_UNAVAILABLE sur /score : état erreur, aucune donnée ni faux 0 %', async () => {
    mockApiFetch.mockRejectedValueOnce(
      Object.assign(new Error('Données météo incomplètes'), { code: 'WEATHER_UNAVAILABLE', httpStatus: 503 }),
    );

    const { result } = renderHook(() => useScore('peak-1', TODAY, 6, 'token'));

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('WEATHER_UNAVAILABLE');
    expect(result.current.data).toBeUndefined();
  });
});
