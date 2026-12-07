import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createStyles, motion, useReducedMotion } from '@/theme';

export type ToastOptions = {
  message: string;
  actionLabel?: string;
  /** Called when the action (e.g. Undo) is pressed. onDismiss is then not called. */
  onAction?: () => void;
  /** Called when the toast closes without its action: timeout, replaced, or unmounted. */
  onDismiss?: () => void;
  durationMs?: number;
};

type ToastApi = { show: (options: ToastOptions) => void };

const ToastContext = createContext<ToastApi | null>(null);

/** One toast at a time, at the bottom of the screen. A new toast dismisses the current one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastOptions & { id: number }) | null>(null);
  const current = useRef<ToastOptions | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);

  const close = useCallback((viaAction: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const closing = current.current;
    current.current = null;
    setToast(null);
    if (viaAction) closing?.onAction?.();
    else closing?.onDismiss?.();
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      if (current.current) close(false);
      current.current = options;
      setToast({ ...options, id: nextId.current++ });
      timer.current = setTimeout(() => close(false), options.durationMs ?? motion.toastDuration);
    },
    [close],
  );

  // Pending work (like a deferred delete) still happens if the app tree goes away.
  useEffect(() => () => close(false), [close]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast && <ToastView key={toast.id} toast={toast} onAction={() => close(true)} />}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside ToastProvider');
  return api;
}

function ToastView({ toast, onAction }: { toast: ToastOptions; onAction: () => void }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const opacity = useState(() => new Animated.Value(reduceMotion ? 1 : 0))[0];

  useEffect(() => {
    if (reduceMotion) return opacity.setValue(1);
    Animated.timing(opacity, { toValue: 1, duration: motion.fast, useNativeDriver: false }).start();
  }, [opacity, reduceMotion]);

  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: insets.bottom + 72 }]}>
      <Animated.View
        style={[s.toast, { opacity }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <Text style={s.message} numberOfLines={2}>
          {toast.message}
        </Text>
        {toast.actionLabel && (
          <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8} style={s.action}>
            <Text style={s.actionText}>{toast.actionLabel}</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: {
    position: 'absolute',
    start: t.spacing.lg,
    end: t.spacing.lg,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingStart: t.spacing.lg,
    paddingEnd: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    minHeight: t.layout.minTouch + t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.inverseSurface,
    boxShadow: t.shadow.floating,
  },
  message: { ...t.type.meta, flex: 1, color: t.colors.onInverse },
  action: {
    minHeight: t.layout.minTouch,
    paddingHorizontal: t.spacing.md,
    justifyContent: 'center',
  },
  actionText: { ...t.type.bodyStrong, color: t.colors.inverseAccent },
}));
