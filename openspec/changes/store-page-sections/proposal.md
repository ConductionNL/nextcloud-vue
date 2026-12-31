# Store page sections

## Why

Buildiq's template gallery shows three sources on one page: its built-in templates, a shared catalogue an administrator may connect, and apps published to GitHub. `CnStorePage` draws one registry and the app's built-in items, so the gallery is still a hand-written view of about 1,270 lines (ConductionNL/buildiq#2876, gap G-gallery-sections).

## What changes

- `CnStorePage` takes `sections`: more sources, each drawn as its own titled section under the registry results, read from an app route, with the item fields mapped onto a card.
- A section card's action is emitted as `section-select`; the app performs it, because install is not generalised (ADR-080 Decision 3).
- New component `CnStoreSection` draws one section.

## Impact

Backwards compatible: `sections` defaults to none, and a page without it renders as before.
