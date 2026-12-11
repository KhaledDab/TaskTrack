---
paths:
  - "mobile/**"
---
# Mobile conventions

## Layout
```
mobile/
  app/         # Expo Router: _layout.tsx (stack), (tabs)/ (index = Today, calendar, shifts, projects), task/[id], shift/[id]
  components/  # reusable UI (catalog in .claude/skills/ui-design)
  api/         # client.ts (fetch + ApiError), hooks.ts (TanStack Query), actions.ts (undoable actions)
  lib/         # pure logic: time.ts, duration.ts, shifts.ts, tasks.ts, calendar.ts, taskForm.ts, quickAdd.ts, haptics.ts, useNow.ts, useCalendarSelection.ts
  theme/       # tokens.ts (design tokens) and index.ts (useTheme, createStyles)
  types/       # api.ts mirrors backend/app/schemas
```

## Rules
- TypeScript strict: no `any`, no `@ts-ignore`. PascalCase components, camelCase functions.
- Install packages with `npx expo install <pkg>` so versions match the Expo SDK.
- Styles only from `theme/` tokens via `createStyles((t) => ...)`: no hex values in screens or components; spacing, radius, type and touch sizes come from the scales (small fixed shapes like dots may use plain numbers). Add a token if one is missing (and a contrast case in `theme-test.ts` for new text colors).
- RTL: user text can be Arabic or Hebrew. Never set `textAlign: 'left'|'right'` or left/right margins/paddings on user text or rows; use `start`/`end` variants and let text follow its own direction.
- Times: show deadlines in Asia/Jerusalem using `lib/time.ts`; send UTC ISO strings to the API.
- `types/api.ts` must match `backend/app/schemas/`; update both in the same change.
- `<Link asChild>` merges the child's style by spreading objects: give the child one flat style (`StyleSheet.flatten([...])`), never an array or a `({ hovered }) => ...` function (both break on web); track hover with `onHoverIn`/`onHoverOut`.
- Screens call the API only through hooks in `api/hooks.ts` or `api/actions.ts`; logic worth testing goes in `lib/` or a hook, not inline in a screen.
