import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DisclosureChevron } from '../../components/ui/DisclosureChevron';
import { OTHERS_ID, TOP_N, splitTopSpending } from '../../domain/categoryTrends';
import { formatMoney } from '../../domain/money';
import { useI18n } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useMonthSpending, useOpenCategoryTransactions } from './flowInsightsData';

export function TopCategories({ month }: { month: string }) {
  const { t } = useI18n();
  const spending = useMonthSpending(month);
  const openCategory = useOpenCategoryTransactions(month);
  const [othersOpen, setOthersOpen] = useState(false);
  const split = useMemo(() => splitTopSpending(spending ?? []), [spending]);
  const otherIds = split.other.map((c) => c.categoryId);
  const rows =
    split.otherCents > 0
      ? [
          ...split.top,
          {
            categoryId: OTHERS_ID,
            name: t('transactions.allOthers'),
            icon: null,
            spentCents: split.otherCents,
          },
        ]
      : split.top;

  if (spending == null) return <View style={styles.card} />;

  return (
    <View style={styles.card}>
      {rows.map((row, i) => {
        const isOthers = row.categoryId === OTHERS_ID;
        return (
          <View key={row.categoryId}>
            <Pressable
              style={styles.row}
              onPress={() =>
                isOthers
                  ? setOthersOpen((open) => !open)
                  : openCategory(row.categoryId, otherIds)
              }
            >
              <View style={styles.left}>
                <Text style={styles.rank}>{i + 1}</Text>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        i < TOP_N ? colors.series[i] : colors.textMuted,
                    },
                  ]}
                />
                <Text style={styles.name} numberOfLines={1}>
                  {row.icon ? `${row.icon} ` : ''}
                  {row.name}
                </Text>
                {isOthers ? (
                  <DisclosureChevron expanded={othersOpen} size={14} />
                ) : null}
              </View>
              <Text style={styles.value}>{formatMoney(row.spentCents)}</Text>
            </Pressable>
            {isOthers && othersOpen ? (
              <>
                {split.other.map((c) => (
                  <Pressable
                    key={c.categoryId}
                    style={[styles.row, styles.subRow]}
                    onPress={() => openCategory(c.categoryId, otherIds)}
                  >
                    <Text style={styles.subName} numberOfLines={1}>
                      {c.icon ? `${c.icon} ` : ''}
                      {c.name}
                    </Text>
                    <Text style={styles.subValue}>
                      {formatMoney(c.spentCents)}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  style={[styles.row, styles.subRow]}
                  onPress={() => openCategory(OTHERS_ID, otherIds)}
                >
                  <Text style={styles.seeAll}>
                    {t('insights.othersTransactions')}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        );
      })}
      {rows.length === 0 ? (
        <Text style={styles.empty}>{t('insights.noSpending')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  rank: {
    width: 14,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  dot: { width: 9, height: 9, borderRadius: 999 },
  name: { fontSize: 14, color: colors.text, flexShrink: 1 },
  value: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  subRow: { paddingLeft: 39 },
  subName: { flex: 1, fontSize: 13, color: colors.textMuted },
  subValue: { fontSize: 13, color: colors.textMuted },
  seeAll: { fontSize: 13, color: colors.accent },
  empty: { color: colors.textMuted, fontSize: 13, paddingVertical: 6 },
});
