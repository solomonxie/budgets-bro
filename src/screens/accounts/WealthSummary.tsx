import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AccountWithBalance } from '../../db/repositories/accountsRepo';
import type { NetWorth } from '../../domain/accountKind';
import { currentMonth } from '../../domain/month';
import { useRunway } from '../../hooks/useRunway';
import { useBabyStepsProgress } from '../../hooks/useBabyStepsProgress';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { LEVEL_COLOR, LEVEL_KEY, RunwayCard } from '../insights/RunwayCard';
import { onDemoRunwayOpen } from '../../demo/demoEvents';
import { debtRatioPercent, latestRunway } from './wealthStats';

const STEP_TITLES: TranslationKey[] = [
  'babySteps.step1Title',
  'babySteps.step2Title',
  'babySteps.step3Title',
  'babySteps.step4Title',
  'babySteps.step5Title',
  'babySteps.step6Title',
  'babySteps.step7Title',
];

// Runway and Debt ratio tiles, then the Baby Steps ribbon. Both reads are
// async; tiles show a dash until they land.
export const WealthSummary = memo(function WealthSummary({
  netWorth,
  accounts,
  onOpenBabySteps,
}: {
  netWorth: NetWorth;
  accounts: AccountWithBalance[];
  onOpenBabySteps: () => void;
}) {
  const { t } = useI18n();
  const runway = latestRunway(useRunway());
  const steps = useBabyStepsProgress(accounts);
  const [runwayOpen, setRunwayOpen] = useState(false);
  useEffect(() => onDemoRunwayOpen(() => setRunwayOpen(true)), []);
  const ratio = debtRatioPercent(netWorth.assetsCents, netWorth.debtsCents);

  const current = steps?.current ?? null;
  const nextTitle =
    steps == null || current == null
      ? null
      : t(
          steps.nextIsDownPayment
            ? 'babySteps.step3bTitle'
            : STEP_TITLES[current],
        );

  return (
    <>
      <View style={styles.card}>
        <Pressable
          style={({ pressed }) => [styles.tiles, pressed && styles.pressed]}
          onPress={() => setRunwayOpen((o) => !o)}
        >
          <View style={styles.stat}>
            <Text style={styles.label}>{t('runway.title')}</Text>
            <Text style={styles.value}>
              {runway
                ? t('accounts.runwayShort', { count: runway.months.toFixed(1) })
                : '—'}
            </Text>
            <Text
              style={[styles.sub, runway && { color: LEVEL_COLOR[runway.level] }]}
              numberOfLines={1}
            >
              {runway ? t(LEVEL_KEY[runway.level]) : ' '}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.stat}>
            <Text style={styles.label}>{t('accounts.debtRatio')}</Text>
            <Text style={styles.value}>{ratio == null ? '—' : `${ratio}%`}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {ratio === 0 ? t('accounts.debtFree') : t('accounts.ofAssets')}
            </Text>
          </View>
        </Pressable>
        {runwayOpen ? (
          <View style={styles.unfolded}>
            <RunwayCard selectedMonth={currentMonth()} embedded />
          </View>
        ) : null}
      </View>

      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        onPress={onOpenBabySteps}
      >
        <View style={styles.ribbonHeader}>
          <Text style={styles.label}>{t('insights.babySteps')}</Text>
          {steps ? (
            <Text style={styles.stepOf}>
              {current == null
                ? t('accounts.allStepsDone')
                : t('accounts.stepOf', { n: current + 1 })}
            </Text>
          ) : null}
        </View>
        <View style={styles.segments}>
          {STEP_TITLES.map((key, i) => (
            <View
              key={key}
              style={[
                styles.segment,
                steps?.done[i] && styles.segmentDone,
                i === current && styles.segmentCurrent,
              ]}
            />
          ))}
        </View>
        <Text style={styles.next} numberOfLines={1}>
          {nextTitle ? (
            <>
              {t('accounts.nextStep')}{' '}
              <Text style={styles.nextTitle}>{nextTitle}</Text>
            </>
          ) : (
            ' '
          )}
        </Text>
      </Pressable>
    </>
  );
});

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: 2 },
  divider: { width: 1, backgroundColor: colors.border },
  unfolded: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.sm,
  },
  pressed: { opacity: 0.6 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  value: { fontSize: 26, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  ribbonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepOf: { fontSize: 13, fontWeight: '700', color: colors.accent },
  segments: { flexDirection: 'row', gap: 4 },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  segmentDone: { backgroundColor: colors.positive },
  segmentCurrent: { backgroundColor: colors.accent },
  next: { fontSize: 14, color: colors.text },
  nextTitle: { fontWeight: '700' },
});
