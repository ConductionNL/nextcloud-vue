# Tasks: flow-canvas-run-animation

- [x] `useFlowStore.watchRun(uuid)` — poll `GET /apps/openregister/api/flow-runs/{uuid}`
      every 3s (floor 2s) while status is in `queued|running|suspended`;
      self-stop on terminal status / re-watch / teardown; pause on
      `visibilitychange` with one refetch on return (CnFlowRunsWidget
      precedent); expose the run and its log with an index-diffed "new steps"
      view.
- [x] `useFlowStore.run()` keeps the uuid the POST returns and starts the
      watch instead of only refreshing the run list.
- [x] Animator in `CnFlowDetail` — ordered step queue, bounded catch-up pace
      for bursts, cursor-derived node/edge state; anticipation state (start
      node pulse) while `running` with an empty log; teardown on unmount,
      graph edit, or new watch.
- [x] Run-state rendering in `CnFlowDetail`'s node slot — halo pulse
      (current), success accent (completed/pinned), error colour (failed /
      stopped-with-error), pulsing hold (suspended) — Nextcloud CSS variables
      only.
- [x] Edge trace overlay in `CnFlowDetail`'s edge slot — success-coloured
      segment travelling the executed edge via `stroke-dashoffset` travel;
      quiet success stroke kept on executed edges. (The tree moved since this
      was written: `edgeGeometry()` is gone - Vue Flow routes the lines - so
      the trace rides CnFlowEdge's direction-pulse path over the same routed
      geometry, and the run classes travel on the edge records through the
      canvas's existing `edges` prop.)
- [x] Steps whose `transition` matches no canvas node are skipped and
      surfaced, never remapped.
- [x] Replay affordance on an inspected completed run in `CnFlowSidebar`'s
      Runs tab — plays `store.steps` through the same animator, per-hop timing
      scaled from real `durationMs` and clamped; cancellable.
- [x] `prefers-reduced-motion: reduce` — static state colouring, no dash
      travel, no pulses.
- [x] JSDoc + regenerated docs partials for every touched prop/event/slot;
      `npm run check:docs` and `npm run check:jsdoc` clean.
- [x] Unit tests — watcher lifecycle (start/stop/visibility/terminal),
      index-diffing across a suspend/resume, burst catch-up ordering,
      unknown-node skip, reduced-motion class output.
- [x] Live verification against openregister on :8080 — run a real multi-step
      flow from the editor and a replay of a stored run; confirm no polling
      survives navigating away (network tab).
      Done 6 Dec 2026 (pipelinq overflow), NC 34 + PostgreSQL 16, OpenRegister
      main 3b245e37 on nextcloud-vue 2.312.0-dev.21, Chromium: flow
      aut-live-two-steps (manual trigger, two notification steps, compiled by
      buildiq). Run from the editor: POST /flows/{id}/run, then one
      GET /flow-runs/{uuid} every 3.0 s while queued, stopping at the terminal
      read (3.2 s when the worker ran at once, 24.3 s when it ran later); the
      trigger holds the active pulse while the log is empty, then trigger done,
      edge tracing, step active, and all nodes done with the edges traced.
      Replay on the canvas (run sidebar, Logs) on a completed run plays the same
      sequence and ends with the edges taken; a queued run offers no Replay.
      After leaving for Registers in-app, no flow-runs request in 12 s.