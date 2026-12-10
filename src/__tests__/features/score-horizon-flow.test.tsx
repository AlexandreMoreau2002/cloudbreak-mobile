/**
 * Feature test — affichage selon l'horizon (story 12.6).
 *
 * Chaîne réelle : apiFetch (seul mocké) → fetchWeekScores → useWeekData → ScoreCard et
 * WeekStrip. Le serveur marque `forecast_reliability: "trend"` au-delà de J+2 : la carte
 * garde le verdict et ajoute la ligne « Tendance », la semaine préfixe le score par « ~ ».
 */
import React from 'react';
import { Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { render, screen } from '@testing-library/react-native';

import i18n from '@/utils/i18n';
import { addDays, getTodayISO } from '@/utils/dateUtils';
import { useWeekData } from '@/hooks/useWeekData';
import { WeekStrip } from '@/components/week-strip';
import { ScoreCard } from '@/components/score-card';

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
jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({
    scheme: 'light',
    colors: {
      background: '#EFE8DC',
      surface: '#F7F5F1',
      border: '#E9E4DA',
      accent: '#B28C6E',
      accentSecondary: '#D2BA9C',
      textPrimary: '#1A1A1A',
      textSecondary: '#5E5E5E',
      textDisabled: '#A0A0A0',
    },
  }),
}));

const TODAY = getTodayISO();
const HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22];

function makeCell(horizon: number) {
  return {
    available: true,
    score: 72,
    verdict: 'high',
    label_code: 'score.label.high',
    context_code: null,
    context_params: {},
    cloud_base: 1200,
    peak_slug: 'mont-test',
    prediction_id: `p-${horizon}`,
    stability_hours: 12,
    horizon_days: horizon,
    forecast_reliability: horizon > 2 ? 'trend' : 'full',
    conditions: {
      cloud_base_score: 0.9,
      humidity_score: 0.8,
      wind_score: 0.7,
      inversion_score: 0.6,
    },
    cloud_layer_viz: { summit_altitude: 2000, cloud_base: 1200, pressure_levels: [] },
    peak_name: 'Mont Test',
    peak_altitude: 2000,
  };
}

function weekPayload() {
  const by_date: Record<string, Record<number, unknown>> = {};
  for (let i = 0; i < 7; i += 1) {
    by_date[addDays(TODAY, i)] = Object.fromEntries(HOURS.map((h) => [h, makeCell(i)]));
  }
  return { by_date };
}

function Harness({ offset }: { offset: number }) {
  const { data } = useWeekData('peak-1', 'token');
  const date = addDays(TODAY, offset);
  const cell = data?.byDate[date]?.[6];
  if (!cell) return <Text>loading</Text>;
  return (
    <View>
      <ScoreCard score={cell} date={date} selectedHour={6} onSelectHour={() => {}} />
      <WeekStrip selectedDate={date} onSelectDate={() => {}} dayScores={data.bestByDate} />
    </View>
  );
}

describe('feature — affichage selon l\'horizon 12.6', () => {
  const initialLocale = i18n.locale;

  beforeAll(() => {
    i18n.locale = 'fr';
  });

  afterAll(() => {
    i18n.locale = initialLocale;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  });

  it('J+2 : verdict sans ligne tendance', async () => {
    mockApiFetch.mockResolvedValueOnce(weekPayload());

    render(<Harness offset={2} />);

    expect(await screen.findByTestId('score-card')).toBeTruthy();
    expect(screen.queryByTestId('trend-notice')).toBeNull();
    expect(screen.getByText('ÉLEVÉE')).toBeTruthy();
  });

  it('J+3 : même verdict, ligne « Tendance à 3 jours » et jours lointains en « ~ »', async () => {
    mockApiFetch.mockResolvedValueOnce(weekPayload());

    render(<Harness offset={3} />);

    expect(await screen.findByTestId('trend-notice')).toBeTruthy();
    expect(screen.getByText(/Tendance à 3 jours/)).toBeTruthy();
    expect(screen.getByText('ÉLEVÉE')).toBeTruthy();
    // Semaine : J0 à J+2 sans « ~ », J+3 à J+6 avec.
    expect(screen.getAllByText('72%')).toHaveLength(3);
    expect(screen.getAllByText('~72%')).toHaveLength(4);
  });
});
