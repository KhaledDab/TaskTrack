import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useShiftActions } from '@/api/actions';
import { useShift, useUpdateShift } from '@/api/hooks';
import { ErrorState } from '@/components/States';
import { emptyShiftForm, formToShift, shiftToForm, type ShiftForm } from '@/lib/shifts';
import { localDateAfter } from '@/lib/time';
import { createStyles, useTheme } from '@/theme';
import type { Shift } from '@/types/api';

/** Edit a shift, or add one by hand at /shift/new?date=YYYY-MM-DD. */
export default function ShiftScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const isNew = params.id === 'new';
  const shift = useShift(Number(params.id), !isNew);

  if (isNew) return <ShiftFormView initial={emptyShiftForm(params.date ?? localDateAfter(new Date(), 0))} />;
  if (shift.error) return <ErrorState message={shift.error.message} onRetry={() => void shift.refetch()} />;
  if (!shift.data) return null;
  return <ShiftFormView key={shift.data.id} shift={shift.data} initial={shiftToForm(shift.data)} />;
}

function ShiftFormView({ shift, initial }: { shift?: Shift; initial: ShiftForm }) {
  const s = useStyles();
  const t = useTheme();
  const updateShift = useUpdateShift();
  const actions = useShiftActions();
  const [form, setForm] = useState<ShiftForm>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ShiftForm>(key: K, value: ShiftForm[K]) => setForm({ ...form, [key]: value });

  const save = async () => {
    const result = formToShift(form);
    if (!result.ok) return setError(result.error);
    setError(null);
    setSaving(true);
    try {
      if (shift) await updateShift.mutateAsync({ id: shift.id, ...result.data });
      else await actions.createMany([result.data]);
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!shift) return;
    actions.remove(shift); // undo lives in the toast
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={[s.pad, s.form]} keyboardShouldPersistTaps="handled">
      <Text style={s.label}>Date</Text>
      <TextInput
        style={s.input}
        value={form.date}
        onChangeText={(v) => set('date', v)}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={t.colors.textSubtle}
        accessibilityLabel="Date"
      />

      <Text style={s.label}>Hours (Jerusalem time)</Text>
      <View style={s.row}>
        <TextInput
          style={[s.input, s.flex]}
          value={form.start}
          onChangeText={(v) => set('start', v)}
          placeholder="Start HH:MM"
          placeholderTextColor={t.colors.textSubtle}
          accessibilityLabel="Start time"
        />
        <TextInput
          style={[s.input, s.flex]}
          value={form.end}
          onChangeText={(v) => set('end', v)}
          placeholder="End HH:MM"
          placeholderTextColor={t.colors.textSubtle}
          accessibilityLabel="End time"
        />
      </View>
      <Text style={s.hint}>An end time before the start means the shift ends the next day.</Text>

      <Text style={s.label}>Note</Text>
      <TextInput
        style={s.input}
        value={form.note}
        onChangeText={(v) => set('note', v)}
        placeholder="Where or what, e.g. Café"
        placeholderTextColor={t.colors.textSubtle}
        accessibilityLabel="Note"
      />

      {error && (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => void save()}
        disabled={saving}
        style={[s.button, saving && s.disabled]}
      >
        <Text style={s.buttonText}>{shift ? 'Save' : 'Add shift'}</Text>
      </Pressable>
      {shift && (
        <Pressable accessibilityRole="button" onPress={remove} style={s.deleteButton}>
          <Text style={s.deleteText}>Delete shift</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const useStyles = createStyles((t) => ({
  pad: { padding: t.spacing.lg },
  form: {
    gap: t.spacing.sm,
    paddingBottom: t.spacing.xxl,
    width: '100%',
    maxWidth: t.layout.contentMaxWidth,
    alignSelf: 'center',
  },
  label: { ...t.type.section, marginTop: t.spacing.md, color: t.colors.textMuted },
  input: {
    ...t.type.body,
    minHeight: t.layout.minTouch + t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
  row: { flexDirection: 'row', gap: t.spacing.sm },
  flex: { flex: 1 },
  hint: { ...t.type.caption, color: t.colors.textMuted },
  error: { ...t.type.meta, color: t.colors.danger },
  button: {
    marginTop: t.spacing.md,
    minHeight: t.layout.minTouch,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  disabled: { opacity: 0.4 },
  buttonText: { ...t.type.bodyStrong, color: t.colors.onAccent },
  deleteButton: { minHeight: t.layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  deleteText: { ...t.type.body, color: t.colors.danger },
}));
