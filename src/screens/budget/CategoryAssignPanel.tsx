import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BlinkingCaret } from '../../components/ui/BlinkingCaret';
import { DisclosureChevron } from '../../components/ui/DisclosureChevron';
import { NumberPad } from '../../components/ui/NumberPad';
import {
  AmountExpression,
  amountCents,
  amountFromCents,
  formatAmountExpression,
} from '../../domain/amountExpression';
import { formatMoney, formatMoneyExact } from '../../domain/money';
import type { CategoryBudgetItem } from '../../hooks/useBudget';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import { MoneySourceSheet } from './MoneySourceSheet';
import { signedMoneyExact } from './flowFormat';

interface CategoryAssignPanelProps {
  item: CategoryBudgetItem;
  unassignedCents: number;
  // Every other category, richest first.
  others: CategoryBudgetItem[];
  // `sourceId` is the category on the other side of the change; null is
  // unplanned cash.
  onSave: (cents: number, sourceId: number | null) => void;
  onHistory: () => void;
}

// Planned − Spent = Left, where Planned is the field the pad types into.
// Raising it takes the difference from `From`; lowering it gives it back.
export function CategoryAssignPanel({
  item,
  unassignedCents,
  others,
  onSave,
  onHistory,
}: CategoryAssignPanelProps) {
  const t = useT();
  const savedCents = item.assignedThisMonthCents;
  // null until typed: a saved plan can be negative, which the pad can't hold.
  const [amount, setAmount] = useState<AmountExpression | null>(null);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);

  const plannedCents = amount ? amountCents(amount) : savedCents;
  const changeCents = plannedCents - savedCents;
  const leftCents = item.balanceCents + changeCents;
  const lowering = changeCents < 0;

  const source = others.find((o) => o.category.id === sourceId) ?? null;
  const sourceName = source
    ? `${source.category.icon ? `${source.category.icon} ` : ''}${source.category.name}`
    : t('budget.breakdownUnassigned');
  const sourceCents = source ? source.balanceCents : unassignedCents;
  const missingCents = changeCents > 0 ? changeCents - sourceCents : 0;

  // Nothing typed on an overspent category: picking a source covers the gap.
  const neededCents =
    changeCents === 0 ? Math.max(0, -item.balanceCents) : changeCents;
  const candidates = lowering
    ? others
    : others.filter((o) => o.balanceCents > 0 && o.balanceCents >= neededCents);

  const pick = (id: number | null) => {
    setPicking(false);
    setSourceId(id);
    if (changeCents === 0 && neededCents > 0)
      setAmount(amountFromCents(savedCents + neededCents));
  };

  return (
    <View>
      <View style={styles.eq}>
        <View style={[styles.col, styles.field]}>
          <Text style={styles.label}>{t('flow.planned')}</Text>
          <View style={styles.fieldValue}>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
              {amount
                ? formatAmountExpression(amount) || formatMoney(0)
                : signedMoneyExact(savedCents)}
            </Text>
            <BlinkingCaret style={styles.caret} resetKey={amount} />
          </View>
        </View>
        <Text style={styles.op}>−</Text>
        <View style={styles.col}>
          <Text style={styles.label}>{t('flow.spent')}</Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {signedMoneyExact(savedCents - item.balanceCents)}
          </Text>
        </View>
        <Text style={styles.op}>=</Text>
        <View style={styles.col}>
          <Text style={styles.label}>{t('flow.left')}</Text>
          <Text
            style={[
              styles.value,
              { color: leftCents < 0 ? colors.negative : colors.positive },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {signedMoneyExact(leftCents)}
          </Text>
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.source,
          missingCents > 0 && styles.sourceShort,
          pressed && styles.sourcePressed,
        ]}
        onPress={() => setPicking(true)}
      >
        <Text style={styles.sourceLabel}>
          {t(lowering ? 'flow.moneyTo' : 'flow.moneyFrom')}
        </Text>
        <Text style={styles.sourceName} numberOfLines={1}>
          {sourceName}
        </Text>
        <Text style={[styles.sourceAmount, missingCents > 0 && styles.short]}>
          {missingCents > 0
            ? t('flow.sourceShort', { amount: formatMoneyExact(missingCents) })
            : signedMoneyExact(sourceCents)}
        </Text>
        <DisclosureChevron expanded size={14} color={colors.accent} />
      </Pressable>

      <NumberPad
        value={amount ?? amountFromCents(savedCents)}
        onChange={setAmount}
        submitLabel={t('common.done')}
        onSubmit={() => {
          if (missingCents > 0) setPicking(true);
          else onSave(plannedCents, sourceId);
        }}
        bottomLeft={{
          label: t('assignedAmountModal.history'),
          onPress: onHistory,
        }}
      />

      {picking ? (
        <MoneySourceSheet
          title={t(lowering ? 'flow.moneyToTitle' : 'flow.moneyFromTitle')}
          changeCents={-neededCents}
          unassignedCents={unassignedCents}
          categories={candidates}
          selectedId={sourceId}
          onPick={pick}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  eq: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  col: { flex: 1, paddingVertical: 7, paddingHorizontal: 8 },
  field: {
    flex: 1.35,
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: 10,
  },
  // Fixed height: the font shrinks to fit a long sum, the row must not.
  fieldValue: { flexDirection: 'row', alignItems: 'center', height: 24 },
  label: {
    fontSize: 10,
    lineHeight: 14,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  value: { flexShrink: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  caret: { width: 2, height: 18, marginLeft: 2, backgroundColor: colors.accent },
  op: { width: 14, textAlign: 'center', fontSize: 16, color: colors.textMuted },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
  },
  sourceShort: { borderColor: colors.negative },
  sourcePressed: { backgroundColor: colors.border },
  sourceLabel: { fontSize: 14, color: colors.textMuted },
  sourceName: { flex: 1, fontSize: 14, color: colors.text },
  sourceAmount: { fontSize: 14, fontWeight: '700', color: colors.text },
  short: { color: colors.negative },
});
