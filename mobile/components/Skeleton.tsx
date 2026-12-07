import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { createStyles, motion, useReducedMotion } from '@/theme';

/** Placeholder rows while tasks load. Pulses gently unless reduced motion is on. */
export function TaskListSkeleton({ rows = 4 }: { rows?: number }) {
  const s = useStyles();
  const reduceMotion = useReducedMotion();
  const opacity = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    if (reduceMotion) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: motion.slow * 3, useNativeDriver: false }),
        Animated.timing(opacity, { toValue: 1, duration: motion.slow * 3, useNativeDriver: false }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View style={[s.wrap, { opacity }]} accessibilityLabel="Loading tasks" accessibilityRole="progressbar">
      <View style={s.section} />
      <View style={s.card}>
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} style={s.row}>
            <View style={s.check} />
            <View style={s.lines}>
              <View style={[s.line, { width: `${70 - i * 9}%` }]} />
              <View style={[s.line, s.short]} />
            </View>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { gap: t.spacing.sm, paddingTop: t.spacing.lg },
  section: { width: 80, height: 12, borderRadius: t.radius.sm, backgroundColor: t.colors.surfaceMuted },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, paddingVertical: t.spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, padding: t.spacing.md },
  check: { width: 22, height: 22, borderRadius: t.radius.pill, backgroundColor: t.colors.surfaceMuted },
  lines: { flex: 1, gap: t.spacing.sm },
  line: { height: 12, borderRadius: t.radius.sm, backgroundColor: t.colors.surfaceMuted },
  short: { width: '30%' },
}));
