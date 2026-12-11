import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View, type AccessibilityActionEvent } from 'react-native';

import { SwipeableRow } from '@/components/SwipeableRow';
import { describeDuration, formatDuration } from '@/lib/duration';
import { haptics } from '@/lib/haptics';
import { dueBucket, formatRelativeDue } from '@/lib/time';
import { AREA_LABEL, createStyles, motion, useReducedMotion, useTheme } from '@/theme';
import type { Task } from '@/types/api';

type Props = {
  task: Task;
  projectName?: string;
  now: Date;
  /** Called to complete an open task (after the check animation) or reopen a done one. */
  onToggle: (task: Task) => void;
  onPress: (task: Task) => void;
  onDelete?: (task: Task) => void;
};

export function TaskRow({ task, projectName, now, onToggle, onPress, onDelete }: Props) {
  const s = useStyles();
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const [completing, setCompleting] = useState(false);
  const scale = useState(() => new Animated.Value(1))[0];
  const opacity = useState(() => new Animated.Value(1))[0];
  const pending = useRef<{ timers: ReturnType<typeof setTimeout>[]; fire: () => void } | null>(null);

  // If the row goes away mid-animation, still complete the task.
  useEffect(
    () => () => {
      if (!pending.current) return;
      pending.current.timers.forEach(clearTimeout);
      pending.current.fire();
    },
    [],
  );

  // If the task comes back as open (rollback or undo while still mounted), reset the row.
  const [seenStatus, setSeenStatus] = useState(task.status);
  if (seenStatus !== task.status) {
    setSeenStatus(task.status);
    if (task.status === 'todo') setCompleting(false);
  }
  useEffect(() => {
    if (task.status !== 'todo' || pending.current) return;
    opacity.setValue(1);
    scale.setValue(1);
  }, [task.status, opacity, scale]);

  const saving = task.id < 0; // optimistic row: no server id yet
  const done = task.status === 'done' || completing;
  const overdue = !done && dueBucket(task.due_at, now) === 'overdue';
  const label = projectName ?? AREA_LABEL[task.area];
  const due = task.due_at ? formatRelativeDue(task.due_at, now) : null;

  const toggle = () => {
    if (pending.current || saving) return;
    if (task.status === 'done') return onToggle(task);
    setCompleting(true);
    haptics.success();
    const fire = () => {
      pending.current = null;
      onToggle(task);
    };
    const timers = [setTimeout(fire, motion.completeDelay + motion.normal)];
    if (!reduceMotion) {
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.2, duration: motion.fast / 2, useNativeDriver: false }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: false, speed: 30 }),
      ]).start();
      timers.push(
        setTimeout(
          () => Animated.timing(opacity, { toValue: 0, duration: motion.normal, useNativeDriver: false }).start(),
          motion.completeDelay,
        ),
      );
    }
    pending.current = { timers, fire };
  };

  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'toggle') toggle();
    if (event.nativeEvent.actionName === 'delete' && !saving) onDelete?.(task);
  };

  const a11yLabel = [
    task.title,
    label,
    due && (overdue ? `overdue, ${due}` : `due ${due}`),
    `takes about ${describeDuration(task.estimated_minutes)}`,
    task.priority === 'high' && 'high priority',
    task.status === 'done' && 'done',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <SwipeableRow
      onSwipeRight={
        task.status === 'done' || saving
          ? undefined
          : () => {
              if (pending.current) return; // the tap animation already completes it
              haptics.success();
              onToggle(task);
            }
      }
      rightLabel="Complete"
      onSwipeLeft={onDelete && !saving ? () => onDelete(task) : undefined}
      leftLabel="Delete"
    >
      <Animated.View style={[s.row, { opacity }]}>
        {task.priority === 'high' && !done && <View style={s.priorityEdge} testID="priority-high" />}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done, disabled: saving }}
          accessibilityLabel={done ? `Mark “${task.title}” not done` : `Complete “${task.title}”`}
          onPress={toggle}
          style={s.checkHit}
        >
          <Animated.View style={[s.check, done && s.checkDone, { transform: [{ scale }] }]}>
            {done && <Text style={s.checkMark}>✓</Text>}
          </Animated.View>
        </Pressable>
        <Pressable
          style={({ pressed }) => [s.body, pressed && s.pressed]}
          onPress={() => !saving && onPress(task)}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          accessibilityHint="Opens task details"
          accessibilityActions={[
            { name: 'toggle', label: done ? 'Mark not done' : 'Complete' },
            ...(onDelete ? [{ name: 'delete', label: 'Delete' }] : []),
          ]}
          onAccessibilityAction={onAction}
        >
          <Text style={[s.title, done && s.titleDone]}>{task.title}</Text>
          <View style={s.meta}>
            <View style={[s.dot, { backgroundColor: t.areas[task.area].color }]} />
            <Text style={s.metaText} numberOfLines={1}>
              {label}
            </Text>
            {due && <Text style={[s.metaText, overdue && s.overdue]}>{due}</Text>}
            <Text style={s.metaText}>{formatDuration(task.estimated_minutes)}</Text>
          </View>
        </Pressable>
      </Animated.View>
    </SwipeableRow>
  );
}

const useStyles = createStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingEnd: t.spacing.lg,
    backgroundColor: t.colors.surface,
  },
  priorityEdge: {
    position: 'absolute',
    start: 0,
    top: t.spacing.sm,
    bottom: t.spacing.sm,
    width: 3,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.priorityHigh,
  },
  checkHit: {
    width: t.layout.minTouch + t.spacing.xs,
    minHeight: t.layout.minTouch,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: t.radius.pill,
    borderWidth: 1.5,
    borderColor: t.colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { backgroundColor: t.colors.success, borderColor: t.colors.success },
  checkMark: { ...t.type.caption, color: t.colors.surface, fontWeight: '700' },
  body: { flex: 1, gap: t.spacing.xxs, paddingVertical: t.spacing.md },
  pressed: { opacity: 0.6 },
  title: { ...t.type.body, color: t.colors.text },
  titleDone: { color: t.colors.textMuted, textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs + t.spacing.xxs },
  dot: { width: 7, height: 7, borderRadius: t.radius.pill },
  metaText: { ...t.type.meta, color: t.colors.textMuted, flexShrink: 1 },
  overdue: { color: t.colors.danger, fontWeight: '500' },
}));
