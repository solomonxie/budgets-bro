import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import { useT } from '../../i18n';
import { useAppStore } from '../../state/useAppStore';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export function AllTransactionsRow({ onPress }: { onPress: () => void }) {
  const t = useT();
  const boardId = useAppStore((s) => s.currentBoardId);
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [count, setCount] = useState(0);
  useEffect(() => {
    (async () => setCount(await budgetsRepo.transactionCount(await getDb(), boardId)))();
  }, [boardId, dataVersion]);
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Text style={styles.label}>{t('flow.allTransactions')}</Text>
      <Text style={styles.count}>{`${count.toLocaleString('en-US')} ›`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 14,
  },
  label: { fontSize: 15, color: colors.text },
  count: { fontSize: 15, color: colors.textMuted },
});
