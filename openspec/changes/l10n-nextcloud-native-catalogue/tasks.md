# Tasks: l10n-nextcloud-native-catalogue

### Task 1: The library's strings for one language
- **spec_ref**: `openspec/changes/l10n-nextcloud-native-catalogue/specs/l10n/spec.md#requirement-the-librarys-strings-ride-in-the-apps-own-catalogue`
- **files**: `scripts/library-l10n-entries.js`, `src/l10n/index.js`, `tests/cli/libraryL10nEntries.test.js`, `tests/l10n/registerFromAppCatalogue.spec.js`
- [x] Implement
- [x] Test

### Task 2: An app that has not migrated loads one language
- **spec_ref**: `openspec/changes/l10n-nextcloud-native-catalogue/specs/l10n/spec.md#requirement-an-app-that-has-not-migrated-loads-one-language`
- **files**: `src/l10n/loaders.js`, `src/l10n/index.js`, `tests/l10n/lazyCatalogue.spec.js`
- [x] Implement
- [x] Test

### Task 3: Adopt in the apps
- **spec_ref**: `openspec/changes/l10n-nextcloud-native-catalogue/specs/l10n/spec.md#requirement-the-librarys-strings-ride-in-the-apps-own-catalogue`
- **files**: each app's `scripts/build-l10n-js.js`
- [x] Implement (18 apps merged into feature/performance)

### Task 4: Measure the bundle
- **spec_ref**: `openspec/changes/l10n-nextcloud-native-catalogue/specs/l10n/spec.md#requirement-the-librarys-strings-ride-in-the-apps-own-catalogue`
- **files**: none (figures go in PERF-HANDOFF.md)
- [x] Build one app's production bundle before and after the library bump and record both sizes (keepiq, production build, 25 Dec 2026: the shared chunk that held all 37 catalogues went from 3,532,385 to 3,245,375 bytes; each language is now its own chunk, nl 264,568 bytes, de 2,074 bytes, and a reader downloads only theirs)
