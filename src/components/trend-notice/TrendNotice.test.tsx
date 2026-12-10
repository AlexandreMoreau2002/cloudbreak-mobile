import { render, screen } from '@testing-library/react-native';
import { TrendNotice } from '@/components/trend-notice';

let mockScheme: 'light' | 'dark' = 'light';

jest.mock('@/utils/i18n', () => ({
  t: (key: string, params?: Record<string, number>) => {
    if (key === 'score.trend.notice') return `Tendance à ${params?.days} jours`;
    if (key === 'score.trend.noticeGeneric') return 'Tendance';
    return key;
  },
}));

jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ scheme: mockScheme }),
}));

jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ locale: 'fr', toggleLocale: jest.fn() }),
}));

describe('TrendNotice', () => {
  beforeEach(() => {
    mockScheme = 'light';
  });

  it("annonce l'horizon en jours quand il est connu", () => {
    render(<TrendNotice days={4} />);
    expect(screen.getByTestId('trend-notice')).toBeTruthy();
    expect(screen.getByText('Tendance à 4 jours')).toBeTruthy();
  });

  it("utilise le texte générique quand l'horizon manque", () => {
    render(<TrendNotice days={null} />);
    expect(screen.getByText('Tendance')).toBeTruthy();
  });

  it('reste lisible en thème sombre', () => {
    mockScheme = 'dark';
    render(<TrendNotice />);
    expect(screen.getByText('Tendance')).toBeTruthy();
  });
});
