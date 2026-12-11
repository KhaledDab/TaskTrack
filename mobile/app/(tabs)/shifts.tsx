import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { useShiftActions } from '@/api/actions';
import { useShifts } from '@/api/hooks';
import { ShiftQuickAdd } from '@/components/ShiftQuickAdd';
import { ShiftRow } from '@/components/ShiftRow';
import { TaskListSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { groupShiftsByDay, weekSummary } from '@/lib/shifts';
import { fromLocalInput, localDateAfter } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { createStyles } from '@/theme';
import type { Shift } from '@/types/api';

export const SHIFT_SUGGESTION = 'Try: “shift tomorrow 8-16” or “shifts Sun and Tue 18-23”';

/** Upcoming shifts by day, from the start of today (so a shift in progress stays visible). */
export default function ShiftsScreen() {
  const s = useStyles();
  const now = useNow();
  const today = localDateAfter(now, 0);
  const shifts = useShifts(fromLocalInput(today, '00:00') ?? undefined);
  const actions = useShiftActions();
  const days = groupShiftsByDay(shifts.data ?? [], now);
  const summary = shifts.data ? weekSummary(shifts.data, now) : null;

  const open = (shift: Shift) => router.push({ pathname: '/shift/[id]', params: { id: shift.id } });
  const addManually = () => router.push({ pathname: '/shift/[id]', params: { id: 'new', date: today } });

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={shifts.isRefetching} onRefresh={() => void shifts.refetch()} />}
    >
      <View style={s.column}>
        {summary && <Text style={s.summary}>{summary}</Text>}
        <ShiftQuickAdd />
        <Pressable accessibilityRole="button" onPress={addManually} style={s.manual}>
          <Text style={s.link}>Add a shift manually</Text>
        </Pressable>

        {shifts.isLoading && <TaskListSkeleton rows={3} />}
        {shifts.error && <ErrorState message={shifts.error.message} onRetry={() => void shifts.refetch()} />}
        {shifts.data && days.length === 0 && <EmptyState title="No shifts coming up." hint={SHIFT_SUGGESTION} />}

        {days.map((day) => (
          <Fragment key={day.date}>
            <Text style={s.dayTitle} accessibilityRole="header">
              {day.label}
            </Text>
            <View style={s.card}>
              {day.shifts.map((shift, i) => (
                <View key={shift.id} style={i > 0 && s.divider}>
                  <ShiftRow shift={shift} now={now} onPress={open} onDelete={actions.remove} />
                </View>
              ))}
            </View>
          </Fragment>
        ))}
      </View>
    </ScrollView>
  );
}

const useStyles = createStyles((t) => ({
  content: { paddingTop: t.spacing.sm, paddingBottom: t.spacing.xxl * 3 },
  column: {
    width: '100%',
    maxWidth: t.layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.spacing.lg,
    gap: t.spacing.sm,
  },
  summary: { ...t.type.meta, color: t.colors.textMuted },
  manual: { minHeight: t.layout.minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { ...t.type.meta, color: t.colors.accent, fontWeight: '600' },
  dayTitle: {
    ...t.type.section,
    color: t.colors.textMuted,
    paddingTop: t.spacing.md,
    paddingHorizontal: t.spacing.xs,
  },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
}));
