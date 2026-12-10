/**
 * ScoreCard — affiche le score mer de nuage pour un sommet.
 *
 * Props :
 *   score          ScoreResponse — données du score
 *   date           string        — ISO 8601 (ex: "2026-03-23")
 *   selectedHour   number?       — heure sélectionnée (affiche les chips si fourni)
 *   onSelectHour   function?     — callback sélection d'heure (affiche les chips si fourni)
 *   onHelp         function?     — ouvre « Pourquoi ce score ? » (affiche le bouton ? si fourni)
 */
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import i18n from '@/utils/i18n';
import { Colors } from '@/constants/colors';
import { track } from '@/services/analytics';
import { useTheme } from '@/contexts/ThemeContext';
import { Typography } from '@/constants/typography';
import { Radius, Spacing } from '@/constants/spacing';
import { useLanguage } from '@/contexts/LanguageContext';
import { TrendNotice } from '@/components/trend-notice';
import { CloudLayerViz } from '@/components/cloud-layer-viz';
import { isClearSky, isOvercastSummit } from '@/constants/scoreReasons';
import { isTrendForecast, isUnavailableCell } from '@/services/mockData/types';
import type { ScoreResponse, WeekScoreCell } from '@/services/mockData/types';
import type { CloudLayerVizVariant } from '@/components/cloud-layer-viz/types';

const HOUR_OPTIONS = [6, 8, 10, 12, 14, 16, 18, 20, 22];

interface ScoreCardProps {
  /** Cellule indisponible : la carte n'affiche qu'un « — » discret, sans texte ni score. */
  score: WeekScoreCell;
  date: string;
  contextMessage?: string | null;
  selectedHour?: number;
  onSelectHour?: (hour: number) => void;
  onValidateTerrain?: () => void;
  onHelp?: () => void;
}

function getScoreColor(verdict: ScoreResponse['verdict']): string {
  return Colors.score[verdict];
}

function getLabelText(score: ScoreResponse, sunny: boolean): string {
  // Couche au niveau/au-dessus du sommet : jamais « Pas de nuages » ni soleil.
  if (isOvercastSummit(score)) return i18n.t('score.overcast').toUpperCase();
  if (score.label?.trim()) {
    return score.label.toUpperCase();
  }
  return getVerdictLabel(score.verdict, sunny);
}

function getVerdictLabel(verdict: ScoreResponse['verdict'], sunny: boolean): string {
  if (verdict === 'none' && sunny) return i18n.t('score.sunny').toUpperCase();
  const labelKey = `score.label.${verdict}`;
  const label = i18n.t(labelKey);
  if (typeof label === 'string' && label !== labelKey) {
    return label.toUpperCase();
  }

  const labels: Record<ScoreResponse['verdict'], string> = {
    none: i18n.t('score.none').toUpperCase(),
    high: i18n.t('score.high').toUpperCase(),
    medium: i18n.t('score.medium').toUpperCase(),
    low: i18n.t('score.low').toUpperCase(),
  };
  return labels[verdict];
}

function getCompactVizVariant(score: ScoreResponse): CloudLayerVizVariant {
  if (score.verdict === 'medium') return 'ridge';
  if (score.verdict === 'low') return 'minimal';
  return 'focus';
}

interface AvailableScoreCardProps extends ScoreCardProps {
  score: ScoreResponse;
}

function AvailableScoreCard({
  score,
  date,
  contextMessage,
  selectedHour,
  onSelectHour,
  onValidateTerrain,
  onHelp,
}: AvailableScoreCardProps) {
  useLanguage();
  const { scheme } = useTheme();
  const isDark = scheme === 'dark';
  // Soleil uniquement sur le code de raison `none.clear_sky` (jamais déduit de cloud_base).
  const isSunny = isClearSky(score);
  const verdictColor = getScoreColor(score.verdict);
  const pillBg = verdictColor + '2E'; // ~18% opacity hex
  const hasContextMessage = Boolean(contextMessage?.trim());
  const viz = score.cloud_layer_viz ?? {
    summit_altitude: score.peak_altitude,
    cloud_base: score.cloud_base,
    pressure_levels: [],
  };
  const cardBg = isDark ? Colors.dark.surface : Colors.light.surface;
  const cardBorder = isDark ? '#FFFFFF12' : Colors.light.border;
  const cardTextDim = isDark ? Colors.dark.textSecondary : Colors.light.textSecondary;
  const accentColor = isDark ? Colors.dark.accent : Colors.light.accent;
  const cardShadow = isDark ? '#000000' : '#A07D5D';
  const compactVizVariant = getCompactVizVariant(score);

  return (
    <View
      testID="score-card"
      style={[
        styles.card,
        {
          backgroundColor: cardBg,
          borderColor: cardBorder,
          shadowColor: cardShadow,
          shadowOpacity: isDark ? 0.18 : 0.12,
          shadowRadius: isDark ? 24 : 18,
        },
      ]}
    >
      {onValidateTerrain ? (
        <Pressable
          testID="validate-terrain-button"
          onPress={onValidateTerrain}
          style={[styles.validateTerrainButton, { backgroundColor: isDark ? '#FFFFFF14' : '#FFFFFFB5', borderColor: cardBorder }]}
        >
          <Text style={[styles.validateTerrainIcon, { color: cardTextDim }]}>✓</Text>
        </Pressable>
      ) : null}

      <View style={styles.topRow}>
        <View style={styles.heroColumn}>
          <View style={styles.scoreRow}>
            <Text style={[styles.scoreNumber, { color: verdictColor }]}>
              {score.score}
            </Text>
            <Text style={[styles.scorePercent, { color: verdictColor }]}>%</Text>
          </View>

          <View style={styles.pillRow}>
            <View style={[styles.pill, { backgroundColor: pillBg }]}>
              <Text style={[styles.pillText, { color: verdictColor }]}>
                {getLabelText(score, isSunny)}
              </Text>
            </View>
            {onHelp ? (
              <Pressable
                testID="score-why-button"
                onPress={onHelp}
                accessibilityRole="button"
                accessibilityLabel={i18n.t('scoreWhy.help')}
                hitSlop={14}
                style={[styles.helpButton, { borderColor: accentColor }]}
              >
                <Text style={[styles.helpText, { color: accentColor }]}>?</Text>
              </Pressable>
            ) : null}
          </View>

          {hasContextMessage ? (
            <Text style={[styles.contextMessageInline, { color: cardTextDim }]}>
              {contextMessage}
            </Text>
          ) : null}
        </View>

        <View style={styles.vizWrapper}>
          <CloudLayerViz
            viz={viz}
            compact
            variant={compactVizVariant}
            isSunny={isSunny}
            tone={isDark ? 'dark' : 'light'}
          />
        </View>
      </View>

      {isTrendForecast(score) ? <TrendNotice days={score.horizon_days} /> : null}

      {onSelectHour ? (
        <HourChips
          selectedHour={selectedHour}
          onSelectHour={onSelectHour}
          activeColor={verdictColor}
          verdict={score.verdict}
        />
      ) : null}

    </View>
  );
}

interface HourChipsProps {
  selectedHour?: number;
  onSelectHour: (hour: number) => void;
  activeColor: string;
  verdict?: ScoreResponse['verdict'];
}

function HourChips({ selectedHour, onSelectHour, activeColor, verdict }: HourChipsProps) {
  const { scheme } = useTheme();
  const isDark = scheme === 'dark';
  const cardTextDim = isDark ? Colors.dark.textSecondary : Colors.light.textSecondary;
  const chipBg = isDark ? '#FFFFFF0D' : '#FFFFFFB5';
  const chipBorder = isDark ? '#FFFFFF14' : '#DCCEBB';

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourRow}>
      {HOUR_OPTIONS.map((h) => {
        const isActive = h === selectedHour;
        return (
          <TouchableOpacity
            key={h}
            onPress={() => {
              track('score_hour_changed', { hour: h, verdict });
              onSelectHour(h);
            }}
            style={[
              styles.hourChip,
              { backgroundColor: chipBg, borderColor: chipBorder },
              isActive && { backgroundColor: activeColor + '33', borderColor: activeColor + '55' },
            ]}
          >
            <Text style={[styles.hourChipText, { color: cardTextDim }, isActive && { color: activeColor }]}>
              {String(h).padStart(2, '0')}h
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

/** Cellule horaire indisponible : un « — » discret, sans texte, sans score ni soleil. */
function UnavailableScoreCard({ selectedHour, onSelectHour }: ScoreCardProps) {
  useLanguage();
  const { scheme } = useTheme();
  const isDark = scheme === 'dark';
  const accentColor = isDark ? Colors.dark.accent : Colors.light.accent;
  const dimColor = isDark ? Colors.dark.textSecondary : Colors.light.textSecondary;

  return (
    <View
      testID="score-card-unavailable"
      style={[
        styles.card,
        {
          backgroundColor: isDark ? Colors.dark.surface : Colors.light.surface,
          borderColor: isDark ? '#FFFFFF12' : Colors.light.border,
          shadowColor: isDark ? '#000000' : '#A07D5D',
          shadowOpacity: isDark ? 0.18 : 0.12,
          shadowRadius: isDark ? 24 : 18,
        },
      ]}
    >
      <View style={styles.unavailableRow}>
        <Text testID="score-unavailable-dash" style={[styles.scoreNumber, { color: dimColor, opacity: 0.5 }]}>
          —
        </Text>
      </View>
      {onSelectHour ? (
        <HourChips selectedHour={selectedHour} onSelectHour={onSelectHour} activeColor={accentColor} />
      ) : null}
    </View>
  );
}

export function ScoreCard(props: ScoreCardProps) {
  if (isUnavailableCell(props.score)) return <UnavailableScoreCard {...props} />;
  return <AvailableScoreCard {...props} score={props.score} />;
}

const styles = StyleSheet.create({
  unavailableRow: {
    minHeight: 80,
    justifyContent: 'center',
  },
  card: {
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm,
  },
  heroColumn: {
    flex: 1,
    gap: Spacing.xs,
  },
  vizWrapper: {
    width: 108,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  scoreNumber: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 54,
    lineHeight: 54 * Typography.lineHeight.tight,
  },
  scorePercent: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: Typography.fontSize.lg,
    paddingBottom: 10,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  helpButton: {
    aspectRatio: 1,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  helpText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: Typography.fontSize.xs,
  },
  pill: {
    flexShrink: 1,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: Typography.fontSize.xs,
  },
  hourRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingHorizontal: 0,
  },
  hourChip: {
    width: 52,
    alignItems: 'center',
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  hourChipText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: Typography.fontSize.xs,
  },
  footerBlock: {
    gap: Spacing.xs,
  },
  dateText: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.fontSize.xs,
    textTransform: 'capitalize',
  },
  contextMessageInline: {
    fontFamily: Typography.fontFamily.light,
    fontSize: 13,
    fontStyle: 'italic',
    lineHeight: Math.round(13 * 1.5),
    marginTop: 6,
  },
  validateTerrainButton: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  validateTerrainIcon: {
    fontSize: 15,
    fontFamily: Typography.fontFamily.semiBold,
  },
});

export const __private__ = {
  getCompactVizVariant,
};
