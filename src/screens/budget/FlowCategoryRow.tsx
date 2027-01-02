import { ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import type { RecentCategoryTransaction } from '../../db/repositories/budgetsRepo';
import { looksLikePaidBill, paceTone } from '../../domain/flowMath';
import { currentMonth, lastNMonths } from '../../domain/month';
import { formatMoney } from '../../domain/money';
import { AVERAGE_MONTHS } from '../../domain/categoryTrends';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { RowMenuButton } from '../../components/ui/RowMenuButton';
import type { MenuItem } from '../../components/ui/RowMenuButton';
import type { CategoryBudgetItem } from '../../hooks/useBudget';
import { CategorySpendChart } from './CategorySpendChart';
import { TONE_COLORS, formatDayShort, signedMoneyExact } from './flowFormat';

const CHART_MONTHS = 12;

interface FlowCategoryRowProps {
  item: CategoryBudgetItem;
  usualCents: number;
  expanded: boolean;
  onToggle: () => void;
  month: string;
  boardId: number;
  dataVersion: number;
  onSeeAll: () => void;
  menuItems: MenuItem[];
  menuTitle: string;
  // Once the open row has a size to scroll to.
  onLaidOut: () => void;
  // The assign panel; none in a closed month.
  children?: ReactNode;
}

export function FlowCategoryRow({
  item,
  usualCents,
  expanded,
  onToggle,
  month,
  boardId,
  dataVersion,
  onSeeAll,
  menuItems,
  menuTitle,
  onLaidOut,
  children,
}: FlowCategoryRowProps) {
  const { t } = useI18n();
  const spent = Math.max(0, -item.activityThisMonthCents);
  const paid = looksLikePaidBill(item.assignedThisMonthCents, spent, usualCents);
  const tone = TONE_COLORS[paceTone(spent, usualCents)];
  const out = item.balanceCents < 0;

  return (
    <View style={[styles.row, expanded && styles.rowOpen]}>
      <Pressable style={styles.top} onPress={onToggle}>
        <View style={styles.nameCol}>
          <Text style={[styles.name, out && styles.outText]} numberOfLines={1}>
            {item.category.icon
              ? `${item.category.icon} ${item.category.name}`
              : item.category.name}
          </Text>
          {!paid && usualCents > 0 && spent > usualCents * 1.05 ? (
            <Text style={[styles.vs, { color: tone }]}>
              {t('flow.overUsual', { amount: formatMoney(spent - usualCents) })}
            </Text>
          ) : null}
        </View>
        {paid ? <Text style={styles.check}>✓</Text> : null}
        <Text style={[styles.amount, out && styles.outText]}>
          {formatMoney(spent)}
          {/* A closed month keeps only what was spent: both are the same. */}
          {month < currentMonth() ? null : (
            <Text style={styles.of}>{` / ${formatMoney(item.assignedThisMonthCents)}`}</Text>
          )}
        </Text>
        {expanded ? <RowMenuButton title={menuTitle} items={menuItems} /> : null}
      </Pressable>
      {expanded ? (
        <FlowRowDetails
          categoryId={item.category.id}
          month={month}
          boardId={boardId}
          dataVersion={dataVersion}
          onSeeAll={onSeeAll}
          onLaidOut={onLaidOut}
        >
          {children}
        </FlowRowDetails>
      ) : null}
    </View>
  );
}

function FlowRowDetails({
  categoryId,
  month,
  boardId,
  dataVersion,
  onSeeAll,
  onLaidOut,
  children,
}: Pick<
  FlowCategoryRowProps,
  'month' | 'boardId' | 'dataVersion' | 'onSeeAll' | 'onLaidOut' | 'children'
> & { categoryId: number }) {
  const { t, language } = useI18n();
  const locale = localeTag(language);
  const laidOut = useRef(false);
  const [series, setSeries] = useState<number[] | null>(null);
  const [recent, setRecent] = useState<RecentCategoryTransaction[] | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const db = await getDb();
      const [s, r] = await Promise.all([
        budgetsRepo.categorySpentByMonth(db, boardId, categoryId, lastNMonths(month, CHART_MONTHS + AVERAGE_MONTHS - 1)),
        budgetsRepo.recentCategoryTransactions(db, boardId, categoryId, month, 200),
      ]);
      if (!live) return;
      setSeries(s);
      setRecent(r);
    })();
    return () => {
      live = false;
    };
  }, [boardId, categoryId, month, dataVersion]);

  return (
    <View
      style={styles.details}
      onLayout={() => {
        if (laidOut.current) return;
        laidOut.current = true;
        onLaidOut();
      }}
    >
      <CategorySpendChart months={lastNMonths(month, CHART_MONTHS)} series={series} />
      {children}
      {recent != null && recent.length > 0 ? (
        <Pressable style={styles.latest} onPress={onSeeAll} hitSlop={6}>
          <Text style={styles.latestLabel}>{t('flow.latest')}</Text>
          <Text style={styles.latestCount}>{`${recent.length} ›`}</Text>
        </Pressable>
      ) : null}
      {recent == null ? null : recent.length === 0 ? (
        <Text style={[styles.muted, styles.txLine]}>{t('flow.noTransactions')}</Text>
      ) : (
        recent.slice(0, 3).map((tx) => (
          <View key={tx.id} style={styles.tx}>
            <Text style={styles.txDate}>{formatDayShort(tx.date, locale)}</Text>
            <Text style={styles.txPayee} numberOfLines={1}>
              {tx.payeeName ?? ''}
            </Text>
            <Text style={styles.txAmount}>{signedMoneyExact(-tx.amountCents)}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowOpen: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderBottomWidth: 0,
    marginVertical: 2,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 37,
    gap: 10,
  },
  nameCol: { flex: 1 },
  name: { fontSize: 15, color: colors.text },
  outText: { color: colors.negative },
  vs: { fontSize: 10.5, marginTop: 1 },
  check: {
    textAlign: 'center',
    color: colors.positive,
    fontSize: 13,
    opacity: 0.8,
  },
  of: { color: colors.textMuted },
  amount: {
    minWidth: 56,
    textAlign: 'right',
    fontSize: 15,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  details: { paddingHorizontal: 2, paddingTop: 2, paddingBottom: 12 },
  muted: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  latest: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginBottom: 2 },
  latestLabel: { fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.textMuted },
  latestCount: { fontSize: 12, fontWeight: '600', color: colors.accent },
  tx: { flexDirection: 'row', paddingVertical: 3 },
  txLine: { paddingVertical: 3 },
  txDate: { width: 54, fontSize: 12.5, color: colors.textMuted },
  txPayee: { flex: 1, fontSize: 12.5, color: colors.text },
  txAmount: { fontSize: 12.5, color: colors.text, fontVariant: ['tabular-nums'] },
});
