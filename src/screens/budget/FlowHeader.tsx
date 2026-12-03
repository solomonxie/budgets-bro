import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { formatMonthName } from './flowFormat';

interface FlowHeaderProps {
  month: string;
  spentCents: number;
  usualCents: number | null;
  calendarOpen: boolean;
  onToggleCalendar: () => void;
}

export function FlowHeader({
  month,
  spentCents,
  usualCents,
  calendarOpen,
  onToggleCalendar,
}: FlowHeaderProps) {
  const { t, language } = useI18n();
  const over = usualCents != null && spentCents > usualCents;
  return (
    <View style={styles.top}>
      <View style={styles.left}>
        <Text style={styles.label}>
          {t('flow.spentThisMonth', {
            month: formatMonthName(month, localeTag(language)),
          })}
        </Text>
        <Text
          style={styles.big}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatMoney(spentCents)}
        </Text>
        {usualCents ? (
          <View style={styles.usual}>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  over && styles.fillOver,
                  { width: `${Math.min(100, (spentCents / usualCents) * 100)}%` },
                ]}
              />
            </View>
            <Text style={[styles.sub, over && styles.subOver]}>
              {over
                ? t('flow.overUsual', { amount: formatMoney(spentCents - usualCents) })
                : t('flow.ofUsual', { amount: formatMoney(usualCents) })}
            </Text>
          </View>
        ) : null}
      </View>
      <Pressable style={styles.chip} onPress={onToggleCalendar} hitSlop={8}>
        <Text style={styles.chipText}>
          {`${t('flow.calendar')} ${calendarOpen ? '▴' : '▾'}`}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: 2,
    paddingTop: 2,
    paddingBottom: 10,
  },
  left: { flex: 1 },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  big: {
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -0.7,
    color: colors.accent,
    lineHeight: 42,
  },
  usual: { marginTop: 6, gap: 4 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
  fillOver: { backgroundColor: colors.negative },
  sub: { fontSize: 12, color: colors.textMuted },
  subOver: { color: colors.negative },
  chip: {
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.tint,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.accent },
});
