import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { formatMoney, formatMoneyExact } from '../../domain/money';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import type { CategoryBudgetItem } from '../../hooks/useBudget';

export interface Suggestion {
  item: CategoryBudgetItem;
  cents: number;
}

// Cover the shortfalls, biggest first, until the unplanned cash runs out.
export function suggestAssignments(
  over: CategoryBudgetItem[],
  unassignedCents: number,
): Suggestion[] {
  let left = unassignedCents;
  const out: Suggestion[] = [];
  for (const item of [...over].sort((a, b) => a.balanceCents - b.balanceCents)) {
    const cents = Math.min(-item.balanceCents, left);
    if (cents <= 0) continue;
    out.push({ item, cents });
    left -= cents;
  }
  return out;
}

interface Props {
  unassignedCents: number;
  suggestions: Suggestion[];
  onApply: () => void;
  onPick: () => void;
  onAccount: () => void;
  onClose: () => void;
}

export function AssignUnplannedSheet({
  unassignedCents,
  suggestions,
  onApply,
  onPick,
  onAccount,
  onClose,
}: Props) {
  const t = useT();
  const total = suggestions.reduce((s, x) => s + x.cents, 0);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <BottomSheet
        title={t('flow.assignTitle', { amount: formatMoneyExact(unassignedCents) })}
        onClose={onClose}
      >
        {suggestions.length > 0 ? (
          <>
            <Text style={styles.cap}>{t('flow.assignSuggested')}</Text>
            {suggestions.map((s) => (
              <Pressable key={s.item.category.id} style={styles.row} onPress={onApply}>
                <Text style={styles.name} numberOfLines={1}>
                  {s.item.category.icon ? `${s.item.category.icon} ` : ''}
                  {s.item.category.name}{' '}
                  <Text style={styles.short}>
                    {t('flow.assignShort', { amount: formatMoney(-s.item.balanceCents) })}
                  </Text>
                </Text>
                <Text style={styles.plus}>+{formatMoney(s.cents)}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.apply} onPress={onApply}>
              <Text style={styles.applyText}>
                {t('flow.assignApply', { amount: formatMoney(total) })}
              </Text>
            </Pressable>
          </>
        ) : null}
        <Pressable style={styles.row} onPress={onPick}>
          <Text style={styles.name}>{t('flow.assignPick')}</Text>
          <Text style={styles.chev}>›</Text>
        </Pressable>
        <Pressable style={styles.row} onPress={onAccount}>
          <Text style={styles.name}>{t('flow.assignToAccount')}</Text>
          <Text style={styles.chev}>›</Text>
        </Pressable>
      </BottomSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cap: {
    fontSize: 12,
    color: colors.textMuted,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: { flex: 1, fontSize: 16, color: colors.text },
  short: { fontSize: 13, color: colors.negative },
  plus: { fontSize: 16, fontWeight: '600', color: colors.accent },
  chev: { fontSize: 18, color: colors.textMuted },
  apply: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    margin: spacing.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applyText: { fontSize: 16, fontWeight: '700', color: '#1A1405' },
});
