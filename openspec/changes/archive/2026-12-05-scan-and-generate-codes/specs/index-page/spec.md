# index-page Delta: scan-and-generate-codes

**Status**: amended (superseded by shipped specs)
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [scan-and-generate-codes](../../)

## Purpose

An index page scans a QR code or barcode with the device camera and
opens or filters to the matching record. Answers buildiq
`pages-qr-and-barcodes`, REQ-BQQR-001. Row `pg-scan-code` (buildiq
matrix).

## Amended to the shipped design (archive, 5 Dec 2026)

This delta's requirement was shipped on a narrower design by a later change, whose
main spec now holds it: `specs/index-scan` ("An index page finds a record by scanning its code") and `specs/scan-field` ("A field can be filled by scanning a code"). Reading stays on the browser's own `BarcodeDetector`
(no `@zxing/library`), the camera reads inline in the field and on the index page
(no `CnCodeScannerDialog`), and the index page filters through the address instead of a
separate lookup (see tasks.md, DECISION). Nothing from this delta is synced; the original
text stays in git history.
