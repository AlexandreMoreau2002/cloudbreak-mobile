/**
 * TrendNotice — avertissement sobre « tendance » pour un score au-delà de J+2 (story 12.6).
 *
 * Le verdict reste celui du serveur (règle D1) : cette ligne dit seulement que la prévision
 * se précisera à l'approche du jour.
 *
 * Props :
 *   days  number | null  — horizon en jours (`horizon_days`) ; texte générique si absent
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import i18n from '@/utils/i18n';
import { Colors } from '@/constants/colors';
import { useTheme } from '@/contexts/ThemeContext';
import { Typography } from '@/constants/typography';
import { useLanguage } from '@/contexts/LanguageContext';

interface TrendNoticeProps {
  days?: number | null;
}

export function TrendNotice({ days }: TrendNoticeProps) {
  useLanguage();
  const { scheme } = useTheme();
  const dimColor = scheme === 'dark' ? Colors.dark.textSecondary : Colors.light.textSecondary;
  const text =
    typeof days === 'number' ? i18n.t('score.trend.notice', { days }) : i18n.t('score.trend.noticeGeneric');

  return (
    <View testID="trend-notice" style={styles.row} accessibilityRole="text">
      <Ionicons name="time-outline" size={13} color={dimColor} />
      <Text style={[styles.text, { color: dimColor }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    flex: 1,
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.fontSize.xs,
  },
});
