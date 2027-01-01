# A widget shows two files of a record and the findings of one

## Why

OpenCatalogi's redaction page (ConductionNL/opencatalogi#4124) is a hand-written view. The one thing no shared widget offers is the review part: switch between the redacted copy and the original of a record, open either in the viewer, and see the findings of the redacted copy with kept and rejected counts. With that widget the page can be a manifest detail page.

## What changes

- New component `CnFilePair`, registered as the `file-pair` widget type for detail pages. Its `content` names the record (`load` or `record`), the file fields (`files`) and the findings endpoint (`findings`). It names no procedure.

## Impact

New component, its docs page and its registration. Nothing else changes.
