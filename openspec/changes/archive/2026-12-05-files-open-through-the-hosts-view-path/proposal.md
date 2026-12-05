# Proposal: files-open-through-the-hosts-view-path

## Summary

`CnFilesCard` and `CnFilesTab` take a `viewUrl`: the host app's own path for one file of the object, with `{register}`, `{schema}`, `{objectId}` and `{fileId}` placeholders. When it is set, a file opens only there, in a new tab.

## Why

decidiq records who opened a paper under a confidentiality restriction (decidiq `embargo-geheimhouding` REQ-EMB-007) and watermarks it, in its own paper view path (`/apps/decidiq/api/papers/{schema}/{objectId}/{fileId}/view`). The Documents leaf on an agenda item or a meeting reads the files straight from OpenRegister and opens them in the Viewer, so such a reading passes no decidiq code and is not recorded. Decided (Ruben, 25 Nov 2026): decidiq reads OpenRegister-stored papers only through its paper view path.

## What changes

- `src/utils/fileViewUrl.js` fills the template from the object and the file id.
- `CnFilesCard`: with a `viewUrl`, a click on a file opens the filled path in a new tab instead of the Viewer or the in-page preview.
- `CnFilesTab`: the same for Open; and, because every other way to the stored file would pass the host by, it draws the plain list (no folder browser), no thumbnails, and no Office, Download, Details, Show in Files or Copy link actions. Upload and Delete stay.
- A manifest sets it on an `integration` widget with `props.viewUrl`; `CnDetailWidgetHost` already hands a widget's `props` to the leaf.

Without a `viewUrl` nothing changes.
