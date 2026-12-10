import { Pressable, Text, View } from 'react-native';

import {
  dayAccessibilityLabel,
  dayMarker,
  monthGrid,
  monthLabel,
  shiftMonth,
  WEEKDAYS,
  type CalendarDay,
  type Month,
} from '@/lib/calendar';
import { createStyles, useTheme } from '@/theme';
import type { Task } from '@/types/api';

type Props = {
  month: Month;
  byDay: Map<string, Task[]>;
  todayKey: string;
  selectedKey: string;
  now: Date;
  onMonthChange: (month: Month) => void;
  onSelect: (key: string) => void;
  onToday: () => void;
};

const NO_TASKS: Task[] = [];

/** Month grid: area dots for open tasks, a hollow green ring when all are done, today ringed, the selected day filled. */
export function MonthCalendar({ month, byDay, todayKey, selectedKey, now, onMonthChange, onSelect, onToday }: Props) {
  const s = useStyles();
  const label = monthLabel(month);

  return (
    <View style={s.card}>
      <View style={s.header}>
        <Text style={s.month} accessibilityRole="header">
          {label}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={onToday} style={s.todayButton}>
          <Text style={s.todayText}>Today</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => onMonthChange(shiftMonth(month, -1))}
          style={s.navButton}
        >
          <Text style={s.navText}>‹</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => onMonthChange(shiftMonth(month, 1))}
          style={s.navButton}
        >
          <Text style={s.navText}>›</Text>
        </Pressable>
      </View>

      <View style={s.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={s.weekday}>
            {day}
          </Text>
        ))}
      </View>

      {monthGrid(month).map((week) => (
        <View key={week[0].key} style={s.row}>
          {week.map((day) => (
            <DayCell
              key={day.key}
              day={day}
              tasks={byDay.get(day.key) ?? NO_TASKS}
              now={now}
              isToday={day.key === todayKey}
              selected={day.key === selectedKey}
              onSelect={onSelect}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

type DayCellProps = {
  day: CalendarDay;
  tasks: Task[];
  now: Date;
  isToday: boolean;
  selected: boolean;
  onSelect: (key: string) => void;
};

function DayCell({ day, tasks, now, isToday, selected, onSelect }: DayCellProps) {
  const s = useStyles();
  const t = useTheme();
  const marker = dayMarker(tasks, now);
  const allDone = marker.done > 0 && marker.open === 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dayAccessibilityLabel(day.key, marker)}
      accessibilityState={{ selected }}
      onPress={() => onSelect(day.key)}
      style={({ hovered }) => [s.cell, hovered && s.hovered]}
    >
      <View style={[s.number, isToday && s.today, selected && s.selected]}>
        <Text
          style={[
            s.numberText,
            !day.inMonth && s.outside,
            marker.overdue > 0 && s.overdue,
            selected && s.selectedText,
          ]}
        >
          {day.day}
        </Text>
      </View>
      <View style={s.dots}>
        {marker.areas.map((area) => (
          <View key={area} style={[s.dot, { backgroundColor: t.areas[area].color }]} />
        ))}
        {allDone && <View style={[s.dot, s.doneDot]} />}
      </View>
    </Pressable>
  );
}

const NUMBER_SIZE = 32;

const useStyles = createStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    padding: t.spacing.sm,
    gap: t.spacing.xxs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingStart: t.spacing.sm,
    marginBottom: t.spacing.xs,
  },
  month: { ...t.type.heading, color: t.colors.text, flex: 1 },
  todayButton: {
    minHeight: t.layout.minTouch,
    paddingHorizontal: t.spacing.md,
    justifyContent: 'center',
  },
  todayText: { ...t.type.meta, fontWeight: '600', color: t.colors.accent },
  navButton: {
    width: t.layout.minTouch,
    height: t.layout.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.pill,
  },
  navText: { ...t.type.heading, color: t.colors.text },
  row: { flexDirection: 'row' },
  weekday: {
    ...t.type.caption,
    flex: 1,
    textAlign: 'center',
    color: t.colors.textMuted,
    paddingVertical: t.spacing.xs,
  },
  cell: {
    flex: 1,
    minHeight: t.layout.minTouch + t.spacing.md,
    alignItems: 'center',
    paddingVertical: t.spacing.xxs,
    borderRadius: t.radius.md,
  },
  hovered: { backgroundColor: t.colors.surfaceMuted },
  number: {
    width: NUMBER_SIZE,
    height: NUMBER_SIZE,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderWidth: 2, borderColor: t.colors.accent },
  selected: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  numberText: { ...t.type.meta, color: t.colors.text },
  outside: { color: t.colors.textMuted },
  overdue: { color: t.colors.danger, fontWeight: '600' },
  selectedText: { color: t.colors.onAccent, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: t.spacing.xxs },
  dot: { width: 6, height: 6, borderRadius: t.radius.pill },
  doneDot: { borderWidth: 1.5, borderColor: t.colors.success }, // hollow: unlike the filled area dots
}));
