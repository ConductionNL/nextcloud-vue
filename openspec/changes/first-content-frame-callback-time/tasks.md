# Tasks: first-content-frame-callback-time

- [x] 1.1 `testing/performance.js`: the recorder sets a change's frame to `performance.now()` in the callback; `PAINT_RECORDER` exported, typed in `performance.d.ts`.
- [x] 1.2 jest `tests/testing/performance.spec.js`: a frame begun before a long task is timed when its callback runs; text changes keep their own frame.
- [x] 1.3 Reference stack: callback vs argument times on dossiq My work (PR body).
