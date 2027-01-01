import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import type { RecentCategoryTransaction } from '../../db/repositories/budgetsRepo';
import { looksLikePaidBill, paceTone } from '../../domain/flowMath';
import { lastNMonths } from '../../domain/month';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import type { CategoryBudgetItem } from '../../hooks/useBudget';
import { TONE_COLORS, formatDayShort, signedMoneyExact } from './flowFormat';

interface FlowCategoryRowProps {
  item: CategoryBudgetItem;
  usualCents: number;
  expanded: boolean;
  onToggle: () => void;
  month: string;
  boardId: number;
  dataVersion: number;
  onSeeAll: () => void;
  // The assign panel; `onDraft` keeps Planned and Left in step with its pad.
  children: (onDraft: (cents: number) => void) => ReactNode;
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
          <Text style={styles.of}>{` / ${formatMoney(item.assignedThisMonthCents)}`}</Text>
        </Text>
      </Pressable>
      {expanded ? (
        <FlowRowDetails
          item={item}
          spent={spent}
          usualCents={usualCents}
          month={month}
          boardId={boardId}
          dataVersion={dataVersion}
          onSeeAll={onSeeAll}
        >
          {children}
        </FlowRowDetails>
      ) : null}
    </View>
  );
}

function FlowRowDetails({
  item,
  spent,
  usualCents,
  month,
  boardId,
  dataVersion,
  onSeeAll,
  children,
}: Omit<FlowCategoryRowProps, 'expanded' | 'onToggle'> & { spent: number }) {
  const { t, language } = useI18n();
  const locale = localeTag(language);
  const categoryId = item.category.id;
  const [series, setSeries] = useState<number[] | null>(null);
  const [recent, setRecent] = useState<RecentCategoryTransaction[] | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const db = await getDb();
      const [s, r] = await Promise.all([
        budgetsRepo.categorySpentByMonth(db, boardId, categoryId, lastNMonths(month, 6)),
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

  const max = series ? Math.max(1, ...series) : 1;
  const assigned = item.assignedThisMonthCents;
  // Typed against one saved amount; void once that amount or month changes.
  const draftKey = `${month}:${assigned}`;
  const [draft, setDraft] = useState<{ key: string; cents: number } | null>(null);
  const planned = draft?.key === draftKey ? draft.cents : assigned;
  const left = item.balanceCents + planned - assigned;

  return (
    <View style={styles.details}>
      <View style={styles.bars}>
        {(series ?? [0, 0, 0, 0, 0, 0]).map((v, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: Math.max(3, (v / max) * 34),
                backgroundColor: i === 5 ? colors.accent : colors.border,
              },
            ]}
          />
        ))}
      </View>
      <Text style={styles.muted}>
        {t('flow.sixMonths', { amount: formatMoney(usualCents) })}
      </Text>
      <View style={styles.eq}>
        <View style={styles.eqCol}>
          <Text style={styles.boxLabel}>{t('flow.planned')}</Text>
          <Text style={styles.eqValue}>{signedMoneyExact(planned)}</Text>
        </View>
        <Text style={styles.eqOp}>−</Text>
        <View style={styles.eqCol}>
          <Text style={styles.boxLabel}>{t('flow.spent')}</Text>
          <Text style={styles.eqValue}>{signedMoneyExact(spent)}</Text>
        </View>
        <Text style={styles.eqOp}>=</Text>
        <View style={[styles.eqCol, styles.eqLeft]}>
          <Text style={styles.boxLabel}>{t('flow.left')}</Text>
          <Text
            style={[
              styles.eqValue,
              styles.eqValueLeft,
              { color: left < 0 ? colors.negative : colors.positive },
            ]}
          >
            {signedMoneyExact(left)}
          </Text>
        </View>
      </View>
      {children((cents) => setDraft({ key: draftKey, cents }))}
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
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 36, gap: 6 },
  bar: { width: 14, borderRadius: 3 },
  muted: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  eq: {
    flexDirection: 'row',
    marginTop: 10,
    marginBottom: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  eqCol: { flex: 1 },
  eqLeft: { flex: 1.25 },
  eqOp: {
    width: 22,
    textAlign: 'center',
    marginTop: 14,
    fontSize: 18,
    lineHeight: 22,
    color: colors.textMuted,
  },
  eqValue: { fontSize: 15, lineHeight: 22, fontWeight: '700', color: colors.text },
  eqValueLeft: { fontSize: 18 },
  boxLabel: {
    fontSize: 10,
    lineHeight: 14,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  latest: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginBottom: 2 },
  latestLabel: { fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.textMuted },
  latestCount: { fontSize: 12, fontWeight: '600', color: colors.accent },
  tx: { flexDirection: 'row', paddingVertical: 3 },
  txLine: { paddingVertical: 3 },
  txDate: { width: 54, fontSize: 12.5, color: colors.textMuted },
  txPayee: { flex: 1, fontSize: 12.5, color: colors.text },
  txAmount: { fontSize: 12.5, color: colors.text, fontVariant: ['tabular-nums'] },
});
