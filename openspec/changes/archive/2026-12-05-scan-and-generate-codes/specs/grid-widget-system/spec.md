# grid-widget-system Delta: scan-and-generate-codes

**Status**: amended (superseded by shipped specs)
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [scan-and-generate-codes](../../)

## Purpose

A detail page shows a QR code or a barcode for its record. Answers
buildiq `pages-qr-and-barcodes`, REQ-BQQR-003. Row `pg-generate-code`
(buildiq matrix).

## Amended to the shipped design (archive, 5 Dec 2026)

This delta's requirement was shipped on a narrower design by a later change, whose
main spec now holds it: `specs/code-widget` ("A detail page can show a record as a code"). Reading stays on the browser's own `BarcodeDetector`
(no `@zxing/library`), the camera reads inline in the field and on the index page
(no `CnCodeScannerDialog`), and the index page filters through the address instead of a
separate lookup (see tasks.md, DECISION). Nothing from this delta is synced; the original
text stays in git history.
