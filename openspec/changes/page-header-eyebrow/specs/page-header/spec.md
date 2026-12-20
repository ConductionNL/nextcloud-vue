# page-header Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [page-header-eyebrow](../../)

## Purpose

A list page can say which app and team it belongs to, in a short line over its title, as the boards draw it.

## ADDED Requirements

### Requirement: A page header can carry a line over its title

CnPageHeader SHALL draw a non-empty `eyebrow` as a line before the `<h1>`, through the host translate function. Without
an eyebrow, or in the visually-hidden mode, it SHALL draw none. CnIndexPage SHALL take `eyebrow` from its config and
pass it to its header.

#### Scenario: The case list says its app and team

- **GIVEN** an index page titled "Mijn zaken" with `eyebrow: "Dossiq · Dienstverlening"`
- **THEN** the line "Dossiq · Dienstverlening" is drawn over the title

#### Scenario: Nothing declared

- **GIVEN** a page without `eyebrow`
- **THEN** its header is unchanged
