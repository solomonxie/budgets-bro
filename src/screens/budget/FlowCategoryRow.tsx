import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import type { RecentCategoryTransaction } from '../../db/repositories/budgetsRepo';
import {
  dotPosition,
  looksLikePaidBill,
  paceTone,
  vsUsualPercent,
} from '../../domain/flowMath';
import { lastNMonths } from '../../domain/month';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { RowMenuButton } from '../../components/ui/RowMenuButton';
import type { MenuItem } from '../../components/ui/RowMenuButton';
import type { CategoryBudgetItem } from '../../hooks/useBudget';
import { TONE_COLORS, formatDayShort, signedMoneyExact } from './flowFormat';

const TRACK_WIDTH = 92;
const DOT = 13;

interface FlowCategoryRowProps {
  item: CategoryBudgetItem;
  usualCents: number;
  expanded: boolean;
  onToggle: () => void;
  month: string;
  boardId: number;
  dataVersion: number;
  onPlanned: () => void;
  onMoveMoney: () => void;
  onSeeAll: () => void;
  menuItems: MenuItem[];
  menuTitle: string;
  // The assign panel, when open.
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
  onPlanned,
  onMoveMoney,
  onSeeAll,
  menuItems,
  menuTitle,
  children,
}: FlowCategoryRowProps) {
  const { t } = useI18n();
  const spent = Math.max(0, -item.activityThisMonthCents);
  const paid = looksLikePaidBill(item.assignedThisMonthCents, spent, usualCents);
  const tone = TONE_COLORS[paceTone(spent, usualCents)];
  const percent = vsUsualPercent(spent, usualCents);
  const pos = Math.min(Math.max(dotPosition(spent, usualCents), 0.02), 0.98);

  return (
    <View style={[styles.row, expanded && styles.rowOpen]}>
      <Pressable style={styles.top} onPress={onToggle}>
        <View style={styles.nameCol}>
          <Text style={styles.name} numberOfLines={1}>
            {item.category.icon
              ? `${item.category.icon} ${item.category.name}`
              : item.category.name}
          </Text>
          {!paid && percent != null ? (
            <Text style={[styles.vs, { color: tone }]}>
              {percent === 0
                ? t('flow.onUsual')
                : t('flow.vsUsual', {
                    percent: percent > 0 ? `+${percent}` : `−${-percent}`,
                  })}
            </Text>
          ) : null}
        </View>
        {paid ? (
          <Text style={styles.check}>✓</Text>
        ) : (
          <View style={styles.track}>
            <View style={styles.tick} />
            <View
              style={[
                styles.dot,
                {
                  left: pos * TRACK_WIDTH - DOT / 2,
                  backgroundColor: usualCents > 0 ? tone : colors.textMuted,
                },
              ]}
            />
          </View>
        )}
        <Text style={styles.amount}>{formatMoney(spent)}</Text>
      </Pressable>
      {expanded ? (
        <FlowRowDetails
          item={item}
          spent={spent}
          usualCents={usualCents}
          month={month}
          boardId={boardId}
          dataVersion={dataVersion}
          onPlanned={onPlanned}
          onMoveMoney={onMoveMoney}
          onSeeAll={onSeeAll}
          menuItems={menuItems}
          menuTitle={menuTitle}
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
  onPlanned,
  onMoveMoney,
  onSeeAll,
  menuItems,
  menuTitle,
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
        budgetsRepo.recentCategoryTransactions(db, boardId, categoryId, month, 3),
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
  const left = item.balanceCents;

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
      <View style={styles.boxes}>
        <Pressable style={styles.box} onPress={onPlanned}>
          <Text style={styles.boxLabel}>{t('flow.planned')}</Text>
          <Text style={[styles.boxValue, styles.boxValueTap]}>
            {signedMoneyExact(item.assignedThisMonthCents)}
          </Text>
        </Pressable>
        <View style={styles.box}>
          <Text style={styles.boxLabel}>{t('flow.spent')}</Text>
          <Text style={styles.boxValue}>{signedMoneyExact(spent)}</Text>
        </View>
        <View style={styles.box}>
          <Text style={styles.boxLabel}>{t('flow.left')}</Text>
          <Text
            style={[
              styles.boxValue,
              { color: left < 0 ? colors.negative : colors.positive },
            ]}
          >
            {signedMoneyExact(left)}
          </Text>
        </View>
      </View>
      {children}
      {recent == null ? null : recent.length === 0 ? (
        <Text style={[styles.muted, styles.txLine]}>{t('flow.noTransactions')}</Text>
      ) : (
        recent.map((tx) => (
          <View key={tx.id} style={styles.tx}>
            <Text style={styles.txDate}>{formatDayShort(tx.date, locale)}</Text>
            <Text style={styles.txPayee} numberOfLines={1}>
              {tx.payeeName ?? ''}
            </Text>
            <Text style={styles.txAmount}>{signedMoneyExact(-tx.amountCents)}</Text>
          </View>
        ))
      )}
      <View style={styles.acts}>
        <Pressable onPress={onMoveMoney} hitSlop={8}>
          <Text style={styles.act}>{t('flow.moveMoney')}</Text>
        </Pressable>
        <Pressable onPress={onSeeAll} hitSlop={8}>
          <Text style={styles.act}>{t('flow.seeAll')}</Text>
        </Pressable>
        <View style={styles.menu}>
          <RowMenuButton title={menuTitle} items={menuItems} />
        </View>
      </View>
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
  vs: { fontSize: 10.5, marginTop: 1 },
  check: {
    width: TRACK_WIDTH,
    textAlign: 'center',
    color: colors.positive,
    fontSize: 13,
    opacity: 0.8,
  },
  track: {
    width: TRACK_WIDTH,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  tick: {
    position: 'absolute',
    left: TRACK_WIDTH / 2 - 1,
    top: -3,
    width: 2,
    height: 11,
    backgroundColor: colors.textMuted,
    opacity: 0.7,
  },
  dot: {
    position: 'absolute',
    top: -4,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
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
  boxes: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 6 },
  box: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 9,
  },
  boxLabel: {
    fontSize: 10,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  boxValue: { fontSize: 14, fontWeight: '700', color: colors.text },
  boxValueTap: { color: colors.accent },
  tx: { flexDirection: 'row', paddingVertical: 3 },
  txLine: { paddingVertical: 3 },
  txDate: { width: 54, fontSize: 12.5, color: colors.textMuted },
  txPayee: { flex: 1, fontSize: 12.5, color: colors.text },
  txAmount: { fontSize: 12.5, color: colors.text, fontVariant: ['tabular-nums'] },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 8 },
  act: { fontSize: 13, fontWeight: '600', color: colors.accent },
  menu: { marginLeft: 'auto' },
});
