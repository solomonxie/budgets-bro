import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ScreenContainer } from '../../components/ui/ScreenContainer';
import { usePaymentReview } from '../../hooks/usePaymentReview';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import type { InsightsStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<InsightsStackParamList, 'InsightsHome'>;
type FeedScreen =
  | 'PaymentReview'
  | 'TrackedPrices'
  | 'PayeeTrend'
  | 'IncomeTrend'
  | 'CostOfLiving'
  | 'ExchangeInsights'
  | 'TaxInsights';

const FEED: {
  screen: FeedScreen;
  glyph: string;
  title: TranslationKey;
  desc: TranslationKey;
}[] = [
  { screen: 'PaymentReview', glyph: '📋', title: 'insights.paymentReview', desc: 'insights.paymentReviewDesc' },
  { screen: 'TrackedPrices', glyph: '🥚', title: 'insights.trackedPrices', desc: 'insights.trackedPricesDesc' },
  { screen: 'PayeeTrend', glyph: '🏪', title: 'insights.payeeTrend', desc: 'insights.payeeTrendDesc' },
  { screen: 'IncomeTrend', glyph: '💼', title: 'insights.incomeTrend', desc: 'insights.incomeTrendDesc' },
  { screen: 'CostOfLiving', glyph: '🏙️', title: 'insights.costOfLiving', desc: 'insights.costOfLivingDesc' },
  { screen: 'ExchangeInsights', glyph: '💱', title: 'insights.exchangeInsights', desc: 'insights.exchangeInsightsDesc' },
  { screen: 'TaxInsights', glyph: '🧾', title: 'insights.taxInsights', desc: 'insights.taxInsightsDesc' },
];

export function InsightsScreen() {
  const { t } = useI18n();
  const navigation = useNavigation<Nav>();
  const { dueCount: decideCount, todoDueCount: todoCount } = usePaymentReview();
  const reviewDue = [
    decideCount > 0 ? t('qbr.bannerDecide', { count: decideCount }) : null,
    todoCount > 0 ? t('qbr.bannerTodo', { count: todoCount }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ScreenContainer scroll>
      {reviewDue ? (
        <Pressable style={styles.banner} onPress={() => navigation.navigate('PaymentReview')}>
          <Text style={styles.bannerText} numberOfLines={1}>
            {t('qbr.banner', { items: reviewDue })}
          </Text>
          <Text style={styles.bannerArrow}>›</Text>
        </Pressable>
      ) : null}
      {FEED.map((item) => {
        const due = item.screen === 'PaymentReview' && reviewDue !== '';
        return (
          <Pressable
            key={item.screen}
            style={styles.card}
            onPress={() => navigation.navigate(item.screen)}
          >
            <View style={styles.cardMain}>
              <Text style={styles.title} numberOfLines={1}>
                {`${item.glyph}  ${t(item.title)}`}
              </Text>
              <Text style={[styles.desc, due && styles.descDue]} numberOfLines={1}>
                {due ? reviewDue : t(item.desc)}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      })}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  cardMain: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  desc: { fontSize: 13, color: colors.textMuted },
  descDue: { color: colors.amber },
  chevron: { fontSize: 18, color: colors.textMuted },
  // Same look as FlaggedBanner: a decision is waiting.
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.amberTint,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  bannerText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.amber },
  bannerArrow: { fontSize: 18, color: colors.amber },
});
