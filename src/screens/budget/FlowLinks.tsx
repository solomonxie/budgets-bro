import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { slimBanner } from '../../components/ui/slimBanner';
import { getDb } from '../../db/client';
import * as settingsRepo from '../../db/repositories/settingsRepo';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { CategoryTrends } from './CategoryTrends';
import { TopCategories } from './TopCategories';
import { WhereItWent } from './WhereItWent';
import { parseOpenLinks, serializeOpenLinks, type FlowLinkId } from './flowLinkState';

const OPEN_KEY = 'flow_links_open';

const LINKS: { id: FlowLinkId; glyph: string; label: TranslationKey }[] = [
  { id: 'where', glyph: '📊', label: 'flow.whereItWent' },
  { id: 'trends', glyph: '📈', label: 'flow.categoryTrends' },
  { id: 'top', glyph: '🏆', label: 'flow.topCategories' },
];

export function FlowLinkRow({
  glyph,
  label,
  open,
  onPress,
}: {
  glyph: string;
  label: string;
  open: boolean;
  onPress: () => void;
}) {
  const { t } = useI18n();
  return (
    <Pressable style={styles.link} onPress={onPress}>
      <Text style={styles.label} numberOfLines={1}>
        {`${glyph} ${label}`}
      </Text>
      <Text style={styles.action}>
        {open ? t('flow.hideLink') : t('flow.showLink')}
      </Text>
    </Pressable>
  );
}

export function FlowLinks({ month }: { month: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Set<FlowLinkId>>(new Set());
  useEffect(() => {
    (async () => {
      const db = await getDb();
      setOpen(parseOpenLinks(await settingsRepo.getSetting(db, OPEN_KEY)));
    })();
  }, []);

  const toggle = async (id: FlowLinkId) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpen(next);
    const db = await getDb();
    await settingsRepo.setSetting(db, OPEN_KEY, serializeOpenLinks(next));
  };

  return (
    <>
      {LINKS.map((link) => {
        const isOpen = open.has(link.id);
        return (
          <View key={link.id} style={styles.group}>
            <FlowLinkRow
              glyph={link.glyph}
              label={t(link.label)}
              open={isOpen}
              onPress={() => toggle(link.id)}
            />
            {isOpen && link.id === 'where' ? <WhereItWent month={month} /> : null}
            {isOpen && link.id === 'trends' ? (
              <CategoryTrends month={month} />
            ) : null}
            {isOpen && link.id === 'top' ? <TopCategories month={month} /> : null}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  link: {
    ...slimBanner.banner,
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  label: { ...slimBanner.text, flex: 1, fontWeight: '600', color: colors.text },
  action: { ...slimBanner.text, fontWeight: '700', color: colors.accent },
});
