# Tasks: scan-and-generate-codes

> Sibling half of buildiq `pages-qr-and-barcodes` (REQ-BQQR-001 to
> REQ-BQQR-003). Rows `pg-scan-code`, `pg-generate-code` (buildiq).
> `kind: code`.
> Checkbox budget: 7 tasks x 2 = 14 unindented `- [ ]` lines (cap 20).
>
> Reconciled 5 Dec 2026 (app-lane humaniq). Three later changes shipped this
> scope on a narrower design: `scan-field` (CnScanField, `utils/barcodeScan.js`,
> the `scan` form type), `index-scan` (`scan` on CnIndexPage) and `code-widget`
> (`utils/barcode1d.js`, `utils/qr.js`, CnCodeWidget as widget type `code`).
> DECISION (lane humaniq, conservative): reading stays on the browser's own
> `BarcodeDetector`, as `scan-field` decided ("no library"); `@zxing/library`
> is not added to the shared library, so a browser without it takes a typed
> code. The camera reads inline in the field and on the index page, so no
> separate `CnCodeScannerDialog`. The index page filters the list on the code
> through the address (`index-scan`) instead of a separate `_limit=2` lookup.
> Before archiving, the delta specs here must be amended to that design.
> Done on archive (5 Dec 2026, or-06): each delta now points at the main spec
> that holds its requirement (index-scan, scan-field, code-widget); nothing synced.

## Implementation tasks

### Task 1: The dependency and its bundle rules
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/index-page/spec.md#requirement-a-scanner-reads-qr-codes-and-barcodes-and-always-accepts-typing`
- **files**: `package.json`, `rollup.config.js`, `rollup.config.vue3.mjs`
- **acceptance_criteria**:
  - `@zxing/library` in `dependencies` only, external in both configs beside `@toast-ui/`
  - `dist/` holds no copy of it and no top-level import of it
  - Verify: `npm run build`, then `npm run check:bundled-peers` and `npm run check:dist-sideeffects`
- [x] Dropped by the DECISION above: no `@zxing/library` in the shared library
- [x] Nothing to bundle: `package.json` has no decoder dependency

### Task 2: Camera stream and decoder
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/index-page/spec.md#requirement-a-scanner-reads-qr-codes-and-barcodes-and-always-accepts-typing`
- **files**: `src/composables/useCameraStream.js`, `src/composables/useCodeDecoder.js`, `tests/composables/useCameraStream.spec.js`, `tests/composables/useCodeDecoder.spec.js`
- **acceptance_criteria**:
  - The stream starts on request and every track stops on `stop()` and scope dispose
  - The decoder uses `BarcodeDetector` when it lists the three formats, else imports `@zxing/library`; fixture images of each format decode
  - Verify: jest with a `getUserMedia` fake and image fixtures; mutation check: skipping the track stop on dispose reddens the release test
- [x] Implement: `utils/barcodeScan.js` (BarcodeDetector for qr, code128, ean13; the camera only on Scan, the camera let go after a read; shipped by scan-field). The zxing fallback is dropped by the DECISION above
- [x] Test: tests/components/CnScanField.spec.js (formats, support check, camera on Scan only and released, refusal says to type)

### Task 3: `CnCodeScannerDialog`
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/index-page/spec.md#requirement-a-scanner-reads-qr-codes-and-barcodes-and-always-accepts-typing`
- **files**: `src/dialogs/CnCodeScannerDialog.vue`, `src/index.js`, `tests/dialogs/CnCodeScannerDialog.spec.js`, `tests/a11y/CnCodeScannerDialog.a11y.spec.js`
- **acceptance_criteria**:
  - Emits `detected` from the decoder and from Enter in the input; a refusal shows the message and keeps the input
  - Verify: jest; `npm run check:a11y`
- [x] Dropped by the DECISION above: the camera reads inline in CnScanField and on the index page, no separate dialog
- [x] Nothing to test beyond task 2 and 4

### Task 4: The scan action and lookup on the index page
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/index-page/spec.md#requirement-an-index-page-opens-or-filters-by-a-scanned-value`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `src/components/CnActionsBar/CnActionsBar.vue`, `src/schemas/app-manifest-v2.schema.json`, `tests/components/CnIndexPageScan.spec.js`
- **acceptance_criteria**:
  - No button without `config.scan.enabled`; the lookup request carries the field and `_limit=2` and leaves the list untouched
  - Zero, one with `open`, and several matches behave as specified
  - Verify: jest asserting the request and the emitted row click; `npm run build:validators` leaves no diff
- [x] Implement: `config.scan` on CnIndexPage (shipped by index-scan): no scan field without it; the code filters the list through the address on `scan.field`, `onMatch: "open"` opens a single match, no match says so
- [x] Test: tests/components/CnIndexPageScan.spec.js 3/3

### Task 5: `CnScanField`
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/manifest-form-logic/spec.md#requirement-a-scan-field-fills-a-text-value-from-the-scanner`
- **files**: `src/components/CnScanField/`, `src/composables/cnFormFieldRenderer.js`, `src/schemas/app-manifest.schema.json`, `src/utils/validateManifest.js`, `tests/components/CnScanField.spec.js`
- **acceptance_criteria**:
  - `scan` validates on form pages with `formats`; the field types and scans into the same value
  - Verify: jest
- [x] Implement: CnScanField and the `scan` renderer branch (scan-field); `scan` with `formats` now validates on form pages (v1 enum, `validateManifest`), an unknown format and a settings page are refused
- [x] Test: tests/components/CnScanField.spec.js; tests/utils/validateManifestDeviceFields.spec.js (scan case)

### Task 6: Encoders and the `code` widget
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/grid-widget-system/spec.md#requirement-a-code-widget-draws-a-qr-code-or-barcode-for-the-record`
- **files**: `src/utils/barcodeEncode.js`, `src/components/CnObjectCodeWidget/`, `src/components/CnWidgetGrid/registerDashboardWidgets.js`, `tests/utils/barcodeEncode.spec.js`, `tests/components/CnObjectCodeWidget.spec.js`
- **acceptance_criteria**:
  - EAN-13 and Code 128 bar patterns match reference vectors; a drawn code decodes back to its value through `useCodeDecoder`
  - The widget registers as `code` for the detail page, draws from a field and from the address, explains an invalid value, and downloads SVG
  - Verify: jest; mutation check: a wrong EAN-13 check digit reddens the reference test
- [x] Implement: `utils/barcode1d.js` (Code 128 set B, EAN-13 with guards and check digit), `utils/qr.js`, CnCodeWidget registered as `code` (from a field or the address, explains an invalid value, Download as SVG); shipped by code-widget
- [x] Test: tests/components/CnCodeWidget.spec.js (107 Code 128 symbols, check symbol, EAN-13 refuses a wrong check digit), tests/utils/qr.spec.js, tests/components/CnQrCode.spec.js. Decoding a drawn code back is not tested: jsdom has no BarcodeDetector

### Task 7: Docs and an end-to-end run
- **spec_ref**: `openspec/changes/scan-and-generate-codes/specs/index-page/spec.md#requirement-an-index-page-opens-or-filters-by-a-scanned-value`
- **files**: `docs/components/cn-code-scanner-dialog.md`, `docs/components/cn-scan-field.md`, `docs/components/cn-object-code-widget.md`, `docs/components/cn-index-page.md`, `e2e/scan-and-codes.e2e.js`
- **acceptance_criteria**:
  - A harness index page with a fake camera stream showing a QR code opens the record; a detail page renders the code widget
  - Verify: `npm run check:docs`, `npm run check:docs-fresh`; `npm run test:e2e -- scan-and-codes`
- [x] Implement: docs exist for CnScanField, CnCodeWidget and the index page `scan` (shipped). `e2e/scan-and-codes.e2e.js` on the harness (`?indexscan=1`, real router): Scan opens Chromium's fake camera, the playing frames reach the detector with the page's formats, the code lands in the address, the one match opens, the camera is let go, and the detail draws the record's Code 128 widget; a typed code takes the same path. Chromium on Linux ships no `BarcodeDetector`, so the run installs one that answers only for a playing video frame (decoding itself is the browser's, per the DECISION); no y4m clip needed
- [x] Test: `e2e/scan-and-codes.e2e.js` 2/2 on the Vite harness (5 Dec 2026); mutation: dropping the camera release after a read in CnScanField reddens it
