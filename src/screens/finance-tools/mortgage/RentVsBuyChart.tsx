import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { ScrubMarker, useChartScrub } from '../../../components/ui/chartScrub';
import { formatMoney, formatMoneyCompact } from '../../../domain/money';
import type { RentVsBuyYearRow } from '../../../finance-tools/rentVsBuy';
import { useT } from '../../../i18n';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

const HEIGHT = 140;
const PAD = 6;
const Y_AXIS_WIDTH = 44;
const MIN_YEARS = 10;
const DEFAULT_YEARS = 30;

interface Props {
  rows: RentVsBuyYearRow[];
  // Year 0: what each side holds on day one.
  buyStartCents: number;
  rentStartCents: number;
  breakEvenYear: number | null;
  inflationBps: number;
}

function yearStep(years: number): number {
  if (years <= 12) return 2;
  return years <= 30 ? 5 : 10;
}

// What each side is left holding, year by year, in today's money: buying
// (home equity plus what the cheaper months saved) against renting (the
// down-payment money kept and every month's difference invested).
function RentVsBuyChartView({
  rows,
  buyStartCents,
  rentStartCents,
  breakEvenYear,
  inflationBps,
}: Props) {
  const t = useT();
  const [width, setWidth] = useState(0);
  const [scrubYear, setScrubYear] = useState<number | null>(null);
  const years = Math.min(
    rows.length,
    breakEvenYear != null
      ? Math.max(MIN_YEARS, Math.ceil(breakEvenYear * 1.5))
      : DEFAULT_YEARS,
  );
  const { buy, rent } = useMemo(() => {
    const today = (cents: number, year: number) =>
      cents / Math.pow(1 + inflationBps / 10000, year);
    const shown = rows.slice(0, years);
    return {
      buy: [
        buyStartCents,
        ...shown.map((r) =>
          today(r.buyerEquityCents + r.buyerPortfolioCents, r.year),
        ),
      ],
      rent: [
        rentStartCents,
        ...shown.map((r) => today(r.renterPortfolioCents, r.year)),
      ],
    };
  }, [rows, years, buyStartCents, rentStartCents, inflationBps]);

  const { handlers } = useChartScrub({
    count: years + 1,
    chartWidth: width,
    onSelect: setScrubYear,
  });

  const lo = Math.min(0, ...buy, ...rent);
  const hi = Math.max(1, ...buy, ...rent);
  const x = (i: number) => (i / years) * width;
  const y = (cents: number) =>
    PAD + (1 - (cents - lo) / (hi - lo)) * (HEIGHT - 2 * PAD);
  const line = (points: number[]) =>
    points
      .map((c, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(c).toFixed(1)}`)
      .join(' ');
  const cross = breakEvenYear != null && breakEvenYear <= years;
  const yTicks = [hi, (hi + lo) / 2, lo];
  const step = yearStep(years);
  const xTicks = Array.from(
    { length: Math.floor(years / step) + 1 },
    (_, i) => i * step,
  );
  const scrubbed = scrubYear != null && scrubYear <= years ? scrubYear : null;

  return (
    <View style={styles.wrap}>
      {scrubbed != null ? (
        <Text style={styles.scrub} numberOfLines={1}>
          {t('mortgagePlan.rentChartYear', { years: scrubbed })} ·{' '}
          <Text style={{ color: colors.positive }}>
            {formatMoney(Math.round(buy[scrubbed]))}
          </Text>{' '}
          ·{' '}
          <Text style={{ color: colors.accent }}>
            {formatMoney(Math.round(rent[scrubbed]))}
          </Text>
        </Text>
      ) : (
        <Text style={styles.scrub}>{t('mortgagePlan.rentChartHint')}</Text>
      )}
      <View style={styles.row}>
        <View style={[styles.yAxis, { height: HEIGHT, width: Y_AXIS_WIDTH }]}>
          {yTicks.map((v, i) => (
            <Text key={i} style={[styles.yLabel, { top: y(v) - 7 }]}>
              {formatMoneyCompact(Math.round(v))}
            </Text>
          ))}
        </View>
        <View
          style={styles.chart}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          {...handlers}
        >
          {width > 0 ? (
            <Svg width={width} height={HEIGHT}>
              {yTicks.map((v, i) => (
                <Line
                  key={i}
                  x1={0}
                  y1={y(v)}
                  x2={width}
                  y2={y(v)}
                  stroke={colors.border}
                  strokeWidth={1}
                />
              ))}
              {xTicks.map((yr) => (
                <Line
                  key={yr}
                  x1={x(yr)}
                  y1={HEIGHT - 4}
                  x2={x(yr)}
                  y2={HEIGHT}
                  stroke={colors.textMuted}
                  strokeWidth={1}
                />
              ))}
              <Path d={line(rent)} stroke={colors.accent} strokeWidth={2} fill="none" />
              <Path d={line(buy)} stroke={colors.positive} strokeWidth={2} fill="none" />
              {cross && scrubbed == null ? (
                <Circle
                  cx={x(breakEvenYear)}
                  cy={y(buy[breakEvenYear])}
                  r={4}
                  fill={colors.positive}
                />
              ) : null}
              {scrubbed != null ? (
                <>
                  <ScrubMarker
                    x={x(scrubbed)}
                    y={y(buy[scrubbed])}
                    height={HEIGHT}
                    color={colors.positive}
                  />
                  <Circle
                    cx={x(scrubbed)}
                    cy={y(rent[scrubbed])}
                    r={4}
                    fill={colors.accent}
                  />
                </>
              ) : null}
            </Svg>
          ) : null}
        </View>
      </View>
      <View style={[styles.xAxis, { marginLeft: Y_AXIS_WIDTH }]}>
        {width > 0
          ? xTicks.map((yr) => (
              <Text
                key={yr}
                style={[
                  styles.xLabel,
                  { left: Math.min(Math.max(0, x(yr) - 16), width - 32) },
                ]}
              >
                {yr === 0
                  ? t('mortgagePlan.rentChartNow')
                  : t('mortgagePlan.rentChartYears', { years: yr })}
              </Text>
            ))
          : null}
      </View>
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: colors.positive }]}>
          — {t('mortgagePlan.rentChartBuy', { amount: formatMoney(Math.round(buy[years])) })}
        </Text>
        <Text style={[styles.legendText, { color: colors.accent }]}>
          — {t('mortgagePlan.rentChartRent', { amount: formatMoney(Math.round(rent[years])) })}
        </Text>
      </View>
    </View>
  );
}

// Skips a re-render when a slider elsewhere on the page moves.
export const RentVsBuyChart = memo(RentVsBuyChartView);

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  scrub: { fontSize: 12, color: colors.textMuted },
  row: { flexDirection: 'row' },
  yAxis: { position: 'relative' },
  yLabel: {
    position: 'absolute',
    right: 6,
    fontSize: 10,
    color: colors.textMuted,
  },
  chart: { flex: 1, height: HEIGHT },
  xAxis: { height: 14 },
  xLabel: {
    position: 'absolute',
    width: 32,
    textAlign: 'center',
    fontSize: 10,
    color: colors.textMuted,
  },
  legend: { gap: 2 },
  legendText: { fontSize: 11 },
});
