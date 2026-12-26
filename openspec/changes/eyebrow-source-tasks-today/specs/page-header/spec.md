# page-header Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [eyebrow-source-tasks-today](../../)

## ADDED Requirements

### Requirement: The eyebrow can name a value an endpoint answers

CnIndexPage SHALL fill `{source}` in its eyebrow with the value `headerMetaSource` answers. A part of the eyebrow in
`[...]` that holds `{source}` SHALL be left out while that value is unknown, and a bare `{source}` without a value SHALL
be dropped together with the separator before it. An eyebrow without the token SHALL be passed on unchanged.

#### Scenario: The eyebrow names the reader's team

- GIVEN an index page whose `config.eyebrow` is "Dossiq · {source}" and whose `headerMetaSource` answers the reader's
  team name
- WHEN Noor, member of Dienstverlening, opens the page
- THEN the eyebrow reads "Dossiq · Dienstverlening"

#### Scenario: The eyebrow waits for an unknown team

- GIVEN the same page with `config.eyebrow` "Dossiq[ · {source}]"
- WHEN the endpoint has not answered or failed
- THEN the eyebrow reads "Dossiq"
