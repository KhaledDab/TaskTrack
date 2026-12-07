---
paths:
  - "backend/**"
  - "mobile/**"
---
# Testing

- Write tests with the code, not after. A task is done only when tests and lint pass (commands in CLAUDE.md); report the results when you finish.
- Backend (pytest): test each service, endpoint and parser case. Use the in-memory DB fixtures in `tests/conftest.py` and the fake Gemini client in `tests/fakes.py`; unit tests never call the network.
- Parser: every parser change keeps cases for English, Hebrew, Arabic and mixed input, in both the mocked tests and `tests/test_task_parser_live.py`.
- Live tests call the real Gemini API and are marked `@pytest.mark.live`. `uv run pytest` skips them (`addopts = "-m 'not live'"` in `pyproject.toml`); they run only with an explicit `uv run pytest -m live` (needs `GEMINI_API_KEY`). Run them only when the user asks or the prompt changes. Any new test that hits the network must carry the `live` marker.
- Mobile (Jest, `__tests__/*-test.ts[x]`): test hooks, `lib/` logic and components with logic. Mock `fetch` with `test-utils` (`mockFetch`, `createWrapper`). React Native Testing Library v14 is async: `await render(...)`, `await fireEvent...`.
- Time logic: include a winter (UTC+2) and a summer (UTC+3) case for Asia/Jerusalem.
