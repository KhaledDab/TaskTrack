import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';

import { useTaskActions } from '@/api/actions';
import { useParseTask } from '@/api/hooks';
import { Chip } from '@/components/Chip';
import { describeDuration, DURATION_PRESETS, formatDuration } from '@/lib/duration';
import {
  applyOverrides,
  DATE_SHORTCUTS,
  isFocusShortcut,
  shortcutDue,
  type DraftOverrides,
} from '@/lib/quickAdd';
import { formatDue } from '@/lib/time';
import { AREA_LABEL, createStyles, motion, PRIORITY_LABEL, useTheme } from '@/theme';
import { AREAS, PRIORITIES, type Project, type TaskDraft } from '@/types/api';

type Props = {
  projects: Project[];
  /** Pause after typing before the live preview parse. */
  previewDelayMs?: number;
};

type Picker = 'area' | 'date' | 'duration' | 'priority' | null;
const MIN_PREVIEW_LENGTH = 3;

/**
 * One-line task capture. While typing, a debounced parse shows what was understood as chips;
 * tapping a chip corrects it. Enter saves (parsing first if the preview isn't ready).
 */
export function QuickAdd({ projects, previewDelayMs = motion.previewDebounce }: Props) {
  const s = useStyles();
  const t = useTheme();
  const parse = useParseTask();
  const actions = useTaskActions();
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<{ text: string; draft: TaskDraft } | null>(null);
  const [overrides, setOverrides] = useState<DraftOverrides>({});
  const [picker, setPicker] = useState<Picker>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inflight = useRef<{ text: string; promise: Promise<TaskDraft> } | null>(null);
  const latestText = useRef('');
  useEffect(() => {
    latestText.current = text.trim();
  }, [text]);

  const parseFor = useCallback(
    (value: string) => {
      if (inflight.current?.text === value) return inflight.current.promise;
      const promise = parse.mutateAsync(value);
      inflight.current = { text: value, promise };
      // Only dedupe while in flight: a later parse of the same text must be fresh ("tomorrow").
      const clear = () => {
        if (inflight.current?.promise === promise) inflight.current = null;
      };
      promise.then(clear, clear);
      return promise;
    },
    [parse],
  );

  // Live preview: parse after a pause in typing, keep only the result for the current text.
  useEffect(() => {
    const value = text.trim();
    if (value.length < MIN_PREVIEW_LENGTH || preview?.text === value) return;
    const timer = setTimeout(() => {
      parseFor(value)
        .then((draft) => {
          if (latestText.current === value) {
            setPreview({ text: value, draft });
            setError(null);
          }
        })
        .catch((e: Error) => latestText.current === value && setError(e.message));
    }, previewDelayMs);
    return () => clearTimeout(timer);
  }, [text, preview?.text, parseFor, previewDelayMs]);

  // Web: "N" focuses the input from anywhere on the page.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (!isFocusShortcut(event)) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const reset = () => {
    setText('');
    setPreview(null);
    setOverrides({});
    setPicker(null);
    setError(null);
  };

  const submit = async () => {
    const value = text.trim();
    if (!value || saving) return;
    setSaving(true);
    setError(null);
    try {
      const draft = preview?.text === value ? preview.draft : await parseFor(value);
      const task = applyOverrides(draft, overrides);
      reset(); // clear at once so the next task can be typed; the toast confirms
      setSaving(false);
      await actions.create(task).catch((e: Error) => {
        setText((current) => current || value);
        setError(e.message);
      });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const draft = preview?.text === text.trim() ? applyOverrides(preview.draft, overrides) : null;
  const project = draft?.project_id ? projects.find((p) => p.id === draft.project_id) : undefined;
  const correct = (change: DraftOverrides) => {
    setOverrides({ ...overrides, ...change });
    setPicker(null);
  };
  const toggle = (next: Exclude<Picker, null>) => setPicker(picker === next ? null : next);
  const canSubmit = !!text.trim() && !saving;

  return (
    <View style={s.container}>
      <View style={s.inputRow}>
        <TextInput
          ref={input}
          style={s.input}
          value={text}
          onChangeText={(value) => {
            setText(value);
            if (!value.trim()) setOverrides({});
            setPicker(null);
          }}
          onSubmitEditing={() => void submit()}
          editable={!saving}
          submitBehavior="submit"
          placeholder="Add a task… e.g. submit OS assignment Friday 14:00"
          placeholderTextColor={t.colors.textSubtle}
          returnKeyType="done"
          accessibilityLabel="New task"
          accessibilityHint="Type a task in one sentence, then press enter to add it"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add task"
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

      {draft && (
        <View style={s.preview} accessibilityLabel="What will be saved">
          <View style={s.chips}>
            <Chip
              label={AREA_LABEL[draft.area]}
              dotColor={t.areas[draft.area].color}
              selectedBackground={t.areas[draft.area].soft}
              selected
              accessibilityLabel={`Area: ${AREA_LABEL[draft.area]}. Change`}
              onPress={() => toggle('area')}
            />
            <Chip
              label={draft.due_at ? formatDue(draft.due_at, new Date()) : 'No date'}
              selected={!!draft.due_at}
              accessibilityLabel={`Deadline: ${draft.due_at ? formatDue(draft.due_at, new Date()) : 'none'}. Change`}
              onPress={() => toggle('date')}
            />
            <Chip
              label={`~${formatDuration(draft.estimated_minutes)}`}
              accessibilityLabel={`Time needed: about ${describeDuration(draft.estimated_minutes)}. Change`}
              onPress={() => toggle('duration')}
            />
            <Chip
              label={`${PRIORITY_LABEL[draft.priority]} priority`}
              dotColor={draft.priority === 'high' ? t.colors.priorityHigh : undefined}
              selected={draft.priority === 'high'}
              selectedBackground={t.colors.surface}
              accessibilityLabel={`${PRIORITY_LABEL[draft.priority]} priority. Change`}
              onPress={() => toggle('priority')}
            />
            {project && (
              <Chip
                label={`${project.name} ×`}
                accessibilityLabel={`Project: ${project.name}. Remove`}
                onPress={() => correct({ project_id: null })}
              />
            )}
          </View>

          {picker && (
            <View style={s.options} accessibilityLabel="Options">
              {picker === 'area' &&
                AREAS.map((area) => (
                  <Chip
                    key={area}
                    label={AREA_LABEL[area]}
                    dotColor={t.areas[area].color}
                    selectedBackground={t.areas[area].soft}
                    selected={draft.area === area}
                    onPress={() => correct({ area })}
                  />
                ))}
              {picker === 'priority' &&
                PRIORITIES.map((priority) => (
                  <Chip
                    key={priority}
                    label={PRIORITY_LABEL[priority]}
                    selected={draft.priority === priority}
                    onPress={() => correct({ priority })}
                  />
                ))}
              {picker === 'duration' &&
                DURATION_PRESETS.map((minutes) => (
                  <Chip
                    key={minutes}
                    label={formatDuration(minutes)}
                    accessibilityLabel={describeDuration(minutes)}
                    selected={draft.estimated_minutes === minutes}
                    onPress={() => correct({ estimated_minutes: minutes })}
                  />
                ))}
              {picker === 'date' &&
                DATE_SHORTCUTS.map((option) => (
                  <Chip
                    key={option.key}
                    label={option.label}
                    onPress={() => correct({ due_at: shortcutDue(option.key, new Date(), draft.due_at) })}
                  />
                ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  container: { gap: t.spacing.sm },
  inputRow: { flexDirection: 'row', gap: t.spacing.sm },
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
  preview: { gap: t.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
    padding: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceMuted,
  },
}));
