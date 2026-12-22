# realtime-toast

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [realtime-toast](../../changes/archive/2026-12-05-realtime-toast/)

## Purpose

Requirements first introduced by the change realtime-toast.

## Requirements

### Requirement: A change by someone else shows a toast

CnRealtimeToast SHALL poll `source.url` every `interval` ms (default 15000, at least 2000), sending `since=<now>` from the previous answer; the first answer SHALL only set `now`. A change in `changes`, or a payload on `channel`, SHALL show one toast with `role="status"`: the title `titleTemplate` (default "Just updated by {actor}") with `{actor}` filled, the change's text, and a close button named "Close". A newer change SHALL replace it. A change whose `actorId` is the current user SHALL show nothing. Each shown change SHALL emit `change` and, unless `refreshOnChange` is false, the `cn:page:refresh` signal.

#### Scenario: Anouk moves a case

- **GIVEN** the board polls `/apps/dossiq/api/board/changes`
- **WHEN** the answer holds `{ actor: "Anouk Bakker", actorId: "anouk", text: "Openbare verlichting fietspad Lindelaan staat nu op Besluit." }`
- **THEN** the toast reads "Zojuist bijgewerkt door Anouk Bakker" and the text, and the board reads again

### Requirement: An index page follows changes live

CnIndexPage SHALL take `realtime` (`{ url, interval?, views?, titleTemplate? }`) and SHALL show the toast while its view mode is one of `views` (every view when unset); a change SHALL read the list again.

#### Scenario: A change reads the list again

- **GIVEN** an index page with `realtime` and `views: ["table"]` in the table view
- **WHEN** a change arrives
- **THEN** the toast shows and the list is read again

#### Scenario: Another view shows no toast

- **GIVEN** the same page in the cards view
- **THEN** no toast shows
