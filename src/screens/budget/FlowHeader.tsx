import { StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { formatMonthName } from './flowFormat';

interface FlowHeaderProps {
  month: string;
  spentCents: number;
  usualCents: number | null;
}

export function FlowHeader({ month, spentCents, usualCents }: FlowHeaderProps) {
  const { t, language } = useI18n();
  const over = usualCents != null && spentCents > usualCents;
  return (
    <View style={styles.top}>
      <Text style={styles.label}>
        {t('flow.spentThisMonth', {
          month: formatMonthName(month, localeTag(language)),
        })}
      </Text>
      <View style={styles.line}>
        <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(spentCents)}
        </Text>
        {usualCents ? (
          <Text style={[styles.sub, over && styles.subOver]}>
            {over
              ? t('flow.overUsual', { amount: formatMoney(spentCents - usualCents) })
              : t('flow.ofUsual', { amount: formatMoney(usualCents) })}
          </Text>
        ) : null}
      </View>
      {usualCents ? (
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              over && styles.fillOver,
              { width: `${Math.min(100, (spentCents / usualCents) * 100)}%` },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 2, paddingTop: 2, paddingBottom: 10, gap: 4 },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  big: {
    flexShrink: 1,
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -0.7,
    color: colors.accent,
    lineHeight: 42,
  },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
  fillOver: { backgroundColor: colors.negative },
  sub: { fontSize: 12, color: colors.textMuted },
  subOver: { color: colors.negative },
});
