import { fromLocalInput, localDateAfter, toLocalInput } from '@/lib/time';
import type { TaskDraft } from '@/types/api';

/** Fields the user corrected on the preview chips. They win over what the parser guessed. */
export type DraftOverrides = Partial<Pick<TaskDraft, 'area' | 'priority' | 'due_at' | 'estimated_minutes' | 'project_id'>>;

export function applyOverrides(draft: TaskDraft, overrides: DraftOverrides): TaskDraft {
  return { ...draft, ...overrides };
}

export const DATE_SHORTCUTS = [
  { key: 'today', label: 'Today', days: 0 },
  { key: 'tomorrow', label: 'Tomorrow', days: 1 },
  { key: 'nextWeek', label: 'Next week', days: 7 },
  { key: 'none', label: 'No date', days: null },
] as const;

export type DateShortcut = (typeof DATE_SHORTCUTS)[number]['key'];

/**
 * Deadline for a date shortcut. Keeps the time of day of the current deadline, or uses
 * end of day (23:59) when there is none.
 */
export function shortcutDue(shortcut: DateShortcut, now: Date, currentDue: string | null): string | null {
  const days = DATE_SHORTCUTS.find((s) => s.key === shortcut)!.days;
  if (days === null) return null;
  const time = currentDue ? toLocalInput(currentDue).time : '23:59';
  return fromLocalInput(localDateAfter(now, days), time);
}

type KeyEventLike = {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  target?: unknown;
};

/** Web: "N" focuses quick add, unless a modifier is held or the user is typing in a field. */
export function isFocusShortcut(event: KeyEventLike): boolean {
  if (event.key !== 'n' && event.key !== 'N') return false;
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  const target = event.target as { tagName?: string; isContentEditable?: boolean } | null;
  const tag = target?.tagName?.toUpperCase();
  return !(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable);
}
