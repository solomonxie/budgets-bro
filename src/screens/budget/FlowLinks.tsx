import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../components/ui/BottomSheet';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { CategoryTrends } from './CategoryTrends';
import { TopCategories } from './TopCategories';
import { WhereItWent } from './WhereItWent';
import type { FlowLinkId } from './flowLinkState';

const ICON_PATHS: Record<FlowLinkId, string[]> = {
  where: ['M5 20V12M12 20V5M19 20V9'],
  trends: ['M3 17l6-6 4 4 8-9', 'M15 6h6v6'],
  top: ['M4 6h16M4 12h11M4 18h6'],
};

const LINKS: { id: FlowLinkId; label: TranslationKey }[] = [
  { id: 'where', label: 'flow.whereItWent' },
  { id: 'trends', label: 'flow.categoryTrends' },
  { id: 'top', label: 'flow.topCategories' },
];

export function FlowLinks({ month }: { month: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<FlowLinkId | null>(null);

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{t('flow.insights')}</Text>
      <View style={styles.tiles}>
        {LINKS.map((link) => (
          <Pressable
            key={link.id}
            style={styles.tile}
            onPress={() => setOpen(open === link.id ? null : link.id)}
          >
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
              {ICON_PATHS[link.id].map((d) => (
                <Path
                  key={d}
                  d={d}
                  stroke={colors.textMuted}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </Svg>
            <Text style={styles.tileText}>{t(link.label)}</Text>
          </Pressable>
        ))}
      </View>
      {open ? (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpen(null)}>
          <BottomSheet
            title={t(LINKS.find((l) => l.id === open)!.label)}
            onClose={() => setOpen(null)}
            doneLabel={t('common.done')}
            tall
          >
            {open === 'where' ? <WhereItWent month={month} /> : null}
            {open === 'trends' ? <CategoryTrends month={month} /> : null}
            {open === 'top' ? <TopCategories month={month} /> : null}
          </BottomSheet>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.lg, gap: spacing.sm },
  title: { fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: colors.textMuted },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
    backgroundColor: colors.surface,
    borderRadius: 14,
  },
  tileText: { fontSize: 13, color: colors.text, textAlign: 'center' },
});
