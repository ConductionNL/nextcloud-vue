---
kind: code
---

# Proposal: l10n-nextcloud-native-catalogue

## Summary

Every fleet app used to bundle all 37 of the library's catalogues, so a Dutch
reader downloaded every language. Nextcloud already serves an app's own
`l10n/<lang>.js` for the reader's language only. The library's strings now ride
in that file, and a reader downloads only their own language.

## What changes

1. `scripts/library-l10n-entries.js` exports `libraryEntries(lang)`: the
   library's strings for one language, with its plural keys and a marker key.
   English carries no identity entries.
2. An app's `scripts/build-l10n-js.js` merges those entries under its own keys
   (the app's value wins on a shared key) into the browser `l10n/<lang>.js`,
   never into the PHP `l10n/<lang>.json` slice.
3. `registerTranslations({ appId })` registers the library's strings from the
   app's catalogue when it holds the marker, and reads no bundled catalogue.
4. An app that has not migrated keeps working: the library loads its own
   catalogue for the reader's language with one dynamic import per language
   (`src/l10n/loaders.js`), and `registerTranslations()` then returns a promise
   that the app awaits before it mounts.

## Out of scope

OpenRegister keeps its own per-language loader
(`src/services/libraryTranslations.js`): it already ships one chunk per
language, so a Dutch reader downloads one catalogue there too. Moving its
library strings into its 37 catalogues would add keys to every locale for no
further saving.

## Status

Built and merged across the library and the 18 fleet apps (nextcloud-vue#3647,
and one Phase B PR per app). This change records the behaviour; the before and
after bundle sizes are the one open task.
