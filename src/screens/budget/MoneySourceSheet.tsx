import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../components/ui/BottomSheet';
import type { CategoryBudgetItem } from '../../hooks/useBudget';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { signedMoneyExact } from './flowFormat';

interface MoneySourceSheetProps {
  title: string;
  // What the pick would gain, or lose when negative.
  changeCents: number;
  unassignedCents: number;
  categories: CategoryBudgetItem[];
  // null = Unplanned.
  selectedId: number | null;
  onPick: (categoryId: number | null) => void;
  onClose: () => void;
}

export function MoneySourceSheet({
  title,
  changeCents,
  unassignedCents,
  categories,
  selectedId,
  onPick,
  onClose,
}: MoneySourceSheetProps) {
  const t = useT();
  const rows = [
    { id: null, name: t('budget.breakdownUnassigned'), cents: unassignedCents },
    ...categories.map(({ category, balanceCents }) => ({
      id: category.id,
      name: category.icon ? `${category.icon} ${category.name}` : category.name,
      cents: balanceCents,
    })),
  ];
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <BottomSheet title={title} onClose={onClose}>
        {rows.map((row) => (
          <Pressable
            key={row.id ?? 'unplanned'}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => onPick(row.id)}
          >
            <Text
              style={[styles.name, row.id === selectedId && styles.selected]}
              numberOfLines={1}
            >
              {row.name}
            </Text>
            <View style={styles.amounts}>
              <Text style={[styles.amount, row.cents < 0 && styles.negative]}>
                {signedMoneyExact(row.cents)}
              </Text>
              {changeCents !== 0 ? (
                <Text style={styles.after}>
                  → {signedMoneyExact(row.cents + changeCents)}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))}
      </BottomSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.surface },
  name: { flex: 1, fontSize: 16, color: colors.text },
  selected: { color: colors.accent, fontWeight: '600' },
  amounts: { alignItems: 'flex-end' },
  amount: { fontSize: 16, fontWeight: '600', color: colors.text },
  negative: { color: colors.negative },
  after: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
});
