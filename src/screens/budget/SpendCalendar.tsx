import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import { daysInMonth, heatDays, lastPastDay, peakDay } from '../../domain/flowMath';
import type { HeatDay, HeatLevel } from '../../domain/flowMath';
import { currentDateISO, formatMonthLabel } from '../../domain/month';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { formatDayShort } from './flowFormat';

const ALPHA: Record<HeatLevel, number> = {
  0: 0.08,
  1: 0.25,
  2: 0.45,
  3: 0.7,
  4: 1,
  future: 0.05,
};

let cache: { key: string; outflow: Record<number, number> } | null = null;

interface SpendCalendarProps {
  month: string;
  boardId: number;
  dataVersion: number;
  onPrevious: () => void;
  onNext: () => void;
  onSelectDay: (date: string) => void;
}

export function SpendCalendar({
  month,
  boardId,
  dataVersion,
  onPrevious,
  onNext,
  onSelectDay,
}: SpendCalendarProps) {
  const { t, language } = useI18n();
  const locale = localeTag(language);
  const key = `${boardId}:${month}:${dataVersion}`;
  const [outflow, setOutflow] = useState<Record<number, number> | null>(
    cache?.key === key ? cache.outflow : null,
  );

  useEffect(() => {
    if (cache?.key === key) {
      setOutflow(cache.outflow);
      return;
    }
    let live = true;
    (async () => {
      const db = await getDb();
      const data = await budgetsRepo.dailyOutflow(db, boardId, month);
      cache = { key, outflow: data };
      if (live) setOutflow(data);
    })();
    return () => {
      live = false;
    };
  }, [key, boardId, month]);

  const days = useMemo(
    () =>
      heatDays(
        outflow ?? {},
        daysInMonth(month),
        lastPastDay(month, currentDateISO()),
      ),
    [outflow, month],
  );
  const peak = useMemo(() => peakDay(days), [days]);

  const weeks: HeatDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={onPrevious} hitSlop={12}>
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text style={styles.headLabel}>{formatMonthLabel(month, locale)}</Text>
        <Pressable onPress={onNext} hitSlop={12}>
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((d) => (
              <Pressable
                key={d.day}
                style={styles.cell}
                onPress={() =>
                  onSelectDay(`${month}-${String(d.day).padStart(2, '0')}`)
                }
              >
                <View
                  style={[styles.fill, { opacity: outflow ? ALPHA[d.level] : 0.05 }]}
                />
                <Text style={styles.dayNum}>{d.day}</Text>
              </Pressable>
            ))}
            {Array.from({ length: 7 - week.length }, (_, i) => (
              <View key={`pad${i}`} style={styles.pad} />
            ))}
          </View>
        ))}
      </View>
      {peak ? (
        <Text style={styles.foot}>
          {t('flow.peak', {
            day: formatDayShort(
              `${month}-${String(peak.day).padStart(2, '0')}`,
              locale,
            ),
            amount: formatMoney(peak.cents),
          })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  arrow: { fontSize: 16, fontWeight: '600', color: colors.textMuted },
  headLabel: { fontSize: 12, fontWeight: '600', color: colors.text },
  grid: { gap: 4, marginTop: 8 },
  week: { flexDirection: 'row', gap: 4 },
  cell: {
    flex: 1,
    aspectRatio: 1.25,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.accent },
  dayNum: { fontSize: 9, color: colors.text },
  pad: { flex: 1 },
  foot: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 6,
    textAlign: 'right',
  },
});
