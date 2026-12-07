---
name: add-feature
description: Step-by-step workflow for adding a feature to Task Track end to end (backend model through mobile UI, tests and docs). Use when building any new feature or endpoint.
argument-hint: "[feature description]"
---
# Add a feature: $ARGUMENTS

First confirm the feature belongs to the CURRENT phase in CLAUDE.md. If it belongs to a later phase, stop and say so.

Follow the conventions in `.claude/rules/` (backend, mobile, testing). Write each layer's tests as you finish that layer.

1. **Model**: add or change SQLAlchemy models in `backend/app/models/`.
2. **Schema**: Pydantic request/response models in `backend/app/schemas/`.
3. **Service**: business logic in `backend/app/services/`, raising errors from `app/errors.py`. Add service tests.
4. **Endpoint**: thin handler in `backend/app/api/`, router registered in `main.py`. Add endpoint tests in `tests/test_api.py` (or a new file).
5. **Migration**: generate and review it as in the backend rules, then apply it (`Migrate` in CLAUDE.md).
6. **Mobile types and hooks**: mirror the schemas in `mobile/types/api.ts`; add query/mutation hooks in `mobile/api/hooks.ts`. Add hook tests.
7. **UI**: build screens and components with the `ui-design` skill. Add tests for components with logic.
8. **Verify**: run the backend and mobile test and lint commands from CLAUDE.md. Fix every failure before going on.
9. **README.md**: update the features and usage sections for what the user can now do.
10. **CLAUDE.md**: update only if the stack, commands or roadmap changed (folder layouts live in `.claude/rules/`; update those if structure changed).
11. **Report**: summarize what changed and give the test and lint results.
