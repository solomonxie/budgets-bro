import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import { daysInMonth, heatDays, lastPastDay, peakDay } from '../../domain/flowMath';
import type { HeatDay, HeatLevel } from '../../domain/flowMath';
import { currentDateISO, currentMonth, lastNMonths, nextMonth } from '../../domain/month';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { formatDayShort, formatMonthName } from './flowFormat';

const bright = (d: HeatDay) => d.level === 3 || d.level === 4;

function compactDollars(cents: number): string {
  const d = Math.round(cents / 100);
  if (d >= 10000) return `$${Math.round(d / 1000)}k`;
  if (d >= 1000) return `$${(d / 1000).toFixed(1).replace('.0', '')}k`;
  return `$${d}`;
}

const SCRUB_HEIGHT = 56;
const FUTURE_MONTHS = 12;
const TRACK = 26;
const GOLD_DIM = '#8A7430';
const COL = TRACK + 4;

// Every month since the first transaction as fixed-width bars, opening on
// the newest; scroll sideways for older ones, tap a bar to pick its month.
function MonthScrubber({
  month,
  boardId,
  dataVersion,
  label,
  onSelectMonth,
}: {
  month: string;
  boardId: number;
  dataVersion: number;
  label: string;
  onSelectMonth: (month: string) => void;
}) {
  const { language } = useI18n();
  const locale = localeTag(language);
  const now = currentMonth();
  let ahead = now;
  for (let i = 0; i < FUTURE_MONTHS; i++) ahead = nextMonth(ahead);
  const end = month > ahead ? month : ahead;
  const width = useRef(0);
  const [first, setFirst] = useState<string | null>(null);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const scroller = useRef<ScrollView>(null);

  const months = useMemo(() => {
    const list: string[] = [];
    for (let m = first && first < end ? first : lastNMonths(end, 12)[0]; m <= end; m = nextMonth(m))
      list.push(m);
    return list.length < 12 ? lastNMonths(end, 12) : list;
  }, [first, end]);

  useEffect(() => {
    let live = true;
    (async () => {
      const db = await getDb();
      const f = await budgetsRepo.firstTransactionMonth(db, boardId);
      if (live) setFirst(f);
    })();
    return () => {
      live = false;
    };
  }, [boardId, dataVersion]);

  useEffect(() => {
    let live = true;
    (async () => {
      const db = await getDb();
      const totals = await budgetsRepo.totalActivityByMonth(db, boardId, months);
      if (live) setSpent(totals);
    })();
    return () => {
      live = false;
    };
  }, [boardId, months, dataVersion]);

  const openOnNow = () => {
    if (!width.current) return;
    const at = months.indexOf(now);
    scroller.current?.scrollTo({
      x: Math.max(0, (at + 2) * COL - 4 - width.current),
      animated: false,
    });
  };

  const peakCents = Math.max(1, ...months.map((m) => Math.max(0, -(spent[m] ?? 0))));

  return (
    <View>
      <Text style={styles.monthNow}>{label}</Text>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => {
          width.current = e.nativeEvent.layout.width;
          openOnNow();
        }}
        onContentSizeChange={openOnNow}
        contentContainerStyle={styles.scrub}
      >
        {months.map((m) => {
          const cents = Math.max(0, -(spent[m] ?? 0));
          const selected = m === month;
          const initial = new Date(`${m}-01T00:00:00Z`).toLocaleDateString(locale, {
            month: 'narrow',
            timeZone: 'UTC',
          });
          return (
            <Pressable
              key={m}
              style={styles.scrubCol}
              onPress={() => !selected && onSelectMonth(m)}
            >
              <View
                style={[
                  styles.scrubTrack,
                  selected && styles.scrubTrackOn,
                  m > now && !selected && styles.scrubFuture,
                ]}
              >
                <View
                  style={{
                    height: cents > 0 ? Math.max(3, (cents / peakCents) * SCRUB_HEIGHT) : 0,
                    backgroundColor: selected ? colors.accent : GOLD_DIM,
                  }}
                />
              </View>
              <Text style={[styles.scrubInitial, selected && styles.scrubInitialOn]}>
                {initial}
              </Text>
              {m.endsWith('-01') || m === months[0] ? (
                <Text style={styles.scrubYear} numberOfLines={1}>
                  {m.slice(0, 4)}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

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
  onSelectMonth: (month: string) => void;
  onSelectDay: (date: string) => void;
}

export function SpendCalendar({
  month,
  boardId,
  dataVersion,
  onSelectMonth,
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
      <MonthScrubber
        month={month}
        boardId={boardId}
        dataVersion={dataVersion}
        label={`${formatMonthName(month, locale)} ${month.slice(0, 4)}`}
        onSelectMonth={onSelectMonth}
      />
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
                <Text style={[styles.dayNum, bright(d) && styles.onBright]}>{d.day}</Text>
                {outflow?.[d.day] ? (
                  <Text style={[styles.dayAmount, bright(d) && styles.amountOnBright]}>{compactDollars(outflow[d.day])}</Text>
                ) : null}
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
  scrub: { gap: 4, height: SCRUB_HEIGHT + 40, marginTop: 8 },
  scrubCol: { width: TRACK, alignItems: 'center' },
  scrubTrack: {
    width: TRACK,
    height: SCRUB_HEIGHT,
    borderRadius: 6,
    backgroundColor: colors.border,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  scrubTrackOn: { borderColor: colors.accent },
  scrubFuture: { opacity: 0.45 },
  scrubInitial: { marginTop: 3, fontSize: 10, color: colors.textMuted },
  scrubInitialOn: { color: colors.accent, fontWeight: '700' },
  scrubYear: { position: 'absolute', bottom: 0, left: 0, width: 40, fontSize: 10, color: colors.textMuted },
  monthNow: { paddingHorizontal: 2, fontSize: 22, fontWeight: '700', color: colors.accent },
  onBright: { color: colors.background, fontWeight: '700' },
  amountOnBright: { color: '#2B2410' },
  grid: { gap: 4, marginTop: 8 },
  week: { flexDirection: 'row', gap: 4 },
  cell: {
    flex: 1,
    aspectRatio: 1.25,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.accent },
  dayNum: { fontSize: 14, color: colors.text },
  dayAmount: {
    position: 'absolute',
    right: 3,
    bottom: 1,
    fontSize: 8.5,
    color: '#E8D9A8',
  },
  pad: { flex: 1 },
  foot: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 6,
    textAlign: 'right',
  },
});
