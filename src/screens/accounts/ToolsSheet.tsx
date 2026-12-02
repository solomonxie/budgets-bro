import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { searchInputProps } from '../../components/ui/searchInputProps';
import { useT } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { TOOLS, TOOL_GROUPS, filterTools } from './toolsCatalog';
import type { ToolTarget } from './toolsCatalog';

// Mounted only while open; the caller unmounts it on close.
export function ToolsSheet({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (target: ToolTarget) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterTools(TOOLS, query, t), [query, t]);

  const searchBox = (
    <View style={styles.searchWrap}>
      <Text style={styles.searchIcon}>⌕</Text>
      <TextInput
        style={styles.searchInput}
        placeholder={t('tools.search')}
        placeholderTextColor={colors.textMuted}
        keyboardAppearance="dark"
        value={query}
        onChangeText={setQuery}
        returnKeyType="done"
        {...searchInputProps}
      />
    </View>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <BottomSheet
        title={t('tools.title')}
        onClose={onClose}
        doneLabel={t('common.done')}
        tall
        stickyContent={searchBox}
      >
        {shown.length === 0 ? (
          <Text style={styles.empty}>{t('tools.empty')}</Text>
        ) : null}
        {TOOL_GROUPS.map(({ group, labelKey }) => {
          const entries = shown.filter((e) => e.group === group);
          if (entries.length === 0) return null;
          return (
            <View key={group} style={styles.group}>
              <Text style={styles.groupLabel}>{t(labelKey)}</Text>
              <View style={styles.grid}>
                {entries.map((e) => (
                  <Pressable
                    key={e.id}
                    style={({ pressed }) => [
                      styles.tile,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => onOpen(e.target)}
                  >
                    <Text style={styles.glyph}>{e.glyph}</Text>
                    <View style={styles.tileText}>
                      <Text style={styles.title} numberOfLines={1}>
                        {t(e.titleKey)}
                      </Text>
                      <Text style={styles.sub} numberOfLines={1}>
                        {t(e.subtitleKey)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </BottomSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  searchIcon: { fontSize: 16, color: colors.textMuted },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  empty: { color: colors.textMuted, fontSize: 14, paddingVertical: spacing.md },
  group: { gap: spacing.xs, marginTop: spacing.sm },
  groupLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  tile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  pressed: { opacity: 0.6 },
  glyph: { fontSize: 22 },
  tileText: { flex: 1 },
  title: { fontSize: 14, fontWeight: '600', color: colors.text },
  sub: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
});
