import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { useShiftActions } from '@/api/actions';
import { useParseShifts } from '@/api/hooks';
import { createStyles, useTheme } from '@/theme';

/**
 * One-line shift capture: "shift tomorrow 8-16", "shifts Sun and Tue 18-23".
 * Enter parses and saves at once; the toast confirms with undo, and a tap on a shift fixes it.
 */
export function ShiftQuickAdd() {
  const s = useStyles();
  const t = useTheme();
  const parse = useParseShifts();
  const actions = useShiftActions();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = text.trim();
    if (!value || saving) return;
    setSaving(true);
    setError(null);
    try {
      const drafts = await parse.mutateAsync(value);
      await actions.createMany(drafts);
      setText('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const canSubmit = !!text.trim() && !saving;
  return (
    <View style={s.container}>
      <View style={s.row}>
        <TextInput
          style={s.input}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(null);
          }}
          onSubmitEditing={() => void submit()}
          editable={!saving}
          submitBehavior="submit"
          placeholder="Add shifts… e.g. shift tomorrow 8-16"
          placeholderTextColor={t.colors.textSubtle}
          returnKeyType="done"
          accessibilityLabel="New shifts"
          accessibilityHint="Type one or more shifts with days and hours, then press enter to add them"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add shifts"
          onPress={() => void submit()}
          disabled={!canSubmit}
          style={[s.button, !canSubmit && s.disabled]}
        >
          {saving ? <ActivityIndicator color={t.colors.onAccent} /> : <Text style={s.buttonText}>+</Text>}
        </Pressable>
      </View>
      {error && (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  container: { gap: t.spacing.sm },
  row: { flexDirection: 'row', gap: t.spacing.sm },
  input: {
    ...t.type.body,
    flex: 1,
    minHeight: t.layout.minTouch + t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
  button: {
    width: t.layout.minTouch + t.spacing.xs,
    minHeight: t.layout.minTouch + t.spacing.xs,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  disabled: { opacity: 0.4 },
  buttonText: { ...t.type.heading, color: t.colors.onAccent },
  error: { ...t.type.meta, color: t.colors.danger },
}));
