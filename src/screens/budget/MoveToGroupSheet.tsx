import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';

interface MoveToGroupSheetProps {
  name: string;
  groups: { id: number; name: string }[];
  currentGroupId: number;
  onPick: (groupId: number) => void;
  onClose: () => void;
}

export function MoveToGroupSheet({
  name,
  groups,
  currentGroupId,
  onPick,
  onClose,
}: MoveToGroupSheetProps) {
  const t = useT();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <BottomSheet title={t('budget.moveToGroupTitle', { name })} onClose={onClose}>
        {groups.map((g) => {
          const current = g.id === currentGroupId;
          return (
            <Pressable
              key={g.id}
              disabled={current}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => onPick(g.id)}
            >
              <Text style={[styles.name, current && styles.current]} numberOfLines={1}>
                {g.name}
              </Text>
              {current ? <Text style={styles.current}>✓</Text> : null}
            </Pressable>
          );
        })}
      </BottomSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.surface },
  name: { flex: 1, fontSize: 16, color: colors.text },
  current: { color: colors.textMuted },
});
