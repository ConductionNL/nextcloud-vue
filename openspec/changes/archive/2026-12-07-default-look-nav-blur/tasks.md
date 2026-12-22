# Tasks: default-look-nav-blur

## 1. CnAppRoot

- [x] 1.1 `isNavBlurShell()`: not the board look, shell phase, `CnAppNav`
      (no `#menu`, not `hideMenu`); the root carries `cn-app-root--nav-blur`
      and the `CnAppNav` carries `cn-app-root__nav`.
- [x] 1.2 `#content-vue.cn-app-root--nav-blur` drops the backdrop filter; its
      `.cn-app-root__nav` takes `var(--filter-background-blur)`.
- [x] 1.3 jest: `tests/components/CnAppRootNavBlur.spec.js`.

## 2. Measured

- [x] 2.1 Reference stack before/after (PR body): compositor draw per frame,
      first useful content and total on OpenRegister pages; before/after
      screenshots and a pixel comparison of the OR dashboard.
