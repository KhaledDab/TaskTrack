import { Pressable, Text, View, type AccessibilityActionEvent } from 'react-native';

import { SwipeableRow } from '@/components/SwipeableRow';
import { describeDuration, formatDuration } from '@/lib/duration';
import { formatShiftTimes, shiftMinutes } from '@/lib/shifts';
import { createStyles, useTheme } from '@/theme';
import type { Shift } from '@/types/api';

type Props = {
  shift: Shift;
  now: Date;
  onPress: (shift: Shift) => void;
  onDelete: (shift: Shift) => void;
};

/** One shift: time range, length and note. Tap to edit; swipe left (or a11y action) to delete. */
export function ShiftRow({ shift, now, onPress, onDelete }: Props) {
  const s = useStyles();
  const t = useTheme();
  const times = formatShiftTimes(shift);
  const minutes = shiftMinutes(shift);
  const inProgress = Date.parse(shift.starts_at) <= now.getTime() && now.getTime() < Date.parse(shift.ends_at);

  const label = [
    `Shift ${times.replace('–', ' to ').replace(' +1', ', ending the next day')}`,
    describeDuration(minutes),
    shift.note,
    inProgress && 'now',
  ]
    .filter(Boolean)
    .join(', ');

  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'delete') onDelete(shift);
  };

  return (
    <SwipeableRow onSwipeLeft={() => onDelete(shift)} leftLabel="Delete">
      <Pressable
        style={({ pressed }) => [s.row, pressed && s.pressed]}
        onPress={() => onPress(shift)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Opens the shift to edit it"
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={onAction}
      >
        <View style={[s.bar, { backgroundColor: t.areas.work.color }]} />
        <View style={s.body}>
          <Text style={s.times}>{times}</Text>
          <View style={s.meta}>
            <Text style={s.metaText}>{formatDuration(minutes)}</Text>
            {shift.note && (
              <Text style={s.metaText} numberOfLines={1}>
                {shift.note}
              </Text>
            )}
            {inProgress && <Text style={[s.metaText, s.now]}>Now</Text>}
          </View>
        </View>
      </Pressable>
    </SwipeableRow>
  );
}

const useStyles = createStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: 56,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    backgroundColor: t.colors.surface,
  },
  pressed: { opacity: 0.6 },
  bar: { width: 3, alignSelf: 'stretch', borderRadius: t.radius.pill },
  body: { flex: 1, gap: t.spacing.xxs },
  times: { ...t.type.bodyStrong, color: t.colors.text, fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  metaText: { ...t.type.meta, color: t.colors.textMuted, flexShrink: 1 },
  now: { color: t.colors.accent, fontWeight: '600' },
}));
