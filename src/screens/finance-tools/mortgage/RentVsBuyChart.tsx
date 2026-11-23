import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { formatMoney } from '../../../domain/money';
import type { RentVsBuyYearRow } from '../../../finance-tools/rentVsBuy';
import { useT } from '../../../i18n';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

const HEIGHT = 140;
const PAD = 6;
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

  return (
    <View style={styles.wrap}>
      <View
        style={styles.chart}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Line
              x1={0}
              y1={y(0)}
              x2={width}
              y2={y(0)}
              stroke={colors.border}
              strokeWidth={1}
            />
            <Path d={line(rent)} stroke={colors.accent} strokeWidth={2} fill="none" />
            <Path d={line(buy)} stroke={colors.positive} strokeWidth={2} fill="none" />
            {cross ? (
              <Circle
                cx={x(breakEvenYear)}
                cy={y(buy[breakEvenYear])}
                r={4}
                fill={colors.positive}
              />
            ) : null}
          </Svg>
        ) : null}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisText}>{t('mortgagePlan.rentChartNow')}</Text>
        <Text style={styles.axisText}>
          {t('mortgagePlan.rentChartYears', { years })}
        </Text>
      </View>
      <View style={styles.legend}>
        <Text style={[styles.axisText, { color: colors.positive }]}>
          — {t('mortgagePlan.rentChartBuy', { amount: formatMoney(Math.round(buy[years])) })}
        </Text>
        <Text style={[styles.axisText, { color: colors.accent }]}>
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
  chart: { height: HEIGHT },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisText: { fontSize: 11, color: colors.textMuted },
  legend: { gap: 2 },
});
