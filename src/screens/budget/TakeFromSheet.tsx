import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { formatMoneyExact } from '../../domain/money';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import type { CategoryBudgetItem } from '../../hooks/useBudget';

interface TakeFromSheetProps {
  cents: number;
  targetName: string;
  // Every other category with at least `cents` available, richest first.
  sources: CategoryBudgetItem[];
  // Unassigned cash on hand; offered as a source when it covers `cents`.
  unassignedCents: number;
  onPickUnassigned: () => void;
  onPick: (source: CategoryBudgetItem) => void;
  onClose: () => void;
}

export function takeFromSources(
  itemsByGroup: Record<number, CategoryBudgetItem[]>,
  targetId: number,
  cents: number,
): CategoryBudgetItem[] {
  return Object.values(itemsByGroup)
    .flat()
    .filter((i) => i.category.id !== targetId && i.balanceCents >= cents)
    .sort((a, b) => b.balanceCents - a.balanceCents);
}

export function TakeFromSheet({
  cents,
  targetName,
  sources,
  unassignedCents,
  onPickUnassigned,
  onPick,
  onClose,
}: TakeFromSheetProps) {
  const t = useT();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <BottomSheet
        title={t('budget.takeFromTitle', { name: targetName })}
        onClose={onClose}
      >
        <Text style={styles.short}>
          {t('budget.takeFromShort', { amount: formatMoneyExact(cents) })}
        </Text>
        <Text style={styles.prompt}>
          {t('budget.takeFromPrompt', { amount: formatMoneyExact(cents) })}
        </Text>
        {unassignedCents >= cents ? (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={onPickUnassigned}
          >
            <View style={styles.nameCol}>
              <Text style={styles.name} numberOfLines={1}>
                {t('budget.breakdownUnassigned')}
              </Text>
              <Text style={styles.hint}>{t('budget.takeFromHintUnplanned')}</Text>
            </View>
            <View style={styles.amountCol}>
              <Text style={styles.available}>{formatMoneyExact(unassignedCents)}</Text>
              <Text style={styles.after}>→ {formatMoneyExact(unassignedCents - cents)}</Text>
            </View>
          </Pressable>
        ) : null}
        {sources.map((s) => (
          <Pressable
            key={s.category.id}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => onPick(s)}
          >
            <Text style={styles.name} numberOfLines={1}>
              {s.category.icon ? `${s.category.icon} ` : ''}
              {s.category.name}
            </Text>
            <View style={styles.amountCol}>
              <Text style={styles.available}>{formatMoneyExact(s.balanceCents)}</Text>
              <Text style={styles.after}>→ {formatMoneyExact(s.balanceCents - cents)}</Text>
            </View>
          </Pressable>
        ))}
        {sources.length === 0 && unassignedCents < cents ? (
          <Text style={styles.empty}>
            {t('budget.takeFromNone', { amount: formatMoneyExact(cents) })}
          </Text>
        ) : null}
      </BottomSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  rowPressed: { backgroundColor: colors.surface },
  name: { flex: 1, fontSize: 16, color: colors.text },
  nameCol: { flex: 1 },
  amountCol: { alignItems: 'flex-end' },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  after: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  short: { fontSize: 13, color: colors.negative, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  prompt: { fontSize: 13, color: colors.textMuted, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  available: { fontSize: 16, fontWeight: '600', color: colors.positive },
  empty: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    padding: spacing.md,
  },
});
