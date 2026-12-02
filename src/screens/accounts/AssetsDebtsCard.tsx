import { StyleSheet, Text, View } from 'react-native';
import type { NetWorth } from '../../domain/accountKind';
import { formatMoney } from '../../domain/money';
import { useI18n } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

// Bars scaled to the larger side, so the two read against each other.
export function AssetsDebtsCard({ netWorth }: { netWorth: NetWorth }) {
  const { t } = useI18n();
  const { assetsCents, debtsCents } = netWorth;
  const scale = Math.max(assetsCents, debtsCents, 1);
  const owedPercent =
    assetsCents > 0 && debtsCents > 0
      ? Math.round((debtsCents / assetsCents) * 100)
      : null;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{t('accounts.assetsVsDebts')}</Text>
      <Side
        label={t('accounts.assets')}
        cents={assetsCents}
        fraction={Math.max(0, assetsCents) / scale}
        barStyle={styles.assetBar}
      />
      <Side
        label={t('accounts.debts')}
        cents={debtsCents}
        fraction={Math.max(0, debtsCents) / scale}
        barStyle={styles.debtBar}
      />
      {debtsCents <= 0 ? (
        <Text style={styles.note}>{t('accounts.debtFree')}</Text>
      ) : owedPercent != null ? (
        <Text style={styles.note}>
          {t('accounts.debtShare', { rate: `${owedPercent}%` })}
        </Text>
      ) : null}
    </View>
  );
}

function Side({
  label,
  cents,
  fraction,
  barStyle,
}: {
  label: string;
  cents: number;
  fraction: number;
  barStyle: object;
}) {
  return (
    <View style={styles.side}>
      <View style={styles.sideRow}>
        <Text style={styles.sideLabel}>{label}</Text>
        <Text style={styles.sideValue}>{formatMoney(cents)}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, barStyle, { width: `${fraction * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  heading: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  side: { gap: 4 },
  sideRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sideLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  sideValue: { fontSize: 14, fontWeight: '700', color: colors.text },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  bar: { height: 6, borderRadius: 3 },
  assetBar: { backgroundColor: colors.positive },
  debtBar: { backgroundColor: colors.negative },
  note: { fontSize: 12, color: colors.textMuted },
});
