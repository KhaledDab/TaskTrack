import { useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, Text, View } from 'react-native';

import { createStyles, layout, motion, useReducedMotion } from '@/theme';

type Props = {
  children: ReactNode;
  /** Swipe right (physical direction). Disabled when undefined. */
  onSwipeRight?: () => void;
  rightLabel?: string;
  /** Swipe left (physical direction). Disabled when undefined. */
  onSwipeLeft?: () => void;
  leftLabel?: string;
};

/**
 * Horizontal swipe actions on native (web has no swipe; it uses taps and keyboard).
 * Built on core PanResponder + Animated, so no gesture library is needed.
 */
export function SwipeableRow({ children, onSwipeRight, rightLabel, onSwipeLeft, leftLabel }: Props) {
  const s = useStyles();
  const reduceMotion = useReducedMotion();
  const tx = useState(() => new Animated.Value(0))[0];
  const [width, setWidth] = useState(400);
  const enabled = Platform.OS !== 'web' && (!!onSwipeRight || !!onSwipeLeft);

  const responder = useMemo(() => {
    const reset = () =>
      Animated.spring(tx, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start();
    const finish = (direction: 1 | -1, action: () => void) => {
      const done = () => {
        action();
        tx.setValue(0);
      };
      if (reduceMotion) return done();
      Animated.timing(tx, { toValue: direction * width, duration: motion.normal, useNativeDriver: false }).start(
        done,
      );
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => enabled && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => {
        if ((g.dx > 0 && onSwipeRight) || (g.dx < 0 && onSwipeLeft)) tx.setValue(g.dx);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx > layout.swipeThreshold && onSwipeRight) finish(1, onSwipeRight);
        else if (g.dx < -layout.swipeThreshold && onSwipeLeft) finish(-1, onSwipeLeft);
        else reset();
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => false,
    });
  }, [enabled, onSwipeLeft, onSwipeRight, reduceMotion, tx, width]);

  if (!enabled) return <>{children}</>;

  const rightOpacity = tx.interpolate({ inputRange: [0, layout.swipeThreshold], outputRange: [0, 1], extrapolate: 'clamp' });
  const leftOpacity = tx.interpolate({ inputRange: [-layout.swipeThreshold, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={s.wrap}>
      {/* Physical sides on purpose: they follow the finger, not the reading direction. */}
      <Animated.View style={[s.bg, s.complete, { opacity: rightOpacity }]} importantForAccessibility="no">
        <Text style={[s.label, s.completeLabel, s.labelLeft]}>{rightLabel}</Text>
      </Animated.View>
      <Animated.View style={[s.bg, s.delete, { opacity: leftOpacity }]} importantForAccessibility="no">
        <Text style={[s.label, s.deleteLabel, s.labelRight]}>{leftLabel}</Text>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: tx }] }} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { overflow: 'hidden' },
  bg: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center' },
  complete: { backgroundColor: t.colors.successSoft },
  delete: { backgroundColor: t.colors.dangerSoft },
  label: { ...t.type.bodyStrong, position: 'absolute' },
  completeLabel: { color: t.colors.success },
  deleteLabel: { color: t.colors.danger },
  labelLeft: { left: t.spacing.xl },
  labelRight: { right: t.spacing.xl },
}));
