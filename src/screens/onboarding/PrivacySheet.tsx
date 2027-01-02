import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useT } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export const SOURCE_URL = 'https://github.com/solomonxie/wealth-worth';

const ITEMS: { icon: string; tint: string; title: TranslationKey; body: TranslationKey }[] = [
  { icon: '📱', tint: 'rgba(59,130,246,0.2)', title: 'privacy.deviceTitle', body: 'privacy.deviceBody' },
  { icon: '☁️', tint: 'rgba(139,92,246,0.2)', title: 'privacy.icloudTitle', body: 'privacy.icloudBody' },
  { icon: '🌐', tint: 'rgba(234,179,8,0.2)', title: 'privacy.lookupTitle', body: 'privacy.lookupBody' },
  { icon: '🧑‍💻', tint: 'rgba(52,211,153,0.2)', title: 'privacy.openSourceTitle', body: 'privacy.openSourceBody' },
];

export function PrivacySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      allowSwipeDismissal
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.sheet} edges={['bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.lock}>
            <Text style={styles.lockIcon}>🔒</Text>
          </View>
          <Text style={styles.title} accessibilityRole="header">{t('privacy.title')}</Text>
          <Text style={styles.sub}>{t('privacy.sub')}</Text>
          {ITEMS.map((item) => (
            <View key={item.title} style={styles.item}>
              <View style={[styles.icon, { backgroundColor: item.tint }]}>
                <Text style={styles.iconText}>{item.icon}</Text>
              </View>
              <View style={styles.itemMain}>
                <Text style={styles.itemTitle}>{t(item.title)}</Text>
                <Text style={styles.itemBody}>{t(item.body)}</Text>
                {item.title === 'privacy.openSourceTitle' ? (
                  <Pressable accessibilityRole="link" hitSlop={8} onPress={() => Linking.openURL(SOURCE_URL)}>
                    <Text style={styles.link}>{SOURCE_URL.replace('https://', '')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
        <Pressable accessibilityRole="button" style={styles.button} onPress={onClose}>
          <Text style={styles.buttonText}>{t('privacy.gotIt')}</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg + spacing.sm, paddingBottom: spacing.md },
  lock: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(52,211,153,0.16)',
    marginBottom: 12,
  },
  lockIcon: { fontSize: 28 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 6 },
  sub: { fontSize: 14, lineHeight: 19, color: colors.textMuted, textAlign: 'center', marginBottom: 20 },
  item: { flexDirection: 'row', gap: 12, marginBottom: spacing.md },
  icon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 16 },
  itemMain: { flex: 1, gap: 1 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemBody: { fontSize: 14, lineHeight: 19, color: colors.textMuted },
  link: { fontSize: 14, lineHeight: 19, color: colors.accent },
  button: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
  },
  buttonText: { fontSize: 16, fontWeight: '700', color: colors.background },
});
