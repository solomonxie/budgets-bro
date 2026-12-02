import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Line, Polygon, Polyline } from 'react-native-svg';
import { MovingAverageLine } from '../../components/ui/AverageLine';
import { ScrubMarker, useChartScrub } from '../../components/ui/chartScrub';
import {
  buildTrendSeries,
  priorAverages,
  stackBands,
} from '../../domain/categoryTrends';
import { formatMonthLabel, formatMonthShort } from '../../domain/month';
import { formatMoney, formatMoneyCompact } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { useCategoryTrend } from './flowInsightsData';

const MONTH_WIDTH = 44;
const Y_AXIS_WIDTH = 44;
const CHART_HEIGHT = 130;

export function CategoryTrends({ month }: { month: string }) {
  const { t, language } = useI18n();
  const locale = localeTag(language);
  const data = useCategoryTrend(month);
  const trendMonths = useMemo(() => data?.months ?? [], [data]);
  const { width: windowWidth } = useWindowDimensions();
  const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const series = useMemo(
    () =>
      buildTrendSeries(
        data?.points ?? [],
        trendMonths,
        t('transactions.allOthers'),
      ).map((s) => ({
        ...s,
        color:
          s.colorIndex == null ? colors.textMuted : colors.series[s.colorIndex],
      })),
    [data, trendMonths, t],
  );

  const chart = useMemo(() => {
    const visible = series.filter((s) => !hiddenIds.has(s.categoryId));
    const monthTotals = trendMonths.map((_, i) =>
      visible.reduce((sum, s) => sum + s.values[i], 0),
    );
    const colorById = new Map(visible.map((s) => [s.categoryId, s.color]));
    const bands = stackBands(visible, trendMonths.length).map((b) => ({
      ...b,
      color: colorById.get(b.categoryId)!,
    }));
    return {
      monthTotals,
      bands,
      benchmarks: priorAverages(monthTotals),
      maxValue: Math.max(1, ...monthTotals),
    };
  }, [series, hiddenIds, trendMonths]);

  const toggleVisible = (categoryId: number) =>
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });

  const fittedWidth = Math.max(
    200,
    windowWidth - spacing.md * 4 - Y_AXIS_WIDTH,
  );
  const chartWidth = Math.max(fittedWidth, trendMonths.length * MONTH_WIDTH);
  const pointX = (i: number) =>
    trendMonths.length > 1
      ? (i / (trendMonths.length - 1)) * chartWidth
      : chartWidth / 2;
  const pointY = (v: number) =>
    CHART_HEIGHT - (v / chart.maxValue) * (CHART_HEIGHT - 8) - 4;
  const yTicks = [chart.maxValue, chart.maxValue / 2, 0];
  const latestBenchmark = chart.benchmarks.at(-1) ?? null;

  const { scrollEnabled, handlers } = useChartScrub({
    count: trendMonths.length,
    chartWidth,
    onSelect: setScrubIndex,
  });
  const scrubbedMonth =
    scrubIndex != null ? (trendMonths[scrubIndex] ?? null) : null;

  if (data == null) return <View style={styles.card} />;

  return (
    <View style={styles.card}>
      {scrubbedMonth != null && scrubIndex != null ? (
        <Text style={styles.scrubValue} numberOfLines={1}>
          {formatMonthLabel(scrubbedMonth, locale)} ·{' '}
          {formatMoney(chart.monthTotals[scrubIndex] ?? 0)}
        </Text>
      ) : (
        <Text style={styles.hint}>{t('insights.trendHint')}</Text>
      )}
      {series.length === 0 ? (
        <Text style={styles.empty}>{t('insights.notEnoughHistory')}</Text>
      ) : (
        <>
          <View style={styles.chartRow}>
            <View style={{ height: CHART_HEIGHT, width: Y_AXIS_WIDTH }}>
              {yTicks.map((v) => (
                <Text key={v} style={[styles.yLabel, { top: pointY(v) - 7 }]}>
                  {formatMoneyCompact(v)}
                </Text>
              ))}
            </View>
            <ScrollView
              ref={scrollRef}
              horizontal
              scrollEnabled={scrollEnabled}
              showsHorizontalScrollIndicator={false}
              onContentSizeChange={() =>
                scrollRef.current?.scrollToEnd({ animated: false })
              }
            >
              <View {...handlers}>
                <Svg width={chartWidth} height={CHART_HEIGHT}>
                  {yTicks.map((v) => (
                    <Line
                      key={v}
                      x1={0}
                      y1={pointY(v)}
                      x2={chartWidth}
                      y2={pointY(v)}
                      stroke={colors.border}
                      strokeWidth={1}
                    />
                  ))}
                  {chart.bands.map((band) => (
                    <Polygon
                      key={band.categoryId}
                      points={[
                        ...trendMonths.map(
                          (_, i) => `${pointX(i)},${pointY(band.tops[i])}`,
                        ),
                        ...trendMonths.map(
                          (_, i, arr) =>
                            `${pointX(arr.length - 1 - i)},${pointY(band.bottoms[arr.length - 1 - i])}`,
                        ),
                      ].join(' ')}
                      fill={band.color}
                      fillOpacity={0.55}
                    />
                  ))}
                  {chart.bands.map((band) => (
                    <Polyline
                      key={`${band.categoryId}-edge`}
                      points={trendMonths
                        .map((_, i) => `${pointX(i)},${pointY(band.tops[i])}`)
                        .join(' ')}
                      fill="none"
                      stroke={band.color}
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                  {latestBenchmark != null ? (
                    <MovingAverageLine
                      points={chart.benchmarks.flatMap((b, i) =>
                        b == null ? [] : [{ x: pointX(i), y: pointY(b) }],
                      )}
                      width={chartWidth}
                      label={t('chart.avgLine', {
                        amount: formatMoneyCompact(latestBenchmark),
                      })}
                    />
                  ) : null}
                  {scrubIndex != null ? (
                    <ScrubMarker
                      x={pointX(scrubIndex)}
                      y={pointY(chart.monthTotals[scrubIndex] ?? 0)}
                      height={CHART_HEIGHT}
                    />
                  ) : null}
                </Svg>
                <View style={[styles.xLabels, { width: chartWidth }]}>
                  {trendMonths.map((m, i) => {
                    const isYearMarker = i === 0 || m.endsWith('-01');
                    return (
                      <Text
                        key={m}
                        style={[styles.xLabel, isYearMarker && styles.xLabelYear]}
                      >
                        {isYearMarker
                          ? `${formatMonthShort(m, locale)} ’${m.slice(2, 4)}`
                          : formatMonthShort(m, locale)}
                      </Text>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
          </View>
          <View style={styles.key}>
            {series.map((s) => {
              const hidden = hiddenIds.has(s.categoryId);
              return (
                <Pressable
                  key={s.categoryId}
                  style={[styles.keyItem, hidden && styles.keyItemHidden]}
                  onPress={() => toggleVisible(s.categoryId)}
                >
                  <View
                    style={[
                      styles.keySwatch,
                      { backgroundColor: hidden ? colors.border : s.color },
                    ]}
                  />
                  <Text style={styles.keyText}>
                    {s.icon ? `${s.icon} ` : ''}
                    {s.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: spacing.md,
    gap: spacing.sm,
    minHeight: 44,
  },
  hint: { fontSize: 11, color: colors.textMuted },
  scrubValue: { fontSize: 16, fontWeight: '700', color: colors.text },
  empty: { color: colors.textMuted, fontSize: 13 },
  chartRow: { flexDirection: 'row' },
  yLabel: {
    position: 'absolute',
    right: 6,
    fontSize: 10,
    color: colors.textMuted,
  },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  xLabel: { fontSize: 10, color: colors.textMuted },
  xLabelYear: { fontWeight: '700', color: colors.text },
  key: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  keyItemHidden: { opacity: 0.4 },
  keySwatch: { width: 8, height: 8, borderRadius: 2 },
  keyText: { fontSize: 11, color: colors.textMuted },
});
