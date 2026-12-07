import { Pressable, Text, View } from 'react-native';

import { createStyles } from '@/theme';

export const ADD_SUGGESTION = 'Try: “submit OS assignment Friday 14:00”';

/** Friendly empty state: a short line plus a suggestion of what to do next. */
export function EmptyState({ title, hint = ADD_SUGGESTION }: { title: string; hint?: string }) {
  const s = useStyles();
  return (
    <View style={s.box}>
      <Text style={s.title}>{title}</Text>
      <Text style={s.hint}>{hint}</Text>
    </View>
  );
}

/** Clear error message with a retry button. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const s = useStyles();
  return (
    <View style={s.box} accessibilityRole="alert">
      <Text style={s.title}>Something went wrong</Text>
      <Text style={s.error}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={s.retry}>
        <Text style={s.retryText}>Retry</Text>
      </Pressable>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  box: {
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xxl,
    paddingHorizontal: t.spacing.xl,
  },
  title: { ...t.type.bodyStrong, color: t.colors.text, textAlign: 'center' },
  hint: { ...t.type.meta, color: t.colors.textMuted, textAlign: 'center' },
  error: { ...t.type.meta, color: t.colors.danger, textAlign: 'center' },
  retry: {
    marginTop: t.spacing.sm,
    minHeight: t.layout.minTouch,
    paddingHorizontal: t.spacing.xl,
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentSoft,
  },
  retryText: { ...t.type.bodyStrong, color: t.colors.accent },
}));
