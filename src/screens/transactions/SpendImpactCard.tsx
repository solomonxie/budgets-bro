import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney, formatMoneyExact } from '../../domain/money';
import { currentMonth } from '../../domain/month';
import type { SpendImpact } from '../../domain/spendImpact';
import { useBudget } from '../../hooks/useBudget';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import { TakeFromSheet, takeFromSources } from '../budget/TakeFromSheet';

interface SpendImpactCardProps {
  categoryId: number;
  categoryLabel: string;
  impact: SpendImpact;
}

// Under a dollar, rounding would read "$0 over plan".
const money = (cents: number) =>
  cents > 0 && cents < 100 ? formatMoneyExact(cents) : formatMoney(cents);

export function SpendImpactCard({
  categoryId,
  categoryLabel,
  impact,
}: SpendImpactCardProps) {
  const t = useT();
  const [covering, setCovering] = useState<number | null>(null);
  const { spentAfterCents, plannedCents, leftAfterCents } = impact;
  const hasPlan = plannedCents > 0;
  const short = leftAfterCents < 0;
  const over = hasPlan && short;

  return (
    <View style={[styles.card, !hasPlan && styles.cardNoPlan, over && styles.cardOver]}>
      <View style={styles.top}>
        <Text style={styles.name} numberOfLines={1}>
          {categoryLabel}
        </Text>
        <Text style={styles.amount}>
          {formatMoney(spentAfterCents)}
          <Text style={styles.muted}>
            {` ${hasPlan ? t('flow.ofPlanned', { amount: formatMoney(plannedCents) }) : t('flow.thisMonth')}`}
          </Text>
        </Text>
      </View>
      {hasPlan ? (
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              over && styles.fillOver,
              { width: `${Math.min(100, (spentAfterCents / plannedCents) * 100)}%` },
            ]}
          />
        </View>
      ) : null}
      <View style={styles.bottom}>
        <Text style={[styles.status, over && styles.statusOver]}>
          {!hasPlan
            ? t('flow.nothingPlanned')
            : over
              ? t('flow.overPlan', { amount: money(-leftAfterCents) })
              : t('flow.leftAfter', { amount: money(leftAfterCents) })}
        </Text>
        {short ? (
          <Pressable
            style={({ pressed }) => [styles.fix, pressed && styles.fixPressed]}
            onPress={() => setCovering(-leftAfterCents)}
            hitSlop={8}
          >
            <Text style={styles.fixText}>{t('flow.moveMoney')}</Text>
          </Pressable>
        ) : null}
      </View>
      {covering != null ? (
        <CoverSheet
          categoryId={categoryId}
          cents={covering}
          onClose={() => setCovering(null)}
        />
      ) : null}
    </View>
  );
}

// Its own component so the whole budget is read only once it is asked for.
function CoverSheet({
  categoryId,
  cents,
  onClose,
}: {
  categoryId: number;
  cents: number;
  onClose: () => void;
}) {
  const { itemsByGroup, unassignedCents, loading, setAssigned, moveAssigned } =
    useBudget(currentMonth());
  const target = Object.values(itemsByGroup)
    .flat()
    .find((i) => i.category.id === categoryId);
  if (loading || !target) return null;

  return (
    <TakeFromSheet
      cents={cents}
      targetName={target.category.name}
      sources={takeFromSources(itemsByGroup, categoryId, cents)}
      unassignedCents={unassignedCents}
      onPickUnassigned={() => {
        setAssigned(categoryId, target.assignedThisMonthCents + cents);
        onClose();
      }}
      onPick={(source) => {
        moveAssigned(source.category.id, categoryId, cents);
        onClose();
      }}
      onClose={onClose}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.positiveTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.positiveFaded,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 6,
  },
  cardNoPlan: { backgroundColor: colors.surface, borderColor: colors.border },
  cardOver: { backgroundColor: colors.negativeTint, borderColor: colors.negative },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 15, color: colors.text },
  amount: { fontSize: 15, fontWeight: '700', color: colors.text },
  muted: { fontWeight: '400', color: colors.textMuted },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.textMuted },
  fillOver: { backgroundColor: colors.negative },
  // Fixed height: the button coming and going must not move the form.
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    height: 28,
  },
  status: { flex: 1, fontSize: 12.5, fontWeight: '600', color: colors.textMuted },
  statusOver: { color: colors.negative },
  fix: {
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: colors.accent,
  },
  fixPressed: { opacity: 0.7 },
  fixText: { fontSize: 13, fontWeight: '700', color: colors.background },
});
