import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { getDb } from '../../db/client';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import { daysInMonth, heatDays, lastPastDay, peakDay } from '../../domain/flowMath';
import type { HeatDay, HeatLevel } from '../../domain/flowMath';
import { currentDateISO, currentMonth, lastNMonths } from '../../domain/month';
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

const SPAN = 36;
const SCRUB_HEIGHT = 56;

// Three years of monthly spending as bars; drag along them to pick a month.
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
  const end = month > currentMonth() ? month : currentMonth();
  const months = useMemo(() => lastNMonths(end, SPAN), [end]);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const box = useRef<View>(null);
  const left = useRef(0);
  const width = useRef(1);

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

  const peakCents = Math.max(1, ...months.map((m) => Math.max(0, -(spent[m] ?? 0))));
  const pick = (e: GestureResponderEvent) => {
    const i = Math.floor(((e.nativeEvent.pageX - left.current) / width.current) * SPAN);
    const m = months[Math.min(SPAN - 1, Math.max(0, i))];
    if (m !== month) onSelectMonth(m);
  };

  return (
    <View>
      <Text style={styles.monthNow}>{label}</Text>
      <View
        ref={box}
        style={styles.scrub}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          box.current?.measureInWindow((x, _y, w) => {
            left.current = x;
            width.current = w || 1;
            pick(e);
          });
        }}
        onResponderMove={pick}
      >
        {months.map((m) => {
          const cents = Math.max(0, -(spent[m] ?? 0));
          return (
            <View key={m} style={styles.scrubCol}>
              <View
                style={[
                  styles.scrubBar,
                  {
                    height: Math.max(3, (cents / peakCents) * SCRUB_HEIGHT),
                    backgroundColor: m === month ? colors.accent : colors.border,
                  },
                ]}
              />
              {m.endsWith('-01') ? <Text style={styles.scrubYear}>{m.slice(0, 4)}</Text> : null}
            </View>
          );
        })}
      </View>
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
  scrub: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: SCRUB_HEIGHT + 18,
    marginTop: 8,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scrubCol: { flex: 1, height: SCRUB_HEIGHT, justifyContent: 'flex-end' },
  scrubBar: { borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  scrubYear: { position: 'absolute', bottom: -16, left: 0, width: 40, fontSize: 10, color: colors.textMuted },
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
