import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { formatMonthName } from './flowFormat';

interface FlowHeaderProps {
  month: string;
  freeCents: number;
  incomeCents: number | null;
  // Only for the month in progress: today's day and the gap to usual pace.
  pace: { day: number; deltaCents: number } | null;
  calendarOpen: boolean;
  onToggleCalendar: () => void;
  onPressFigure: () => void;
}

export function FlowHeader({
  month,
  freeCents,
  incomeCents,
  pace,
  calendarOpen,
  onToggleCalendar,
  onPressFigure,
}: FlowHeaderProps) {
  const { t, language } = useI18n();
  const negative = freeCents < 0;
  return (
    <View style={styles.top}>
      <Pressable style={styles.left} onPress={onPressFigure}>
        <Text style={styles.label}>
          {t('flow.freeToSpend', {
            month: formatMonthName(month, localeTag(language)),
          })}
        </Text>
        <Text
          style={[styles.big, negative && styles.bigNegative]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {negative ? `−${formatMoney(-freeCents)}` : formatMoney(freeCents)}
        </Text>
        {incomeCents != null ? (
          <Text style={styles.sub}>
            {t('flow.ofIn', { amount: formatMoney(incomeCents) })}
            {pace ? (
              <>
                {` · ${t('flow.day', { day: pace.day })} · `}
                <Text
                  style={{
                    color: pace.deltaCents >= 0 ? colors.positive : colors.negative,
                  }}
                >
                  {t(pace.deltaCents >= 0 ? 'flow.underPace' : 'flow.overPace', {
                    amount: formatMoney(Math.abs(pace.deltaCents)),
                  })}
                </Text>
              </>
            ) : null}
          </Text>
        ) : null}
      </Pressable>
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
    alignItems: 'flex-end',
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
  bigNegative: { color: colors.negative },
  sub: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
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
