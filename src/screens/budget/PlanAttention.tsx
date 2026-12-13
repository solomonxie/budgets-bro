import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '../../domain/money';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import type { CategoryBudgetItem } from '../../hooks/useBudget';

interface PlanAttentionProps {
  over: CategoryBudgetItem[];
  unassignedCents: number;
  onFixOver: (item: CategoryBudgetItem) => void;
  onAssign: () => void;
}

export function PlanAttention({ over, unassignedCents, onFixOver, onAssign }: PlanAttentionProps) {
  const t = useT();
  return (
    <View>
      {over.map((item) => (
        <Pressable key={item.category.id} style={[styles.row, styles.red]} onPress={() => onFixOver(item)}>
          <Text style={[styles.text, styles.redText]} numberOfLines={1}>
            {t('flow.overRow', {
              name: item.category.name,
              amount: formatMoney(-item.balanceCents),
            })}
          </Text>
          <Text style={[styles.fix, styles.redText]}>{t('flow.fix')}</Text>
        </Pressable>
      ))}
      {unassignedCents > 0 ? (
        <Pressable style={[styles.row, styles.gold]} onPress={onAssign}>
          <Text style={[styles.text, styles.goldText]} numberOfLines={1}>
            {t('flow.unplannedRow', { amount: formatMoney(unassignedCents) })}
          </Text>
          <Text style={[styles.fix, styles.goldText]}>{t('flow.assign')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  red: { backgroundColor: colors.negativeTint, borderColor: 'rgba(248,113,113,0.3)' },
  gold: { backgroundColor: '#2A2412', borderColor: '#4A3F1C' },
  text: { flex: 1, fontSize: 14 },
  fix: { fontSize: 14, fontWeight: '700' },
  redText: { color: colors.negative },
  goldText: { color: colors.accent },
});
