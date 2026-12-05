# Tasks: sandboxed-code-frame

> Library half of buildiq `pages-custom-code` (REQ-BQCC-003, REQ-BQCC-004);
> rows `pg-custom-js`, `pg-custom-code-component` (buildiq). `kind: code`.
> Checkbox budget: 7 tasks x 2 = 14 unindented `- [ ]` lines (cap 20).

## Implementation tasks

### Task 1: Manifest keys and refusals
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-manifest-declares-code-and-expressions-in-typed-keys`
  > DECISION 5 Dec (hermiq): the maker-code widget key is `code-frame`, not `code`: `code` already names the QR / barcode widget (scan-and-generate-codes, in libraryWidgetKeys), and #2952's refusal would have rejected a QR widget without a code block. Schema 2.236.0; design and spec amended; a guard test keeps widgetKey `code` valid without a block.
  > 5 Dec, hermiq (overflow), partial: the code half is built: `$defs.codeBlock` (`html`, `css`, `js`, `inputs` of object/rows/route/user, no other key), `config.code` and the widget `code` block (schema 2.234.0, hash recorded), and the D1 refusals in `validateManifestV2` (code on a non-custom page, code beside `component`, a code block on another widget key, a `code` widget without `id` or without its block), each naming the page or widget; tests/utils/validateManifestCode.spec.js 6 green, mutation red. Expression half (same run, schema 2.235.0): `$defs.expressionCondition` taken by a form field's `visibleWhen` only (every other `visibleWhen` still refuses `expression`), a form field's `expressionDefault`, and a text check on `columns[].expression` in `validateManifestV2`.
- **files**: `src/schemas/app-manifest-v2.schema.json`, `src/utils/validateManifest.js`, `tests/utils/validateManifestCode.spec.js`
- **acceptance_criteria**:
  - `config.code`, the widget `code` block, `columns[].expression`, `expressionDefault` and form `visibleWhen.expression` validate
  - Each refusal of design D1 fails with a message naming the page or widget
  - Verify: jest; `npm run build:validators` leaves no diff
- [x] Implement
- [x] Test
  tests/utils/validateManifestCode.spec.js 10 green (code keys, each D1 refusal naming the page or widget, expressions accepted on form fields and refused elsewhere, expression columns); tests/schemas 657 green with the version test and recorded hashes; `npm run build:validators` regenerates the gitignored compiled validator. Mutation checks: dropping the widget-key refusal and dropping the column check each redden their test (seen).

### Task 2: The protocol checks
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame`
- **files**: `src/codeFrame/protocol.js`, `tests/codeFrame/protocol.spec.js`
- **acceptance_criteria**:
  - A message fails on the wrong source, an origin other than `"null"`, a wrong channel, over 64 KB, or an unknown type, each tested on its own
  - Verify: jest; mutation check: removing the source check reddens the two-frames test
- [x] Implement
  5 Dec, hermiq (overflow): `src/codeFrame/protocol.js`: `checkCodeFrameMessage` (source, origin, shape, size in UTF-8 bytes, channel, type per frame kind, in that order; an origin other than "null" returns `removeFrame`), `createCodeFrameChannel`, and the `connect` / `inputs` builders (declared inputs only, JSON copies) for Task 3 to use.
- [x] Test
  tests/codeFrame/protocol.spec.js 12 green: each refusal on its own, the two-frames case, bytes not characters, inputs carry no token. Mutation check: removing the source check reddens the two-frames and other-frame tests (2 of 12, seen).

### Task 3: `CnCodeFrame`
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-a-code-page-or-code-widget-renders-in-a-fixed-sandbox`
- **files**: `src/components/CnCodeFrame/`, `src/components/CnAppRoot/CnAppRoot.vue`, `src/components/index.js`, `src/index.js`, `tests/components/CnCodeFrame.spec.js`, `tests/a11y/CnCodeFrame.a11y.spec.js`
- **acceptance_criteria**:
  - The rendered iframe has `sandbox="allow-scripts"`, no `allow`, `referrerpolicy="no-referrer"` and a `title`
  - No resolver, no user, or a cross-origin URL renders the placeholder and no iframe
  - A second `load` removes the frame and shows the stopped sentence; inputs are posted as JSON copies without any token
  - Verify: jest; `npm run check:a11y`; `npm run check:public-safe` still passes
- [x] Implement
  5 Dec, hermiq (overflow): `CnCodeFrame` (iframe `sandbox="allow-scripts"`, no `allow`, `referrerpolicy="no-referrer"`, a title; placeholder without resolver, user or same-origin http(s) URL; second `load` stops, removes and explains; inputs posted as JSON copies of the declared names only; every message through `checkCodeFrameMessage`, a named origin removes the frame; checked requests emitted as `request`). `CnAppRoot.codeFrameUrl` provided as `cnCodeFrameUrl`. Exported from both barrels; docs page cn-code-frame.md; nl strings.
- [x] Test
  tests/components/CnCodeFrame.spec.js 6 green; tests/a11y/CnCodeFrame.a11y.spec.js 2 green (frame, placeholder, stopped note); `check:public-safe` OK; `check:docs` and `check:jsdoc` green (CnCodeFrame 10/10); partial regenerated. Mutation: ignoring the second load reddens the stop test (seen).

### Task 4: `navigate`, `notice` and `setField`
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-frame-asks-the-page-decides`
- **files**: `src/components/CnCodeFrame/CnCodeFrame.vue`, `tests/components/CnCodeFrameRequests.spec.js`
- **acceptance_criteria**:
  - `navigate` pushes only a manifest page id with its own params; `notice` is plain text, capped and rate-limited
  - `setField` writes the shown record through `saveObject`, refuses a `readOnly` or unknown property, and a 403 shows "You cannot change this record."
  - Verify: jest with a stubbed store; mutation check: taking the record id from the message reddens the IDOR test
- [x] Implement
  5 Dec, hermiq (overflow): `src/codeFrame/requests.js` `createCodeFrameRequestHandler` (navigate to a manifest page id with only its own string params; notice plain text cut at 200, once per 2 s per frame; setField only with the `object` input, for a schema property that is not readOnly and of the right type, writing the page's record through `saveObject`, one at a time; a refusal toasts "You cannot change this record."); CnCodeFrame wires it (`object`, `schema`, `saveObject` props; `cnManifest` inject; `$router`).
- [x] Test
  tests/codeFrame/requests.spec.js 8 green and tests/components/CnCodeFrameRequests.spec.js 2 green. Mutation: taking the record id from the message reddens the IDOR test (seen).

### Task 5: Code pages and code widgets
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-a-code-page-or-code-widget-renders-in-a-fixed-sandbox`
- **files**: `src/components/CnPageRenderer/CnPageRenderer.vue`, `src/components/CnWidgetGrid/builtInWidgets.js`, `src/utils/libraryWidgetKeys.js`, `tests/components/CnPageRendererCode.spec.js`
- **acceptance_criteria**:
  - A custom page with `config.code` and a `code-frame` widget mount `CnCodeFrame` with the declared inputs
  - `tests/utils/libraryWidgetKeys.spec.js` stays green with the new key
  - Verify: jest
- [x] Implement
  5 Dec, hermiq (overflow): `CnCodeFrameWidget` (reads the `code` block, posts `object` from the detail context, `route` params and `user` uid/display name; never `rows` on these surfaces; `setField` through the detail store's `saveObject`), registered as built-in widget `code-frame` (CnWidgetGrid forwards the entry's top-level `code` and `id`) and in `BUILT_IN_WIDGET_KEYS`; CnPageRenderer dispatches a custom page with `config.code` and no `component` to it with only the code block, page id and title.
- [x] Test
  tests/components/CnPageRendererCode.spec.js 4 green; tests/utils/libraryWidgetKeys.spec.js green with the new key; CnPageRenderer*, CnWidgetGrid* and tests/packaging 701 green; check:docs and check:jsdoc green (CnCodeFrameWidget 8/8).

### Task 6: The frame runtimes and the evaluator
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page`
- **files**: `src/codeFrame/frameRuntime.js`, `src/codeFrame/evaluatorRuntime.js`, `rollup.config.js`, `package.json`, `src/composables/useExpressionEvaluator.js`, `src/components/CnDataTable/CnDataTable.vue`, `src/components/CnFormPage/CnFormPage.vue`, `src/utils/visibleWhen.js`, `tests/composables/useExpressionEvaluator.spec.js`
- **acceptance_criteria**:
  - The build emits `dist/code-frame/frame-runtime.js` and `dist/code-frame/evaluator-runtime.js` without imports
  - Expression columns, `expressionDefault` and `visibleWhen.expression` take their values from the evaluator; a timeout or error renders the marker, a failed visibility hides the field
  - No page without an expression creates an evaluator frame
  - Verify: jest; `npm run check:build`
- [x] Implement
  5 Dec, dossiq-3 (overflow): `src/codeFrame/frameRuntime.js` (`window.cn`: inputs, onInputs, navigate, notice, setField; answers only `window.parent` on the connect channel; theme custom properties on `:root`) and `src/codeFrame/evaluatorRuntime.js` (strict `new Function` over row/values/user/route, `{ key, value }` or `{ key, error }`, non-JSON is an error), both importing nothing and emitted by `rollup.config.js` as IIFE `dist/code-frame/frame-runtime.js` and `dist/code-frame/evaluator-runtime.js`. `useExpressionEvaluator.js`: `createExpressionEvaluator` makes one hidden `allow-scripts` frame on the first batch (none before), checks every answer with `checkCodeFrameMessage` kind `evaluator`, removes the frame after 1 s without an answer, on a non-opaque origin or on a second load, and the next batch gets a fresh frame; `evaluatorDocumentUrl` asks `codeFrameUrl` for kind `evaluator` under CnCodeFrame's same-origin rule. CnPageRenderer provides one per page and drops it on page change and unmount. CnDataTable: `columns[].expression` cells from one batch per row set, a failed cell empty with the marker "Could not compute this value" (icon, tooltip, hidden text). CnFormPage: `expressionDefault` on open and on every answer change until the person types in the field; `visibleWhen.expression` hides on failure or before an answer. `visibleWhen.js` never runs an expression and hides. en + nl catalogue entry for the marker.
- [x] Test
  tests/codeFrame/runtimes.spec.js 11, tests/composables/useExpressionEvaluator.spec.js 9, tests/components/CnDataTableExpression.spec.js 4, tests/components/CnFormPageExpression.spec.js 6 green; CnDataTable* 253, CnFormPage* + visibleWhen 164, CnPageRenderer* 236, codeFrame/CnCodeFrame*/libraryWidgetKeys green. `npm run check:build` green; dist/code-frame/*.js contain no `import`. Real Chromium (Playwright, page served with `connect-src 'none'`): the built evaluator runtime in an `allow-scripts` frame answered from origin `"null"` with `r1: 37.5`, an expression reading `parent.document` answered `error: thrown`; the built frame runtime got its inputs and its `fetch` failed.

### Task 7: Docs and an end-to-end check
- **spec_ref**: `openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame`
- **files**: `docs/components/cn-code-frame.md`, `e2e/code-frame.e2e.js`, `e2e/fixtures/code-frame/`
- **acceptance_criteria**:
  - Docs state the sandbox value, the inputs, the three requests, and what a host must serve
  - A harness page serves a fixture document with a strict policy: a fetch from the frame fails, a `setField` on a read-only record shows the refusal, a self-navigation stops the frame
  - Verify: `npm run check:docs`, `npm run check:docs-fresh`, `npm run test:e2e -- code-frame`
- [x] Implement
  5 Dec, dossiq-3 (overflow): `docs/components/cn-code-frame.md` states the sandbox value, the inputs, the three requests, the resolver's two kinds, what a host must serve (strict policy, no `connect-src`, the runtime inlined first, `'unsafe-eval'` for the evaluator only), the `cn` API and the expressions; the stale `widgetKey: "code"` corrected to `code-frame`. Harness `e2e/harness/CodeFrameHarness.vue` (`?codeframe=<fixture>`), fixtures `e2e/fixtures/code-frame/` served by the spec with the built frame runtime inlined and `default-src 'none'; script-src 'unsafe-inline'`.
- [x] Test
  `e2e/code-frame.e2e.js` 3/3 in Chromium (sandbox `allow-scripts` and no `allow`, the frame's fetch fails; a `setField` on a readOnly property never writes and one on a record the reader may only read shows "You cannot change this record." with the record unchanged; a self-navigating frame is stopped and removed). `npm run check:docs` green. Side finding while building the harness: an inline `:input-values="{ object }"` re-posts the inputs on every render, and a frame that answers inputs with a notice then loops; the harness passes a computed, as CnCodeFrameWidget does.
