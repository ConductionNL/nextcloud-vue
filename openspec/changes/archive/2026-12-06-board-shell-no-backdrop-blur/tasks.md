# Tasks: board-shell-no-backdrop-blur

## 1. CnAppRoot

- [x] 1.1 `isOpaqueShell()`: board look, shell phase, default navigation or
      `hideMenu`; the root carries `cn-app-root--opaque-shell` then.
- [x] 1.2 `#content-vue.cn-app-root--opaque-shell` sets `backdrop-filter: none`.
- [x] 1.3 jest: `tests/components/CnAppRootOpaqueShell.spec.js`.

## 2. Measured

- [x] 2.1 Reference stack before/after (PR body): draw time per frame, first
      useful content and total on dossiq pages; pixel comparison.
