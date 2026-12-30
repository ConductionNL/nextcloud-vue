---
status: done
---

# translatable-widget-text-fields Specification

## Purpose

A widget text a reader sees (a title, a button label, a link name) holds a value per dashboard language. This
specification defines the value shape, which fields are translatable, the language switch in the widget window, the
shared input for a translatable text and the resolver every renderer uses.

## Requirements
### Requirement: A translatable field holds a plain string or a language map (REQ-TWT-001)

A translatable widget text MUST be either a plain string or a language map: an object whose keys are base language
codes (`nl`, `en`, `de`; `nl_NL` and `nl-BE` normalise to `nl`) and whose values are strings. A plain string MUST
mean the value of the dashboard's primary language. An empty string in a map MUST count as not filled. Every reader
of the value (renderer, form, preview, search, export) MUST accept both shapes; a consumer that is given no language
information MUST treat a plain string as before and a map as its primary entry, or its first non-empty entry when the
primary is unknown. Nested values (`links[].label`, `tabs[].title`, `cta.label`) follow the same rule per leaf.

#### Scenario: A plain string still works

- **GIVEN** a header widget whose content is `{ title: 'Welkom' }`
- **WHEN** it renders for a reader in English on a dashboard whose primary language is Dutch
- **THEN** the title MUST read "Welkom"

#### Scenario: A map picks the reader's language

- **GIVEN** `{ title: { nl: 'Welkom', en: 'Welcome' } }` and the same reader
- **THEN** the title MUST read "Welcome"

#### Scenario: A missing or empty entry falls back

- **GIVEN** `{ title: { nl: 'Welkom', en: '' } }` and a reader in English or German
- **THEN** the title MUST read "Welkom"

### Requirement: A field declares that it is translatable (REQ-TWT-002)

A dashboard widget registry entry MAY list `translatable`: an array of content paths (dot paths with `[]` for every
item of an array, for example `title`, `cta.label`, `links[].label`, `tabs[].title`). `chrome.customTitle` MUST be
translatable for every type that has chrome. A manifest form field (CnFormPage, `fields[]`) MAY declare
`translatable: true` on a `text`, `textarea` or `markdown` field. Only declared fields MUST get the language
treatment: a value on an undeclared path is stored and rendered as it is, so a URL or an id never becomes a map.
`getTranslatablePaths(type)` MUST return the declared paths plus `customTitle` for types with chrome.

#### Scenario: Declared paths

- **GIVEN** the header widget declares `translatable: ['title', 'subtitle', 'cta.label']`
- **WHEN** `getTranslatablePaths('header')` is called
- **THEN** it MUST return those three paths and `customTitle`

#### Scenario: An undeclared path is left alone

- **GIVEN** a link button whose `url` is `https://example.org`
- **WHEN** the window saves in English
- **THEN** `url` MUST stay a plain string

### Requirement: The widget window has a language switch for the texts (REQ-TWT-003)

`CnAddWidgetModal` MUST accept `languages: { primary: string, available: string[] }`. With more than one available
language it MUST show a switch "Language of the texts" above the Content section (board `launchpad/LpWidgetInstellen`):
one button per language, the primary marked "primary language", every other language with a count "n of m" of the
translatable fields of this widget that are filled in that language. With one language, or without `languages`, the
switch MUST NOT render and the window MUST behave as today. The switch MUST change only which language the text
fields edit; every other control (source, refresh, colour, border, visibility) MUST stay the same for every language.
Under a translatable field the window MUST show, when a non-primary language is active, the primary text ("Dutch:
Wachttijd KCC") when the field is filled, or "Still empty: <language> readers see the <primary> text" when it is not.
The preview MUST render in the active language. The switch MUST be keyboard operable (arrow keys, `aria-pressed`).
Saving MUST emit the content and chrome with the maps intact, only the languages that were touched written.

#### Scenario: Switch to English

- **GIVEN** a dashboard with Dutch (primary) and English and a live data widget whose title has both values and whose
  unit has only Dutch
- **WHEN** the owner opens the widget window and chooses English
- **THEN** the switch MUST read "English 1 of 2", the title field MUST show the English title with "Dutch: Wachttijd
  KCC" under it, the unit field MUST be empty with the note that English readers see the Dutch text

#### Scenario: One language

- **GIVEN** a dashboard with only Dutch
- **WHEN** the window opens
- **THEN** no switch MUST render and the fields MUST edit plain strings

#### Scenario: Save writes only the touched language

- **GIVEN** the owner filled the English unit and saved
- **THEN** the emitted content MUST hold `unit: { nl: 'minuten', en: 'minutes' }` and every other field unchanged

### Requirement: One input for a translatable text in a hand-written form (REQ-TWT-004)

The library MUST export `CnTranslatableTextField`, a field with the look of `NcTextField` (or a textarea or
`CnMarkdownEditor` through `as`), that takes the field's value in either shape, reads the active language and the
primary from the window (provide/inject `cnWidgetTextLanguage`), shows the value of the active language, draws the
primary hint of REQ-TWT-003 and emits the whole value back as a map once a second language is written. Outside a
window that provides a language it MUST behave as a plain field. Every built-in form of REQ-TWT-006 MUST use it for
its translatable fields in place of the plain field.

#### Scenario: A form outside the window

- **GIVEN** `CnTranslatableTextField` mounted without a provider
- **WHEN** the user types
- **THEN** it MUST emit a plain string

#### Scenario: Second language written

- **GIVEN** the value `'Welkom'`, primary `nl`, active `en`
- **WHEN** the user types "Welcome"
- **THEN** it MUST emit `{ nl: 'Welkom', en: 'Welcome' }`

### Requirement: One resolver for every renderer (REQ-TWT-005)

The library MUST export `resolveWidgetText(value, language, primaryLanguage)`, which returns the reader's language
entry, else the primary entry, else the first non-empty entry, else an empty string; and
`resolveWidgetContent(content, paths, language, primaryLanguage)`, which returns a copy of the content with every
declared path resolved to a plain string. `CnWidgetWrapper` MUST resolve `customTitle` with it, and `CnDashboardPage`
MUST hand every widget resolved content when the host provides the reader's language and the primary (provide/inject
`cnWidgetReaderLanguage`), so a built-in widget needs no language code of its own. The reader's language MUST default
to `getLanguage()` of `@nextcloud/l10n`; a host MAY override it (kiosk, public share, embed, `?lang=`).

#### Scenario: Wrapper title

- **GIVEN** a placement with `customTitle: { nl: 'Wachttijd KCC', en: 'KCC waiting time' }` and a reader in English
- **THEN** the wrapper header MUST read "KCC waiting time"

#### Scenario: A singular/plural text keeps both forms

- **GIVEN** a stat placement with `caption: { singular: { nl: 'ingeleverd stuk', en: 'handed-in piece' }, plural: { nl: 'ingeleverde stukken', en: 'handed-in pieces' } }` and a reader in English
- **THEN** `resolveWidgetContent` MUST hand the widget `caption: { singular: 'handed-in piece', plural: 'handed-in pieces' }`, so the
  tile still picks the form by its count; a value whose only keys are `singular` and `plural` is never read as a language map

#### Scenario: Host override

- **GIVEN** a public share page that provides `cnWidgetReaderLanguage` as `de` for a dashboard with Dutch and English
- **THEN** every text MUST resolve to the Dutch (primary) value

### Requirement: The built-in widgets and the fields that are translatable (REQ-TWT-006)

The registry entries of the built-in widgets MUST declare these paths, and their forms MUST edit them through
REQ-TWT-004: header `title`, `subtitle`, `cta.label`; text `text`; markdown `markdown`; label `text`; link button
`label`, `links[].label`; links `sections[].title`, `sections[].links[].label`, `sections[].links[].description`;
quicklinks `links[].label`; menu `title` and `items[].label` to three levels; banner `text`, `kicker`, `title`,
`reason`; divider `headingText`; container `title`; tabs `tabs[].label`, `ariaLabel`; image `alt`; notepad `title`;
stat `label`, `caption`; gauge and delta `label`; countdown `label`; tasks `emptyText`; dash tile `title`; calendar
and Nextcloud dashboard widget (`nc-widget`) `title`, `headerLink.label`; chart `props.categories[]`, `props.labels[]`,
`props.series[].name`; object list (`object-list`, `table`) `title`, `headerLink.label`, `addLabel`, `emptyText`,
`columns[].label`. Not translatable: URLs, file ids, colours, icons, register and schema names, numbers, dates,
layout and visibility. The items an `nc-widget` lists come from its app, which translates them. Calendar, nc-widget,
the object list and the chart's static labels have no form field for these paths: a host writes them in the content, and the
resolver still hands the renderer plain strings.

#### Scenario: Every declared path has a form field

- **GIVEN** the list above
- **WHEN** the registry test runs
- **THEN** every declared path MUST be edited by a `CnTranslatableTextField` in the type's form, and no form MUST
  edit a translatable path with a plain field

#### Scenario: A header link and chart labels in the reader's language

- **GIVEN** a calendar placement with `headerLink: { label: { nl: 'Open agenda', en: 'Open calendar' }, href: '/apps/calendar/' }`
  and a chart placement with `props.categories: [{ nl: 'Bezwaar', en: 'Objection' }]`
- **WHEN** they render for a reader in English on a dashboard whose primary language is Dutch
- **THEN** the header link MUST read "Open calendar" and the chart category "Objection"

#### Scenario: A map never reaches a renderer

- **GIVEN** any built-in widget rendered under `CnWidgetRenderer` with a reader language
- **THEN** every declared path in the props it receives MUST be a plain string
