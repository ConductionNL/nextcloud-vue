---
status: reviewed
---

# Audit trail Specification

## Purpose

CnAuditTrailWidget lists what happened to an object or a task, newest first.

---

## Requirements

### Requirement: An audit row can put its moment under the action

An audit trail widget with `layout: "stacked"` SHALL show each entry's moment and actor as one line under the action,
and every layout SHALL name a person actor by display name.

#### Scenario: DqTaak Historie

- **GIVEN** pieter (Pieter Jansen) picked the task up on 6 October at 09:05
- **THEN** the row reads "Taak opgepakt door Pieter Jansen" with "6 okt 09:05" under it

### Requirement: A stacked audit card can draw compact rows

`CnAuditTrailCard` SHALL accept `density`. With `compact`, each row SHALL carry `cn-audit-card__row--compact`; in the
board look a compact stacked row SHALL be padded 10px above and below, and a detail card whose list opens on one SHALL
start it 10px under the title. Without `density` the rows SHALL be drawn as before. The audit-trail widget SHALL pass
`content.density` to the card.

#### Scenario: DqZaaktype Historie

- **GIVEN** an audit-trail widget with `content.layout: "stacked"` and `content.density: "compact"` in the board look
- **WHEN** it shows "Versie 4 gepubliceerd" with "Lars de Koning · 2 okt" under it
- **THEN** the row is 56px high and its action sits 21px under the card title

#### Scenario: DqTaak Historie keeps its rows

- **GIVEN** an audit-trail widget with `content.layout: "stacked"` and no density
- **WHEN** it is drawn in the board look
- **THEN** its rows are padded 12px, as before

### Requirement: An audit list can put the date beside what happened

With `layout: "dated"` the audit card SHALL list its entries as a two-column list: the date in the board's short form
on the left and the action's words on the right, one line per entry. It SHALL NOT add who did it unless the action's
label names them with `{actor}`. Without `layout` the rows SHALL stay as they were.

#### Scenario: Board PqJourney

- **GIVEN** a journey activated by Pieter Jansen on 2 October and created on 30 September
- **WHEN** the side card lists them with `layout: "dated"` and the labels "Activated by {actor}" and "Created"
- **THEN** it reads "2 okt  Activated by Pieter Jansen" and "30 sep  Created"

### Requirement: A history card can leave out entries by actor

A history card MAY name actors to leave out (`excludeActors`, user ids, case-insensitive). The card SHALL NOT show their
entries, and SHALL read more entries than it shows so that the remaining entries fill the card.

#### Scenario: DqSociaalDomein Historie

- **GIVEN** a case whose newest trail entries are System updates of derived fields
- **AND** the history card with `excludeActors: ["System"]`
- **THEN** the card shows the people's entries

### Requirement: A label can quote a nested recorded value

An action label's `{changed.<key>}` SHALL read a dotted key into the value the entry recorded, such as
`{changed.data.fileName}` on a file action.

#### Scenario: A medical report was viewed

- **GIVEN** a `file.downloaded` entry whose recorded data names "Medisch verslag.pdf"
- **AND** the label `Viewed {changed.data.fileName}`
- **THEN** the row reads "Viewed Medisch verslag.pdf"

### Requirement: A history card offers show all only when its host handles it

`CnAuditTrailCard` SHALL draw its "Show all" footer only when it holds more entries than it shows AND its host listens
for `show-all`. Without a listener it SHALL draw no footer.

#### Scenario: A history card on a detail page

- **GIVEN** an audit-trail widget with `maxDisplay: 3` on a record with 6 entries
- **THEN** the card shows 3 rows and no "Show all" footer

#### Scenario: A host that opens the full history

- **GIVEN** a `CnAuditTrailCard` with a `show-all` listener, `maxDisplay: 3` and 6 entries
- **THEN** the card ends in "Show all (6)", and a click emits `show-all`

### Requirement: A change label can say from what to what

A change label SHALL fill `{from}` and `{to}` with the old and new value the entry recorded for the matched rule's
`field`, in `valueLabels` words. With `values: "user"` or `"group"` on the rule they SHALL read as the display name of
the recorded id, and as the id while the name loads. `{from}` SHALL be empty when the entry recorded only a new value.

#### Scenario: a ticket handover
- **GIVEN** the rule `{ field: "assignee", values: "user", label: "Passed to {to} by {actor}" }`
- **WHEN** an entry records `assignee` from `lotte` to `samira`
- **THEN** the History card reads "Passed to Samira Haddou by Lotte Mulder"

### Requirement: A change rule can show a note under its entry

A change rule with `note` SHALL show, under the entry it words, the new value the entry recorded under that key, and
nothing when the entry recorded none.

#### Scenario: the reason of a handover
- **GIVEN** the rule above with `note: "handoverNote"` and an entry that records `handoverNote` "Customer calls back Monday"
- **THEN** that sentence shows under the handover entry

### Requirement: An action label can cover every action under a prefix

An `actionLabels` key that ends in `.*` SHALL word every action that starts with the key's prefix followed by a dot. A
key for the exact action (with or without its state) SHALL win over a wildcard, and a longer wildcard SHALL win over a
shorter one. The prefix on its own SHALL NOT be covered.

#### Scenario: Every assistant action reads as the assistant's

- **GIVEN** the labels `{ "mcp.*": "Assistant: {toolId}" }`
- **WHEN** the history words an entry with action `mcp.search` and tool `stackiq.module.search`
- **THEN** it reads "Assistant: stackiq.module.search"

#### Scenario: The more specific label wins

- **GIVEN** the labels `mcp.*` and `mcp.lead.*`
- **WHEN** the history words an entry with action `mcp.lead.search`
- **THEN** it uses the `mcp.lead.*` label

### Requirement: A label can name the tool an entry records

A label's `{toolId}` token SHALL be filled with the entry's `toolId`, and SHALL be empty for an entry without one.

#### Scenario: An entry without a tool

- **GIVEN** the label "Assistant: {toolId}"
- **WHEN** the history words an entry that records no tool
- **THEN** it reads "Assistant: "

### Requirement: A trail label can quote what the entry recorded

An action label SHALL fill `{changed.<key>}` with the value the entry recorded
under that key, in the words `valueLabels[key]` gives it, else as written, and
with nothing when the entry recorded no such scalar value.

#### Scenario: an access purpose
- GIVEN an entry `dossiq.case.access-purpose` that recorded `purpose: handling`
- WHEN the labels are `{ "dossiq.case.access-purpose": "Opened, purpose {changed.purpose}" }` and `valueLabels` `{ purpose: { handling: "handling the case" } }`
- THEN the row reads "Opened, purpose handling the case"

### Requirement: An action label can depend on the record

An `actionLabels` value that is a list of `{ when?, text }` SHALL give the text of the first entry whose local
visibleWhen condition holds for the record, an entry without `when` always holding. When none holds the entry SHALL be
worded as without a label.

#### Scenario: An event without a campaign

- **GIVEN** the labels "Event created in campaign {object.campaign}" when `campaign` is not empty, else "Event created"
- **WHEN** the history words the creation of an event without a campaign
- **THEN** it reads "Event created"

### Requirement: The sidebar history tab words an action by its label

`CnAuditTrailTab` SHALL take `actionLabels` and SHALL show a row's action as its label, chosen and filled as the History
card does (by action and state, by action, by a `.*` wildcard; `{actor}`, `{toolId}`, `{state}`, `{changed.<key>}` and
`{object.<path>}` filled in). An action without a label SHALL show as recorded. The label SHALL pass through the app's label lookup (`cnTranslate`), as tab labels do, so it
shows in the user's language.

#### Scenario: An assistant action in the history tab

- **GIVEN** the sidebar `audit` widget with `actionLabels` `{ "mcp.*": "Assistant: {toolId}" }`
- **WHEN** the tab lists an entry with action `mcp.search` and tool `stackiq.module.search`
- **THEN** the row reads "Assistant: stackiq.module.search"

#### Scenario: An action without a label

- **GIVEN** the same labels
- **WHEN** the tab lists an `update` entry
- **THEN** the row reads "update"

### Requirement: A trail can say what happened in words

An audit trail with `actionLabels` SHALL show an entry's action as the label for `<action>:<stateAfter>`, else for
`<action>`, with `{actor}` replaced by the actor's name and `{state}` by the state it led to. When that label names the
actor, the line under it SHALL NOT repeat the actor. An action without a label SHALL show as before. The widget SHALL
pass each label through the app's translate.

#### Scenario: DqTaak

- **GIVEN** `actionLabels: { "claim": "Task picked up by {actor}" }` and a Dutch translation
- **WHEN** Pieter Jansen picked the task up
- **THEN** the history reads "Taak opgepakt door Pieter Jansen"

### Requirement: A history card can leave out events by action

With `excludeActions` the audit trail card SHALL leave out entries whose action matches one of them, case-insensitive,
from its rows, its empty state and its "Show all" count, and SHALL read more entries than it shows so the excluded ones
do not crowd the rest out.

#### Scenario: DqZaaktype

- **GIVEN** the case-type history card with `excludeActions: ["read"]`
- **AND** a trail of reads, an update and a create
- **THEN** the card lists the update and the create only

### Requirement: A history card can end in a line about the record

An audit-trail widget with `content.footnote` SHALL draw that text, translated and filled from the record shown, as a
muted line under the trail inside the card's own box, and SHALL draw nothing when a field it names is empty.

#### Scenario: A case type's history

- **GIVEN** `footnote: "Reference {identifier}"` on a case type whose identifier is ZT-OMV-REG
- **THEN** the Historie card ends in "Kenmerk ZT-OMV-REG"

### Requirement: An object's history can include the events of records beside it

An object audit trail card with `relatedSources` SHALL list, per source, the
objects of `register`/`schema` that match `filter` (with `@objectId` the card's
object, at most `limit`, default 5), read each one's audit trail, and show
those entries merged with the object's own, newest first. An entry from a
source named `as` SHALL take the label `actionLabels["<as>.<action>:<state>"]`,
else `actionLabels["<as>.<action>"]`, else the plain label. A related read that
fails SHALL leave only its own entries out.

#### Scenario: a consent recorded on a case
- GIVEN a case with one consent (`toestemming.caseId` the case) whose trail holds a `create` on 3 Oct, and a case trail with an `update` on 4 Oct
- WHEN the card declares `relatedSources: [{ as: "consent", register: "dossiq", schema: "toestemming", filter: { caseId: "@objectId" } }]` and `actionLabels: { "consent.create": "Consent recorded" }`
- THEN the rows read the case update, then "Consent recorded"

#### Scenario: a related read fails
- GIVEN the consent list read fails
- WHEN the card loads
- THEN the case's own entries show and the card does not say the history failed

### Requirement: A history card can read newest first

The `audit-trail` widget SHALL hand `content.order` (`newest` or `oldest`) to its card, so a trail read from a `source`,
which reads oldest first by default, can read newest first as a board draws it. Any other value SHALL leave the card's
own default.

#### Scenario: A task's history, newest first

- **GIVEN** the DqTask Historie card over a flow task's trail with `order: newest`
- **WHEN** the task was created on 5 October and picked up on 6 October
- **THEN** the card reads "Taak opgepakt door Pieter Jansen" above "Taak aangemaakt"

