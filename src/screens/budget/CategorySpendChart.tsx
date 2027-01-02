import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { AVERAGE_MONTHS, trailingAverages } from '../../domain/categoryTrends';
import { formatMoney } from '../../domain/money';
import { currentMonth, formatMonthShort } from '../../domain/month';
import { localeTag, useI18n } from '../../i18n';
import { colors } from '../../theme/colors';

const HEIGHT = 128;
const TOP = 14;
const BASE = 104;
const INSET = 12;

interface CategorySpendChartProps {
  // The months drawn.
  months: string[];
  // Spent per month, led by the months the first average needs; null while
  // loading, with the space already held.
  series: number[] | null;
}

export function CategorySpendChart({ months, series }: CategorySpendChartProps) {
  const { t, language } = useI18n();
  const locale = localeTag(language);
  const [width, setWidth] = useState(0);

  const spent = series?.slice(-months.length) ?? [];
  // A month still running would drag the average down.
  const averages = trailingAverages(series ?? []).slice(
    0,
    months.filter((m) => m < currentMonth()).length,
  );
  const max = Math.max(1, ...spent);
  const last = months.length - 1;
  const x = (i: number) => INSET + (i * (width - INSET * 2)) / last;
  const y = (v: number) => BASE - (v / max) * (BASE - TOP);
  const points = (values: number[]) =>
    values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const latestAverage = averages.at(-1);

  return (
    <View>
      <View style={styles.legend}>
        <View style={styles.solid} />
        <Text style={styles.legendText}>{t('flow.spent')}</Text>
        <View style={styles.dots}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.dot} />
          ))}
        </View>
        <Text style={styles.legendText}>
          {t('flow.movingAverage', {
            count: String(AVERAGE_MONTHS),
            amount: latestAverage == null ? '' : formatMoney(latestAverage),
          })}
        </Text>
      </View>
      <View
        style={styles.chart}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && series ? (
          <Svg width={width} height={HEIGHT}>
            <Line x1={0} x2={width} y1={BASE} y2={BASE} stroke={colors.border} />
            <Polygon
              points={`${x(0)},${BASE} ${points(spent)} ${x(last)},${BASE}`}
              fill={colors.accent}
              fillOpacity={0.08}
            />
            <Polyline
              points={points(averages)}
              fill="none"
              stroke={colors.textMuted}
              strokeWidth={2}
              strokeDasharray="0.1 5"
              strokeLinecap="round"
            />
            <Polyline
              points={points(spent)}
              fill="none"
              stroke={colors.accent}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle
              cx={x(last)}
              cy={y(spent[last])}
              r={4.5}
              fill={colors.accent}
              stroke={colors.surface}
              strokeWidth={2}
            />
            {months.map((m, i) => (
              <SvgText
                key={m}
                x={x(i)}
                y={122}
                fontSize={10}
                fontWeight={i === last ? '600' : '400'}
                fill={i === last ? colors.text : colors.textMuted}
                textAnchor="middle"
              >
                {formatMonthShort(m, locale)}
              </SvgText>
            ))}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  legendText: { fontSize: 11, color: colors.textMuted },
  solid: { width: 16, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  dots: { flexDirection: 'row', gap: 3, marginLeft: 10 },
  dot: { width: 2, height: 2, borderRadius: 1, backgroundColor: colors.textMuted },
  chart: { height: HEIGHT },
});
