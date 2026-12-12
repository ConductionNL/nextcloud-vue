# cn-widget-library Delta: shared-widget-gallery

**Status**: draft
**Scope**: the gallery fields of a `dashboardWidgetRegistry` entry and the `widgetCatalogue()` helper that turns the registry into `CnWidgetPicker` cards.

## ADDED Requirements

### Requirement: A registry entry may describe itself for the gallery (REQ-SWG-013)

`registerDashboardWidget()` SHALL accept the optional fields `kind` (a gallery kind key), `description` (one line that says what the widget does), `synonyms` (an array of search words), `defaultSize` (`{gridWidth, gridHeight}`, each a whole number from 1 to 12) and `sampleContent` (the content a miniature renders). An invalid `defaultSize` SHALL be refused with a `TypeError` naming the type, as an invalid `placeholder` is. An entry without these fields SHALL keep working: the gallery then uses kind `content`, `displayName` as its only search word, no line and a 4 by 3 size.

#### Scenario: Gallery fields are read back
- **GIVEN** `registerDashboardWidget('markdown', {..., kind: 'content', description: 'Formatted text', synonyms: ['tekst'], defaultSize: {gridWidth: 12, gridHeight: 2}})`
- **WHEN** `getWidgetTypeEntry('markdown')` is called
- **THEN** it returns those four fields unchanged

#### Scenario: A width beyond the grid is refused
- **GIVEN** a registration with `defaultSize: {gridWidth: 14, gridHeight: 2}`
- **WHEN** it is registered
- **THEN** a `TypeError` naming the type is thrown and the registry is unchanged

#### Scenario: An older entry still lists
- **GIVEN** an entry registered before this change, without gallery fields
- **WHEN** a catalogue is built from the registry
- **THEN** its card has kind `content`, its `displayName` as title and size 4 by 3

### Requirement: `widgetCatalogue()` builds picker cards from the registry (REQ-SWG-012)

The library SHALL export `widgetCatalogue({surface, host, include, alsoFrom})`. It SHALL return one `CnWidgetPicker` card per registry entry that has a `form`, is listed for `surface` or for one of the surfaces in `alsoFrom` and, when `include` is given, whose type is in `include`. A card SHALL carry the entry's type, `displayName` as title, `description` as line, `kind`, `icon`, `synonyms`, `defaultSize` as size, and the type as its miniature. An entry listed only for a surface in `alsoFrom` SHALL get `unavailable`. With `host: 'public'`, every entry whose `public` is not `true` SHALL get `unavailable` too. The reason SHALL be "Not on a public page" (nl "Niet op een openbare pagina") when `host` is `public`, and "Not available here" (nl "Hier niet beschikbaar") otherwise. Unavailable cards SHALL be returned, never left out, and SHALL come after every available card.

#### Scenario: A public host marks what it cannot mount
- **GIVEN** the registry holds `markdown` with `public: true` and `calendar` with `public: false`, both with a form
- **WHEN** `widgetCatalogue({surface: 'portal-page', host: 'public'})` is called and both are listed for that surface
- **THEN** the `markdown` card is available and comes first
- **AND** the `calendar` card is unavailable with the reason "Not on a public page"

#### Scenario: A widget of another surface is shown greyed
- **GIVEN** `mijnSteps` listed for `portal-mijn` only, with `public: true` and a form
- **WHEN** `widgetCatalogue({surface: 'portal-page', host: 'public', alsoFrom: ['portal-mijn']})` is called
- **THEN** the `mijnSteps` card is returned, unavailable with the reason "Not on a public page"

#### Scenario: A type without a form is not offered
- **GIVEN** a renderer-only entry without a `form`
- **WHEN** a catalogue is built
- **THEN** it has no card for that type

#### Scenario: An authenticated host marks nothing
- **GIVEN** the same registry
- **WHEN** `widgetCatalogue({surface: 'app-dashboard'})` is called without `host`
- **THEN** no card is unavailable for being non-public

### Requirement: A renderer in preview sends no request (REQ-SWG-014)

Every library widget renderer SHALL accept `preview` (default `false`). With `preview: true` it SHALL render its content prop as given and SHALL NOT send a request, start a poll or record use. A registry-wide test SHALL mount every registered library type with its `sampleContent` and `preview: true` while the network is stubbed, and SHALL fail on any request or on a type without `sampleContent`.

#### Scenario: The registry-wide check
- **GIVEN** every library widget registered with sample content
- **WHEN** the miniature test mounts each in preview with the network stubbed
- **THEN** no request is made and every type renders

#### Scenario: A type without sample content fails the check
- **GIVEN** a library type registered without `sampleContent`
- **WHEN** the miniature test runs
- **THEN** it fails naming that type
