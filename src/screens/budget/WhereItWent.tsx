import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { OTHERS_ID, splitTopSpending } from '../../domain/categoryTrends';
import { formatMoney, formatMoneyCompact } from '../../domain/money';
import { useI18n } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useMonthSpending, useOpenCategoryTransactions } from './flowInsightsData';

const SIZE = 96;
const STROKE = 12;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function WhereItWent({ month }: { month: string }) {
  const { t } = useI18n();
  const spending = useMonthSpending(month);
  const openCategory = useOpenCategoryTransactions(month);
  const split = useMemo(() => splitTopSpending(spending ?? []), [spending]);
  const otherIds = split.other.map((c) => c.categoryId);
  const slices = [
    ...split.top.map((c, i) => ({ ...c, color: colors.series[i] })),
    ...(split.otherCents > 0
      ? [
          {
            categoryId: OTHERS_ID,
            name: t('transactions.allOthers'),
            icon: null,
            spentCents: split.otherCents,
            color: colors.textMuted,
          },
        ]
      : []),
  ];

  if (spending == null) return <View style={styles.card} />;
  if (slices.length === 0)
    return (
      <View style={styles.card}>
        <Text style={styles.empty}>{t('insights.noSpending')}</Text>
      </View>
    );

  let offset = 0;
  return (
    <View style={[styles.card, styles.row]}>
      <View style={styles.donut}>
        <Svg width={SIZE} height={SIZE}>
          <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={colors.border}
              strokeWidth={STROKE}
              fill="none"
            />
            {slices.map((s) => {
              const length = (s.spentCents / split.totalCents) * CIRCUMFERENCE;
              const dashOffset = -offset;
              offset += length;
              return (
                <Circle
                  key={s.categoryId}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIUS}
                  stroke={s.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                  strokeDashoffset={dashOffset}
                  fill="none"
                  onPress={() => openCategory(s.categoryId, otherIds)}
                />
              );
            })}
          </G>
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoneyCompact(split.totalCents)}
          </Text>
          <Text style={styles.totalLabel}>{t('flow.spentLabel')}</Text>
        </View>
      </View>
      <View style={styles.legend}>
        {slices.map((s) => (
          <Pressable
            key={s.categoryId}
            style={styles.legendRow}
            onPress={() => openCategory(s.categoryId, otherIds)}
          >
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text style={styles.legendName} numberOfLines={1}>
              {s.icon ? `${s.icon} ` : ''}
              {s.name}
            </Text>
            <Text style={styles.legendValue}>{formatMoney(s.spentCents)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: spacing.md,
    minHeight: 44,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  donut: { width: SIZE, height: SIZE },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: STROKE + 4,
  },
  total: { fontSize: 15, fontWeight: '700', color: colors.text },
  totalLabel: { fontSize: 10, color: colors.textMuted },
  legend: { flex: 1, gap: 2 },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 3,
  },
  dot: { width: 8, height: 8, borderRadius: 999 },
  legendName: { flex: 1, fontSize: 13, color: colors.textMuted },
  legendValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  empty: { color: colors.textMuted, fontSize: 13 },
});
