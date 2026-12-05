---
status: reviewed
---

# Detail page Specification

## Purpose

A header line can name a count in the singular or the plural.

---

## Requirements

### Requirement: A header line can name a count in the singular or the plural

A detail page's `headerMeta` MAY be `{ count, one, other, zero? }`. The page SHALL read the `headerMetaCounts` total
named by `count`, and SHALL show the `one` form for 1, the `zero` form for 0 when one is given, and the `other` form
otherwise, each translated on its own and filled as a string `headerMeta` is. While that total is missing the line
SHALL be left out.

#### Scenario: DqOrganisatie

- **GIVEN** `headerMeta: { count: "open", one: "{count:open} open case", other: "{count:open} open cases", zero: "" }`
- **THEN** an organisation with one open case reads "1 lopende zaak", with two "2 lopende zaken", and with none no line

### Requirement: An app widget takes its props from the manifest

A detail-page widget whose type is an app registry entry SHALL receive the props its `props` map names: literal values as written, and `@objectId`, `@object.<field>`, `@config.<key>` and `@content.<path>` tokens resolved against the page's record, the app config and the widget's own `content`. Only props the component declares SHALL be passed. A token that does not resolve SHALL be left out. A widget whose props ask for `@objectId` SHALL NOT mount while the page has no record id.

#### Scenario: Relationships on a client
- **GIVEN** a widget `{ "type": "ContactRelationshipsWidget", "props": { "entityId": "@objectId", "entityType": "client" } }`
- **WHEN** the client page shows client-1
- **THEN** the component receives `entityId: "client-1"` and `entityType: "client"`

### Requirement: Quick actions and the next step card can follow the open tab

A quick action written `{ id, tabs?, notTabs? }` SHALL show as a button only while the open body tab passes the same
rule as a side card: with `tabs`, one of them is open; with `notTabs`, none of them is open. On another tab the action
SHALL be listed in the Actions menu. `nextStep` with `tabs` or `notTabs` SHALL render its card only on a tab that
passes that rule. A page that names no tabs SHALL render as before.

#### Scenario: DqZaakAssistent

- **GIVEN** the case page declares `nextStep.notTabs: ["ai-oversight"]` and quick actions "Document" and "Contact"
  with `notTabs: ["ai-oversight"]`
- **WHEN** the handler opens AI-toezicht
- **THEN** the "what now" card is gone and the only quick action is "Bericht"
