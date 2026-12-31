# l10n Delta

## Purpose

A reader downloads only the library's strings for their own language.

## ADDED Requirements

### Requirement: The library's strings ride in the app's own catalogue

`libraryEntries(lang)` SHALL return the library's strings for `lang` (the
translations, the `_<singular>_::_<plural>_` plural keys and the key
`__nextcloud-vue-l10n__`), and SHALL return no entry whose value equals its key
for `en`. When an app's catalogue for the reader's language holds the marker,
`registerTranslations({ appId })` SHALL register the library's strings from that
catalogue and SHALL NOT import a bundled catalogue.

#### Scenario: Only the user's language loads

- **GIVEN** a Dutch user opening a fleet app whose build merged `libraryEntries('nl')` into its `l10n/nl.js`
- **WHEN** the page loads and the app calls `registerTranslations({ appId })`
- **THEN** the library's strings are registered from the app's Dutch catalogue
- **AND** no other language's catalogue is downloaded and the app's bundle contains none
- @e2e exclude catalogue lookup, covered by `tests/l10n/registerFromAppCatalogue.spec.js` (jest)

#### Scenario: The app's own value wins

- **GIVEN** a key the app and the library both translate
- **WHEN** an app's build merges `libraryEntries(lang)` under its own entries
- **THEN** the merged catalogue holds the app's value
- @e2e exclude build helper, covered by `tests/cli/libraryL10nEntries.test.js` (jest)

### Requirement: An app that has not migrated loads one language

When the app's catalogue does not hold the marker, `registerTranslations()` SHALL
load the reader's language through one dynamic import per language and SHALL
return a promise until it has registered. It SHALL return null when it
registered at once (a merged app catalogue, English, or a catalogue already
fetched).

#### Scenario: An unmigrated app awaits the catalogue

- **GIVEN** an app that passes no merged catalogue and a Dutch reader
- **WHEN** it calls `registerTranslations()`
- **THEN** it receives a promise, and the Dutch catalogue is the only one fetched
- **AND** mounting after the promise renders Dutch
- @e2e exclude lazy loading, covered by `tests/l10n/lazyCatalogue.spec.js` (jest)
