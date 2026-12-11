---
name: ui-design
description: Task Track design system and UX rules for the Expo app (principles, theme tokens in mobile/theme/, layout, home screen, task item, quick add, states, RTL, accessibility). Use whenever you build, change, restyle or review any screen, component or UI behaviour in mobile/.
---
# UI design for Task Track

Task Track should feel calm, focused and helpful: an app that reduces stress, not one more list to manage.
Think Things 3, Linear, Todoist: minimal but warm. Code conventions live in `.claude/rules/mobile.md`.

## UX principles (the "why" behind every screen)
1. **Show what matters now.** Home answers "what do I need to do today?" in 2 seconds. Overdue and today first; the rest is secondary.
2. **Capture in seconds.** Adding a task is always one tap away and works from a single sentence. Never force a form.
3. **Reduce decisions.** Smart defaults (area guessed by the parser, end-of-day deadline when no time is given). The user corrects, never starts from zero.
4. **Forgiving.** Every destructive action has undo. Nothing is lost by a wrong tap.
5. **Encouraging, not guilt-inducing.** Overdue is clear but soft, never alarming. Celebrate progress ("3 of 5 done today") and say something kind when the day is cleared.
6. **Context-aware.** The day is split between study, shifts and tutoring: areas are always visible (color dot) and filtering is instant (client-side).

## Visual system (`mobile/theme/`)
- `tokens.ts` holds everything: `palettes.light|dark`, `areaPalettes` (a `color` + a `soft` background per area), `spacing`, `radius`, `type`, `shadow`, `motion`, `layout`. `index.ts` exposes the hooks.
- `const t = useTheme()` gives the active scheme's tokens. Styles: `const useStyles = createStyles((t) => ({ ... }))` at the bottom of the file, `const s = useStyles()` in the component. Never hex/rgb in screens or components, and take spacing, radius and type from the scales: add a token instead.
- One accent (`colors.accent`) for primary actions and selection. Area color only for small markers (dots, selected-chip border); selected chips use the area's `soft` background with normal text.
- `colors.danger` (a soft red) only for overdue, errors and destructive actions; `colors.success` for completion.
- Type scale: `type.title` (screen title / greeting), `type.heading`, `type.section` (uppercase section header), `type.body` (task title), `type.meta` (metadata), `type.caption`.
- Spacing `xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32`; radius `sm · md · lg · pill`. Shadow (`shadow.floating`) only for floating things (toast).
- `theme.test` checks WCAG AA contrast for every palette: add new text/background pairs to it.

## Layout
- Mobile-first. Narrow: bottom tab bar (Today, Calendar, Shifts, Projects). Wide (`useIsWide()`, ≥ `layout.wideBreakpoint`): `Sidebar` (areas, projects) + content column centered at `layout.contentMaxWidth` (720).
- Screen padding `spacing.lg`; nothing touches screen edges. Group rows in rounded `surface` cards on the `bg` background.
- Edit/detail screens are pushed on the root stack; tabs live in `app/(tabs)/`.

## Home screen (`app/(tabs)/index.tsx`)
- `HomeHeader`: greeting by time of day + date + summary ("4 today · 1 overdue · 2 done") with a progress bar; a kind line when the day is cleared.
- Quick-add bar, sticky at the top while scrolling; area filter chips under it (hidden on wide, the sidebar filters there).
- Sections from `groupTasks`: Overdue / Today / Tomorrow / This week / Later / No deadline / Done today. Empty sections are hidden; Later, No deadline and Done today are collapsible (Done today starts collapsed).
- Filters come from the URL (`?area=study`, `?project=3`) so the sidebar and chips share them.

## Calendar (`app/(tabs)/calendar.tsx`, `MonthCalendar`)
- Month grid, weeks start on Sunday; days from nearby months are muted and tapping one switches month. Today has an accent ring, the selected day an accent fill. ‹ › select the 1st of the new month (or today in today's month); after midnight a selection on the old today follows to the new one (`useCalendarSelection`).
- Under each day number: up to 3 area dots for open tasks (`dayMarker`), a hollow `success` ring when everything due that day is done; a day with overdue tasks shows its number in `colors.danger`.
- Below the grid: the selected day's tasks as `TaskRow`s (same actions and undo as Today). Area chips filter both. Logic lives in `lib/calendar.ts` (dates are Jerusalem-local).

## Task item (`TaskRow`)
- Checkbox: pop animation + success haptic, then the row fades out after `motion.completeDelay` and moves to Done today, with an undo toast.
- Title, area dot, project or area label, relative deadline (`formatRelativeDue`: "in 2h", "Fri 14:00"), time needed (`formatDuration`: "45m", "1h 30m"); overdue in `colors.danger`.
- Priority is a colored edge at the start of the row (high only), never "!!" text; it is also in the screen-reader label.
- Tap opens `task/[id]`. Native swipe (`SwipeableRow`): right = complete, left = delete (undo toast). The same actions are `accessibilityActions` for screen readers.

## Shifts (`app/(tabs)/shifts.tsx`, `ShiftRow`, `ShiftQuickAdd`)
- Upcoming shifts from the start of today, grouped by local day ("Tomorrow", "Wed", "Sun 20 Dec") in `surface` cards; a muted week summary on top ("2 shifts · 12h 30m in the next 7 days").
- `ShiftQuickAdd`: one line, Enter parses and saves every shift at once (all or nothing) with an undo toast; no preview chips (a tap on the shift fixes it).
- `ShiftRow`: bold tabular time range ("22:00–06:00 +1" when it ends the next day), length and note; a work-colored bar at the start; "Now" in accent while in progress. Tap opens `shift/[id]` (also `shift/new?date=` for manual add); swipe left = delete with undo.
- Logic in `lib/shifts.ts`: an end at or before the start is the next day.

## Quick add (`QuickAdd`)
- While typing, a debounced parse shows preview chips under the input: area, date/time, time needed ("~45m", presets from `DURATION_PRESETS`), priority, project. Tapping a chip opens inline options to correct it; corrections survive re-parses.
- Enter (or the + button) saves: it reuses the preview, or parses and saves in one step. The input clears at once; a toast confirms with undo.
- Web: Enter submits; "N" focuses the input (`isFocusShortcut`) unless the user is typing in a field.

## States and feedback
- Loading: `TaskListSkeleton`, never a spinner for content. Empty: `EmptyState` with a friendly line and a suggestion ("Try: 'submit OS assignment Friday 14:00'"). Error: `ErrorState` with the message and Retry.
- Optimistic updates for add/complete/edit; deletes are deferred until the toast closes (the id is hidden via `usePendingDeletes`, so refetches can't bring it back); undo just un-hides it.
- Toasts (`useToast().show`) with undo for add, complete and delete; haptics via `lib/haptics.ts` (no-op on web).
- Animations last 150–250 ms (`motion.fast|normal|slow`) and are skipped when `useReducedMotion()` is true.

## Language and accessibility
- RTL and LTR both work: use `start`/`end`, never left/right, for rows and user text (physical sides only for swipe backgrounds). Mixed Arabic/Hebrew/English titles must wrap and follow their own direction.
- Touch targets ≥ `layout.minTouch` (44): size the `Pressable`, or use `hitSlop`.
- WCAG AA contrast (checked in tests). Every control has `accessibilityRole` and a label when its text isn't descriptive; progress uses `accessibilityRole="progressbar"`; toasts announce politely.

## Reuse before you build
`Chip`, `AreaPicker`, `TaskRow`, `MonthCalendar`, `SwipeableRow`, `QuickAdd`, `HomeHeader`, `Sidebar`, `TabIcon`, `Toast`, `Skeleton`, `States` (`EmptyState`, `ErrorState`). Pure logic goes in `lib/` (`tasks.ts`, `time.ts`, `calendar.ts`, `quickAdd.ts`) with tests; undoable actions in `api/actions.ts`.

## Per-screen checklist (before finishing any UI work)
- [ ] Tokens only: no raw colors, sizes from the scales.
- [ ] Light and dark both checked.
- [ ] RTL: a long Arabic or Hebrew title wraps and reads correctly.
- [ ] Loading (skeleton), empty and error (retry) states.
- [ ] Undo for every destructive action.
- [ ] Touch targets ≥ 44 and screen-reader labels.
- [ ] Web at a wide width: sidebar, centered column, Enter/"N" shortcuts.
- [ ] Reduced motion respected; tests, lint and typecheck pass.
