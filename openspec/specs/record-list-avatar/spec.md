# record-list-avatar Specification

## Purpose

How a CnRecordListWidget row avatar is drawn and sized.

## Requirements

### Requirement: A record list avatar can draw two letters for one word

A record list SHALL draw the first `avatar.letters` letters of a one-word avatar name, and the first and last initial of a name of two words or more. Without `letters` a one-word name SHALL give one letter. When `avatar.text` lists templates, the first that fills SHALL name the avatar.

#### Scenario: a related case of one-word type
- **GIVEN** a list with `avatar: { text: "{caseTypeTitle}", letters: 2 }`
- **WHEN** it draws a case of type Adviesaanvraag
- **THEN** the avatar SHALL read "AD"

#### Scenario: a planned row without a case type
- **GIVEN** `avatar: { text: ["{caseTypeTitle}", "{plannedKind}"], letters: 2 }`
- **WHEN** a row has no case type and its kind reads "Reeks"
- **THEN** the avatar SHALL read "RE"

### Requirement: A record list avatar can carry the primary tint

A record list with `avatar.tone: "primary"` SHALL draw its avatars on the primary light colour with the primary light-text ink.

#### Scenario: related cases
- **THEN** "Aanleg fietspad Lindelaan" leads with its type's initials on the primary tint

### Requirement: A record-list avatar can be the record card's person chip

A record list with `avatar.size: 40` MUST draw each avatar as a 40px circle with the initials 16px bold on the grey ground, also in a detail page's side column under the board look.

#### Scenario: the main contact of an organisation

- GIVEN an organisation page whose side card lists the main contact with `avatar: { text: "{name}", size: 40 }`
- WHEN the board look draws it
- THEN Sanne de Vries shows as "SV" in a 40px grey circle, 16px bold, 12px before her name

### Requirement: A record-list row can carry an avatar

With `content.avatar` (a name template, or `{ text }`) a `rows` record list SHALL draw before each row's title a 36px
circle holding the initials of the filled name: the first letters of its first and last word, upper-cased. A row whose
name is empty SHALL draw no circle. The circle SHALL be hidden from assistive technology. Without `avatar` the list
SHALL render as before.

#### Scenario: Customer initials

- **GIVEN** `avatar: "{client.name}"`, `extend: ["client"]` and `meta: "{client.name} · {channel}"`
- **WHEN** a row's client is "Sanne de Vries" and its channel "Mijn Zuiddrecht"
- **THEN** the row shows a circle "SV" before the title and "Sanne de Vries · Mijn Zuiddrecht" under it

#### Scenario: No customer

- **WHEN** a row has no client
- **THEN** it has no circle and no meta line

### Requirement: A record list avatar can be the small circle

A record list SHALL draw its avatar as a 32px circle 12px from the title when `avatar.size` is 32, and as the 36px circle otherwise.

#### Scenario: the advice requests on a case
- **GIVEN** a list with `avatar: { text: "{advisor}", size: 32 }`
- **WHEN** it draws a request from Mobiliteit en verkeer
- **THEN** the row SHALL lead with a 32px "MV" circle 12px before the title
