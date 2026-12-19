import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PromptModal } from '../../components/ui/PromptModal';
import { ScreenContainer } from '../../components/ui/ScreenContainer';
import { searchInputProps } from '../../components/ui/searchInputProps';
import { getDb } from '../../db/client';
import * as payeesRepo from '../../db/repositories/payeesRepo';
import type { PayeeUsage } from '../../db/repositories/payeesRepo';
import { useT } from '../../i18n';
import { useAppStore } from '../../state/useAppStore';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export function PayeesScreen() {
  const t = useT();
  const boardId = useAppStore((s) => s.currentBoardId);
  const dataVersion = useAppStore((s) => s.dataVersion);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [payees, setPayees] = useState<PayeeUsage[]>([]);
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<PayeeUsage | null>(null);

  const load = useCallback(async () => {
    setPayees(await payeesRepo.listPayeesWithUsage(await getDb(), boardId));
  }, [boardId]);
  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? payees.filter((p) => p.name.toLowerCase().includes(q)) : payees;
  }, [payees, query]);

  const submitRename = async (name: string) => {
    if (!renaming) return;
    const result = await payeesRepo.renameOrMergePayee(await getDb(), boardId, renaming.id, name);
    if (result === 'nameBelongsToAccount') {
      Alert.alert(t('payeePicker.renameBlockedTitle'), t('payeePicker.renameBlockedMessage'));
      return;
    }
    setRenaming(null);
    bumpDataVersion();
  };

  const confirmDelete = (p: PayeeUsage) =>
    Alert.alert(t('payees.deleteTitle', { name: p.name }), t('payees.deleteMessage', { count: p.count }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await payeesRepo.deletePayee(await getDb(), p.id);
          bumpDataVersion();
        },
      },
    ]);

  const open = (p: PayeeUsage) => {
    if (p.linkedAccountId != null) return;
    Alert.alert(p.name, undefined, [
      { text: t('common.rename'), onPress: () => setRenaming(p) },
      { text: t('common.delete'), style: 'destructive', onPress: () => confirmDelete(p) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  return (
    <ScreenContainer>
      <TextInput
        style={styles.search}
        placeholder={t('payees.search')}
        value={query}
        onChangeText={setQuery}
        placeholderTextColor={colors.textMuted}
        keyboardAppearance="dark"
        {...searchInputProps}
      />
      <Text style={styles.hint}>{t('payees.hint')}</Text>
      <FlatList
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        data={shown}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => open(item)}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.count}>
              {item.linkedAccountId != null ? t('payeePicker.accountBadge') : String(item.count)}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>{t('payees.empty')}</Text>}
      />
      <PromptModal
        visible={renaming != null}
        title={t('payeePicker.renameTitle')}
        hint={t('payeePicker.renameHint')}
        placeholder={t('payeePicker.renamePlaceholder')}
        initialValue={renaming?.name ?? ''}
        onCancel={() => setRenaming(null)}
        onSubmit={submitRename}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  search: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 15,
  },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm },
  list: { flex: 1, marginTop: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  name: { flex: 1, fontSize: 15, color: colors.text },
  count: { fontSize: 14, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: spacing.lg },
});
