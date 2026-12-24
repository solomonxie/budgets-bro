import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { formatMonthName } from './flowFormat';

interface FlowHeaderProps {
  month: string;
  spentCents: number;
  usualCents: number | null;
  assignedCents: number;
  onPressMonth?: () => void;
  calendarOpen?: boolean;
}

export function FlowHeader({ month, spentCents, usualCents, assignedCents, onPressMonth, calendarOpen = false }: FlowHeaderProps) {
  const { t, language } = useI18n();
  const over = usualCents != null && spentCents > usualCents;
  const barBase = assignedCents > 0 ? assignedCents : (usualCents ?? 0);
  const left = assignedCents - spentCents;
  return (
    <Pressable style={styles.top} onPress={onPressMonth}>
      <View style={styles.labelRow}>
        <View style={styles.monthPill}>
          <Text style={styles.monthText}>
            {formatMonthName(month, localeTag(language))}
          </Text>
        </View>
        <Text style={styles.label}>{t('flow.spentLabel')}</Text>
        <Svg
          width={18}
          height={18}
          viewBox="0 0 24 24"
          style={[styles.chev, calendarOpen && styles.flip]}
        >
          <Path
            d="M6 9l6 6 6-6"
            stroke={colors.textMuted}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </View>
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
      {barBase > 0 ? (
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              spentCents > barBase && styles.fillOver,
              { width: `${Math.min(100, (spentCents / barBase) * 100)}%` },
            ]}
          />
        </View>
      ) : null}
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('flow.assignedLabel')}</Text>
          <Text style={styles.statValue}>{formatMoney(assignedCents)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('flow.spent')}</Text>
          <Text style={styles.statValue}>{formatMoney(spentCents)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('flow.left')}</Text>
          <Text
            style={[
              styles.statValue,
              { color: left < 0 ? colors.negative : colors.positive },
            ]}
          >
            {left < 0 ? '−' : ''}
            {formatMoney(Math.abs(left))}
          </Text>
        </View>
      </View>
    </Pressable>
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
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  monthText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.text,
  },
  chev: { marginLeft: 'auto' },
  flip: { transform: [{ rotate: '180deg' }] },
  stats: {
    flexDirection: 'row',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stat: { flex: 1 },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  statValue: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 2 },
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
